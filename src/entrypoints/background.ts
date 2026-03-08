import { onMessage, sendMessage } from '@/utils/messaging';
import { ensureOffscreenDocument } from '@/utils/offscreen';
import type { DetectionNotification, ExtractedContent } from '@/types/extraction';
import type { AnalysisResult } from '@/types/analysis';
import { chunkSections } from '@/utils/chunker';
import { aggregateChunkResults } from '@/utils/aggregator';

/** Tab-keyed store for extracted content, consumed by Phase 3 analysis. */
const extractedContentByTab = new Map<number, ExtractedContent>();

/** Tab-keyed store for analysis results, consumed by Phase 4 side panel. */
const analysisResultsByTab = new Map<number, AnalysisResult>();

/** Model ID used for metadata tracking. */
const MODEL_ID = 'Phi-3.5-mini-instruct-q4f16_1-MLC';

/**
 * Handle tosDetected message: set badge on the specific tab.
 * Exported for testability.
 */
export async function handleTosDetected(
  data: DetectionNotification,
  tabId: number | undefined,
): Promise<void> {
  if (!tabId) return;
  await chrome.action.setBadgeText({ text: '!', tabId });
  await chrome.action.setBadgeBackgroundColor({ color: '#e53e3e', tabId });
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
 * chunk sections -> send to offscreen -> aggregate results.
 */
export async function analyzeTab(tabId: number): Promise<AnalysisResult> {
  const content = extractedContentByTab.get(tabId);
  if (!content) {
    throw new Error(`No extracted content found for tab ${tabId}`);
  }

  // Ensure offscreen document is alive
  await ensureOffscreenDocument();

  // Ensure model is loaded in offscreen
  await sendMessage('initModel', undefined);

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

  // Analyze each chunk via offscreen document
  const chunkResults = [];
  for (const chunk of chunks) {
    const result = await sendMessage('analyzeChunk', {
      chunkText: chunk.text,
      chunkIndex: chunk.index,
      totalChunks: chunks.length,
    });
    chunkResults.push(result);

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

  // Broadcast completion
  try {
    sendMessage('analysisComplete', { tabId, result });
  } catch {
    // Side panel may not be listening yet
  }

  // Send highlight results directly to the content script tab
  try {
    chrome.tabs.sendMessage(tabId, {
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
  // Enable side panel toggle on toolbar click
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch(console.error);

  // Create offscreen document on install
  browser.runtime.onInstalled.addListener(() => {
    ensureOffscreenDocument();
  });

  // Handle offscreen status queries
  onMessage('getOffscreenStatus', async () => {
    await ensureOffscreenDocument();
    return { ready: true };
  });

  // Handle ToS detection notification -- set badge on tab
  onMessage('tosDetected', async ({ data, sender }) => {
    await handleTosDetected(data, sender.tab?.id);
  });

  // Handle extracted content -- store for Phase 3 analysis
  onMessage('pageContentExtracted', ({ data, sender }) => {
    handlePageContentExtracted(data, sender.tab?.id);
  });

  // Handle analysis result queries from side panel
  onMessage('getAnalysisResult', ({ data }) => {
    return getAnalysisResult(data.tabId) ?? null;
  });

  // Relay scrollToHighlight from side panel to the active tab's content script
  onMessage('scrollToHighlight', async ({ data }) => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, {
        type: 'cg:scrollToHighlight',
        data: { issueIndex: data.issueIndex },
      });
    }
  });
});
