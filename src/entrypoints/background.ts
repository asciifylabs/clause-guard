import { onMessage, sendMessage } from '@/utils/messaging';
import { ensureOffscreenDocument } from '@/utils/offscreen';
import type { DetectionNotification, ExtractedContent } from '@/types/extraction';
import type { AnalysisResult } from '@/types/analysis';
import { chunkSections } from '@/utils/chunker';
import { aggregateChunkResults } from '@/utils/aggregator';
import { createBackend, type LlmBackend, type BackendType } from '@/utils/llm-backend';
import { detectCapabilities, recommendBackend } from '@/utils/capability-detector';
import { getCachedResult, setCachedResult, hashContent } from '@/utils/cache';

/** Tab-keyed store for extracted content, consumed by Phase 3 analysis. */
const extractedContentByTab = new Map<number, ExtractedContent>();

/** Tab-keyed store for analysis results, consumed by Phase 4 side panel. */
const analysisResultsByTab = new Map<number, AnalysisResult>();

/** Model ID used for metadata tracking. */
const MODEL_ID = 'Phi-3.5-mini-instruct-q4f16_1-MLC';

/** Active LLM backend instance. */
let activeBackend: LlmBackend | null = null;

/** Active backend type for querying. */
let activeBackendType: BackendType | null = null;

/**
 * Ensure an LLM backend is initialized and return it.
 * Detects capabilities, respects user preference, and creates the appropriate backend.
 */
async function ensureBackend(): Promise<LlmBackend> {
  if (activeBackend) return activeBackend;

  // Read user preference if set
  const stored = await browser.storage.local.get('preferredBackend');
  const userPref = stored.preferredBackend as BackendType | undefined;

  // Detect hardware capabilities and select backend
  const caps = await detectCapabilities();
  const type = recommendBackend(caps, userPref);

  // On Chrome with webllm backend, ensure offscreen document is ready
  if (!import.meta.env.FIREFOX && type === 'webllm') {
    await ensureOffscreenDocument();
  }

  // Create and store backend
  activeBackend = await createBackend(type);
  activeBackendType = type;

  return activeBackend;
}

/**
 * Handle tosDetected message: set badge on the specific tab.
 * Exported for testability.
 */
export async function handleTosDetected(
  data: DetectionNotification,
  tabId: number | undefined,
): Promise<void> {
  if (!tabId) return;
  await browser.action.setBadgeText({ text: '!', tabId });
  await browser.action.setBadgeBackgroundColor({ color: '#e53e3e', tabId });
}

/**
 * Handle pageContentExtracted message: store extracted content for later use.
 * Exported for testability.
 */
export function handlePageContentExtracted(
  data: ExtractedContent,
  tabId: number | undefined,
): void {
  if (!tabId) return;
  extractedContentByTab.set(tabId, data);
  console.log(
    `[ClauseGuard] Received extracted content for tab ${tabId}: ${data.length} chars, ${data.sections.length} sections`,
  );
}

/**
 * Retrieve stored extracted content for a tab.
 * Exported for testability and Phase 3 consumption.
 */
export function getExtractedContentByTab(tabId: number): ExtractedContent | undefined {
  return extractedContentByTab.get(tabId);
}

/**
 * Orchestrate the full analysis pipeline for a tab:
 * check cache -> chunk sections -> run through LLM backend -> aggregate results -> cache.
 */
export async function analyzeTab(tabId: number): Promise<AnalysisResult> {
  const content = extractedContentByTab.get(tabId);
  if (!content) {
    throw new Error(`No extracted content found for tab ${tabId}`);
  }

  // Compute content hash for cache lookup
  const contentHash = hashContent(
    content.sections.map((s) => s.text).join('\n'),
  );

  // Check cache first
  const cached = await getCachedResult(content.sourceUrl, contentHash);
  if (cached) {
    // Store and broadcast cached result
    analysisResultsByTab.set(tabId, cached);
    try {
      sendMessage('analysisComplete', { tabId, result: cached });
    } catch {
      // Side panel may not be listening yet
    }
    try {
      browser.tabs.sendMessage(tabId, {
        type: 'cg:highlightResults',
        data: { issues: cached.issues },
      });
    } catch {
      // Content script may not be ready
    }
    return cached;
  }

  // Get LLM backend (creates one if needed)
  const backend = await ensureBackend();

  // Initialize backend with progress reporting
  await backend.init((pct, msg) => {
    try {
      sendMessage('modelDownloadProgress', { progress: pct, text: msg });
    } catch {
      // No listener may exist yet
    }
  });

  // Chunk the extracted sections
  const chunks = chunkSections(content.sections);

  // Send initial progress
  try {
    sendMessage('analysisProgress', {
      phase: 'analyzing',
      chunksComplete: 0,
      chunksTotal: chunks.length,
    });
  } catch {
    // No listener may exist yet
  }

  // Analyze each chunk via the backend
  const chunkResults = [];
  for (const chunk of chunks) {
    const chunkResult = await backend.analyzeChunk(chunk.text);
    chunkResults.push(chunkResult);

    // Send progress update
    try {
      sendMessage('analysisProgress', {
        phase: 'analyzing',
        chunksComplete: chunk.index + 1,
        chunksTotal: chunks.length,
      });
    } catch {
      // No listener may exist yet
    }
  }

  // Aggregate results
  const result = aggregateChunkResults(chunkResults, {
    documentTitle: content.title,
    sourceUrl: content.sourceUrl,
    modelId: MODEL_ID,
  });

  // Store result for side panel consumption
  analysisResultsByTab.set(tabId, result);

  // Cache the result for future visits
  await setCachedResult(content.sourceUrl, contentHash, result);

  // Broadcast completion
  try {
    sendMessage('analysisComplete', { tabId, result });
  } catch {
    // Side panel may not be listening yet
  }

  // Send highlight results directly to the content script tab
  try {
    browser.tabs.sendMessage(tabId, {
      type: 'cg:highlightResults',
      data: { issues: result.issues },
    });
  } catch {
    // Content script may not be ready
  }

  return result;
}

/**
 * Retrieve stored analysis result for a tab.
 * Exported for Phase 4 side panel consumption.
 */
export function getAnalysisResult(tabId: number): AnalysisResult | undefined {
  return analysisResultsByTab.get(tabId);
}

export default defineBackground(() => {
  // Enable side panel toggle on toolbar click (Chrome only -- Firefox uses sidebarAction)
  if (!import.meta.env.FIREFOX) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(console.error);
  }

  // On install: detect capabilities and create offscreen document (Chrome only)
  browser.runtime.onInstalled.addListener(() => {
    detectCapabilities().then((caps) => {
      console.log('[ClauseGuard] Detected capabilities:', caps);
    });
    if (!import.meta.env.FIREFOX) {
      ensureOffscreenDocument();
    }
  });

  // Handle offscreen status queries (Chrome only)
  onMessage('getOffscreenStatus', async () => {
    if (import.meta.env.FIREFOX) {
      return { ready: false };
    }
    await ensureOffscreenDocument();
    return { ready: true };
  });

  // Handle ToS detection notification -- set badge on tab
  onMessage('tosDetected', async ({ data, sender }) => {
    await handleTosDetected(data, sender.tab?.id);
  });

  // Handle extracted content -- store and auto-analyze
  onMessage('pageContentExtracted', ({ data, sender }) => {
    handlePageContentExtracted(data, sender.tab?.id);
    if (sender.tab?.id) {
      analyzeTab(sender.tab.id).catch((err) =>
        console.error('[ClauseGuard] Analysis failed:', err),
      );
    }
  });

  // Handle analysis result queries from side panel
  onMessage('getAnalysisResult', ({ data }) => {
    return getAnalysisResult(data.tabId) ?? null;
  });

  // Handle backend type queries
  onMessage('getBackendType', async () => {
    if (activeBackendType) return activeBackendType;

    // Detect and recommend without creating backend
    const stored = await browser.storage.local.get('preferredBackend');
    const userPref = stored.preferredBackend as BackendType | undefined;
    const caps = await detectCapabilities();
    return recommendBackend(caps, userPref);
  });

  // Relay scrollToHighlight from side panel to the active tab's content script
  onMessage('scrollToHighlight', async ({ data }) => {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      browser.tabs.sendMessage(tab.id, {
        type: 'cg:scrollToHighlight',
        data: { issueIndex: data.issueIndex },
      });
    }
  });
});
