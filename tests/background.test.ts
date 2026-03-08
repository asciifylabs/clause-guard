import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fakeBrowser } from 'wxt/testing';

describe('background service worker', () => {
  const mockSetPanelBehavior = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();

    vi.stubGlobal('chrome', {
      ...chrome,
      sidePanel: {
        setPanelBehavior: mockSetPanelBehavior.mockResolvedValue(undefined),
      },
      runtime: {
        ...chrome?.runtime,
        getContexts: vi.fn().mockResolvedValue([]),
      },
      offscreen: {
        createDocument: vi.fn().mockResolvedValue(undefined),
        closeDocument: vi.fn().mockResolvedValue(undefined),
        Reason: { WORKERS: 'WORKERS' },
      },
    });

    fakeBrowser.runtime.getURL.mockImplementation(
      (path: string) => `chrome-extension://test-id${path}`,
    );
  });

  it('setPanelBehavior is called with openPanelOnActionClick: true', async () => {
    await import('@/entrypoints/background');

    expect(mockSetPanelBehavior).toHaveBeenCalledWith({
      openPanelOnActionClick: true,
    });
  });
});
