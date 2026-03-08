import { describe, it, expect, vi, beforeEach } from 'vitest';

// Use vi.hoisted for mock variables referenced in vi.mock factories
const { mockSendMessage, mockOnMessage, mockEnsureOffscreen } = vi.hoisted(() => ({
  mockSendMessage: vi.fn(),
  mockOnMessage: vi.fn(),
  mockEnsureOffscreen: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/utils/messaging', () => ({
  sendMessage: mockSendMessage,
  onMessage: mockOnMessage,
}));

vi.mock('@/utils/offscreen', () => ({
  ensureOffscreenDocument: mockEnsureOffscreen,
  teardownOffscreenDocument: vi.fn().mockResolvedValue(undefined),
}));

import type { ChunkAnalysisResult } from '@/types/analysis';
import type { ExtractedContent } from '@/types/extraction';

function makeTestContent(): ExtractedContent {
  return {
    title: 'Test Terms of Service',
    textContent: 'Full text content here.',
    htmlContent: '<p>Full text content here.</p>',
    excerpt: 'An excerpt.',
    byline: null,
    length: 500,
    sections: [
      { heading: 'Section 1', content: 'We collect your data and share it.', index: 0 },
      { heading: 'Section 2', content: 'We retain all rights to your content.', index: 1 },
    ],
    sourceUrl: 'https://example.com/tos',
    extractedAt: Date.now(),
  };
}

function makeMockChunkResult(index: number): ChunkAnalysisResult {
  return {
    issues: [
      {
        category: 'dataCollection',
        severity: 'high',
        title: `Issue from chunk ${index}`,
        description: `Description for chunk ${index}`,
        sourceQuote: `Quote from chunk ${index}`,
      },
    ],
  };
}

describe('background analysis orchestration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();

    // Re-apply mocks after resetModules
    vi.doMock('@/utils/messaging', () => ({
      sendMessage: mockSendMessage,
      onMessage: mockOnMessage,
    }));

    vi.doMock('@/utils/offscreen', () => ({
      ensureOffscreenDocument: mockEnsureOffscreen,
      teardownOffscreenDocument: vi.fn().mockResolvedValue(undefined),
    }));

    // Mock browser.runtime
    vi.stubGlobal('browser', {
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
        onInstalled: { addListener: vi.fn() },
      },
    });

    // Mock chrome.* APIs
    vi.stubGlobal('chrome', {
      sidePanel: {
        setPanelBehavior: vi.fn().mockResolvedValue(undefined),
      },
      runtime: {
        getContexts: vi.fn().mockResolvedValue([]),
      },
      offscreen: {
        createDocument: vi.fn().mockResolvedValue(undefined),
        closeDocument: vi.fn().mockResolvedValue(undefined),
        Reason: { WORKERS: 'WORKERS' },
      },
      action: {
        setBadgeText: vi.fn().mockResolvedValue(undefined),
        setBadgeBackgroundColor: vi.fn().mockResolvedValue(undefined),
      },
      tabs: {
        query: vi.fn().mockResolvedValue([{ id: 42 }]),
      },
    });

    // Mock sendMessage to return appropriate values per message type
    mockSendMessage.mockImplementation((type: string, data: unknown) => {
      if (type === 'initModel') return Promise.resolve({ ready: true });
      if (type === 'analyzeChunk') {
        const d = data as { chunkIndex: number };
        return Promise.resolve(makeMockChunkResult(d.chunkIndex));
      }
      // Progress and complete messages are fire-and-forget
      return Promise.resolve(undefined);
    });
  });

  it('analyzeTab with stored content produces aggregated result with correct structure', async () => {
    const { analyzeTab, handlePageContentExtracted } = await import(
      '@/entrypoints/background'
    );
    const content = makeTestContent();
    handlePageContentExtracted(content, 42);

    const result = await analyzeTab(42);

    expect(result).toBeDefined();
    expect(result.issues).toBeDefined();
    expect(Array.isArray(result.issues)).toBe(true);
    expect(result.documentTitle).toBe('Test Terms of Service');
    expect(result.sourceUrl).toBe('https://example.com/tos');
    expect(result.modelId).toBeDefined();
    expect(result.summary).toBeDefined();
    expect(result.analyzedAt).toBeGreaterThan(0);
  });

  it('analyzeTab sends correct number of analyzeChunk messages (one per chunk)', async () => {
    const { analyzeTab, handlePageContentExtracted } = await import(
      '@/entrypoints/background'
    );
    const content = makeTestContent();
    handlePageContentExtracted(content, 42);

    await analyzeTab(42);

    const chunkCalls = mockSendMessage.mock.calls.filter(
      (c: unknown[]) => c[0] === 'analyzeChunk',
    );
    // Two small sections should fit in one chunk
    expect(chunkCalls.length).toBeGreaterThanOrEqual(1);
  });

  it('analyzeTab sends analysisProgress messages with incrementing chunksComplete', async () => {
    const { analyzeTab, handlePageContentExtracted } = await import(
      '@/entrypoints/background'
    );
    const content = makeTestContent();
    handlePageContentExtracted(content, 42);

    await analyzeTab(42);

    const progressCalls = mockSendMessage.mock.calls.filter(
      (c: unknown[]) => c[0] === 'analysisProgress',
    );
    // Should have at least initial progress (0) + one after chunk completion
    expect(progressCalls.length).toBeGreaterThanOrEqual(2);

    // First progress should have chunksComplete: 0
    expect(progressCalls[0][1].chunksComplete).toBe(0);

    // Last progress should have chunksComplete equal to chunksTotal
    const lastProgress = progressCalls[progressCalls.length - 1][1];
    expect(lastProgress.chunksComplete).toBe(lastProgress.chunksTotal);
  });

  it('analyzeTab with missing content throws Error', async () => {
    const { analyzeTab } = await import('@/entrypoints/background');

    await expect(analyzeTab(999)).rejects.toThrow();
  });

  it('getAnalysisResult returns stored result after analyzeTab completes', async () => {
    const { analyzeTab, handlePageContentExtracted, getAnalysisResult } =
      await import('@/entrypoints/background');
    const content = makeTestContent();
    handlePageContentExtracted(content, 42);

    await analyzeTab(42);

    const stored = getAnalysisResult(42);
    expect(stored).toBeDefined();
    expect(stored!.documentTitle).toBe('Test Terms of Service');
    expect(stored!.issues).toBeDefined();
  });
});
