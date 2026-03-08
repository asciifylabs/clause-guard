import { onMessage } from '@/utils/messaging';
import { ensureOffscreenDocument } from '@/utils/offscreen';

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
});
