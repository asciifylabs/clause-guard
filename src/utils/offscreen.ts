/**
 * Offscreen document lifecycle management.
 * Only one offscreen document can exist per extension at a time.
 * On Firefox, offscreen documents are not supported -- functions are no-ops.
 */

const OFFSCREEN_URL = '/offscreen.html';

/**
 * Ensure an offscreen document exists. Creates one if none found.
 * Uses chrome.runtime.getContexts (Chrome 116+) to check for existing documents.
 * No-op on Firefox (offscreen API does not exist).
 */
export async function ensureOffscreenDocument(): Promise<void> {
  if (import.meta.env.FIREFOX) return;

  const offscreenUrl = browser.runtime.getURL(OFFSCREEN_URL);

  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl],
  });

  if (existingContexts.length > 0) return;

  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: [chrome.offscreen.Reason.WORKERS],
    justification: 'Host LLM inference worker',
  });
}

/**
 * Close the offscreen document if one exists.
 * No-op if no document is currently open or on Firefox.
 */
export async function teardownOffscreenDocument(): Promise<void> {
  if (import.meta.env.FIREFOX) return;

  try {
    await chrome.offscreen.closeDocument();
  } catch {
    // No document to close -- this is expected
  }
}
