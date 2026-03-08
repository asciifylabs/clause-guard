import { onMessage } from '@/utils/messaging';
import { ensureOffscreenDocument } from '@/utils/offscreen';
import type { DetectionNotification, ExtractedContent } from '@/types/extraction';

/** Tab-keyed store for extracted content, consumed by Phase 3 analysis. */
const extractedContentByTab = new Map<number, ExtractedContent>();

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
});
