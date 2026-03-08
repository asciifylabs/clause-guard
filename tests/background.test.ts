import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the messaging module to avoid webextension-polyfill browser context check
vi.mock('@/utils/messaging', () => ({
  sendMessage: vi.fn(),
  onMessage: vi.fn(),
}));

// Mock the offscreen module
vi.mock('@/utils/offscreen', () => ({
  ensureOffscreenDocument: vi.fn().mockResolvedValue(undefined),
  teardownOffscreenDocument: vi.fn().mockResolvedValue(undefined),
}));

describe('background service worker', () => {
  const mockSetPanelBehavior = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();

    // Re-apply mocks after resetModules
    vi.doMock('@/utils/messaging', () => ({
      sendMessage: vi.fn(),
      onMessage: vi.fn(),
    }));

    vi.doMock('@/utils/offscreen', () => ({
      ensureOffscreenDocument: vi.fn().mockResolvedValue(undefined),
      teardownOffscreenDocument: vi.fn().mockResolvedValue(undefined),
    }));

    // Mock browser.runtime (for onInstalled)
    vi.stubGlobal('browser', {
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
        onInstalled: {
          addListener: vi.fn(),
        },
      },
    });

    // Mock chrome.* APIs
    vi.stubGlobal('chrome', {
      sidePanel: {
        setPanelBehavior: mockSetPanelBehavior.mockResolvedValue(undefined),
      },
      runtime: {
        getContexts: vi.fn().mockResolvedValue([]),
      },
      offscreen: {
        createDocument: vi.fn().mockResolvedValue(undefined),
        closeDocument: vi.fn().mockResolvedValue(undefined),
        Reason: { WORKERS: 'WORKERS' },
      },
    });
  });

  it('setPanelBehavior is called with openPanelOnActionClick: true', async () => {
    // defineBackground returns { main: fn } -- we need to call main() to execute
    const bgModule = await import('@/entrypoints/background');
    const bgDefault = bgModule.default;

    // Execute the background script's main function
    if (bgDefault && typeof bgDefault.main === 'function') {
      bgDefault.main();
    }

    expect(mockSetPanelBehavior).toHaveBeenCalledWith({
      openPanelOnActionClick: true,
    });
  });
});
