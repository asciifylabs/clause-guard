// Content script entry point
// Phase 2 will add text extraction here

export default defineContentScript({
  matches: ['*://*/*'],
  main() {
    console.log('Clause Guard content script loaded');
  },
});
