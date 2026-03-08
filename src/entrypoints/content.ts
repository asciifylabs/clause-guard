import { sendMessage } from '@/utils/messaging';
import { detectToSPage } from '@/utils/detection';
import { extractContent } from '@/utils/extractor';
import { expandCollapsedSections } from '@/utils/multi-page';
import { setupHighlightListeners } from '@/utils/content-highlight';
import type { DetectionResult } from '@/types/extraction';

/**
 * Core orchestration logic for content script.
 * Exported separately for testability (avoids WXT defineContentScript wrapper in tests).
 */
export async function runContentScript(url: string, doc: Document): Promise<void> {
  // Step 1: Run detection
  const detection: DetectionResult = detectToSPage(url, doc);
  if (!detection.isToSPage) return;

  // Step 2: Notify background (sets badge) -- only for known page types
  if (detection.pageType === 'unknown') return;

  await sendMessage('tosDetected', {
    pageType: detection.pageType,
    confidence: detection.confidence,
    url,
    signals: detection.signals,
  });

  // Step 3: Auto-extract on high confidence only
  if (detection.confidence === 'high') {
    expandCollapsedSections(doc);
    const content = extractContent(doc, url);
    if (content) {
      await sendMessage('pageContentExtracted', content);
    }
  }
}

export default defineContentScript({
  matches: ['*://*/*'],
  runAt: 'document_idle',

  async main() {
    setupHighlightListeners();
    await runContentScript(window.location.href, document);
  },
});
