import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fakeBrowser } from 'wxt/testing';

describe('offscreen lifecycle', () => {
  const mockGetContexts = vi.fn();
  const mockCreateDocument = vi.fn();
  const mockCloseDocument = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();

    // Mock chrome.runtime.getContexts (Chrome-specific, not in fakeBrowser)
    vi.stubGlobal('chrome', {
      ...chrome,
      runtime: {
        ...chrome?.runtime,
        getContexts: mockGetContexts,
      },
      offscreen: {
        createDocument: mockCreateDocument,
        closeDocument: mockCloseDocument,
        Reason: { WORKERS: 'WORKERS' },
      },
    });

    // fakeBrowser provides browser.runtime.getURL
    fakeBrowser.runtime.getURL.mockImplementation(
      (path: string) => `chrome-extension://test-id${path}`,
    );
  });

  it('ensureOffscreenDocument creates when no contexts exist', async () => {
    mockGetContexts.mockResolvedValue([]);
    mockCreateDocument.mockResolvedValue(undefined);

    const { ensureOffscreenDocument } = await import('@/utils/offscreen');
    await ensureOffscreenDocument();

    expect(mockGetContexts).toHaveBeenCalledWith({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: ['chrome-extension://test-id/offscreen.html'],
    });
    expect(mockCreateDocument).toHaveBeenCalledWith({
      url: '/offscreen.html',
      reasons: ['WORKERS'],
      justification: 'Host LLM inference worker',
    });
  });

  it('ensureOffscreenDocument skips creation when context already exists', async () => {
    mockGetContexts.mockResolvedValue([{ contextType: 'OFFSCREEN_DOCUMENT' }]);

    const { ensureOffscreenDocument } = await import('@/utils/offscreen');
    await ensureOffscreenDocument();

    expect(mockGetContexts).toHaveBeenCalled();
    expect(mockCreateDocument).not.toHaveBeenCalled();
  });

  it('teardownOffscreenDocument calls closeDocument', async () => {
    mockCloseDocument.mockResolvedValue(undefined);

    const { teardownOffscreenDocument } = await import('@/utils/offscreen');
    await teardownOffscreenDocument();

    expect(mockCloseDocument).toHaveBeenCalled();
  });

  it('teardownOffscreenDocument does not throw when no document exists', async () => {
    mockCloseDocument.mockRejectedValue(new Error('No offscreen document'));

    const { teardownOffscreenDocument } = await import('@/utils/offscreen');
    await expect(teardownOffscreenDocument()).resolves.not.toThrow();
  });
});
