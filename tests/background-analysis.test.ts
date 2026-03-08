import { describe, it, expect, vi, beforeEach } from 'vitest';

// Use vi.hoisted for mock variables referenced in vi.mock factories
const { mockSendMessage, mockOnMessage, mockEnsureOffscreen, mockGetCachedResult, mockSetCachedResult, mockHashContent, mockCreateBackend, mockDetectCapabilities, mockRecommendBackend } = vi.hoisted(() => ({
  mockSendMessage: vi.fn(),
  mockOnMessage: vi.fn(),
  mockEnsureOffscreen: vi.fn().mockResolvedValue(undefined),
  mockGetCachedResult: vi.fn().mockResolvedValue(null),
  mockSetCachedResult: vi.fn().mockResolvedValue(undefined),
  mockHashContent: vi.fn().mockReturnValue('abc123'),
  mockCreateBackend: vi.fn(),
  mockDetectCapabilities: vi.fn().mockResolvedValue({ hasWebGpu: false, detectedAt: Date.now() }),
  mockRecommendBackend: vi.fn().mockReturnValue('wllama'),
}));

vi.mock('@/utils/messaging', () => ({
  sendMessage: mockSendMessage,
  onMessage: mockOnMessage,
}));

vi.mock('@/utils/offscreen', () => ({
  ensureOffscreenDocument: mockEnsureOffscreen,
  teardownOffscreenDocument: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/utils/cache', () => ({
  getCachedResult: mockGetCachedResult,
  setCachedResult: mockSetCachedResult,
  hashContent: mockHashContent,
}));

vi.mock('@/utils/llm-backend', () => ({
  createBackend: mockCreateBackend,
}));

vi.mock('@/utils/capability-detector', () => ({
  detectCapabilities: mockDetectCapabilities,
  recommendBackend: mockRecommendBackend,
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

    vi.doMock('@/utils/cache', () => ({
      getCachedResult: mockGetCachedResult,
      setCachedResult: mockSetCachedResult,
      hashContent: mockHashContent,
    }));

    vi.doMock('@/utils/llm-backend', () => ({
      createBackend: mockCreateBackend,
    }));

    vi.doMock('@/utils/capability-detector', () => ({
      detectCapabilities: mockDetectCapabilities,
      recommendBackend: mockRecommendBackend,
    }));

    // Mock browser.runtime + storage + action + tabs
    vi.stubGlobal('browser', {
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
        onInstalled: { addListener: vi.fn() },
      },
      storage: {
        local: {
          get: vi.fn().mockResolvedValue({}),
        },
      },
      action: {
        setBadgeText: vi.fn().mockResolvedValue(undefined),
        setBadgeBackgroundColor: vi.fn().mockResolvedValue(undefined),
      },
      tabs: {
        query: vi.fn().mockResolvedValue([{ id: 42 }]),
        sendMessage: vi.fn().mockResolvedValue(undefined),
      },
    });

    // Mock chrome.* APIs (for sidePanel which is Chrome-only)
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
        sendMessage: vi.fn().mockResolvedValue(undefined),
      },
    });

    // Mock backend with init and analyzeChunk
    const mockBackend = {
      name: 'wllama',
      init: vi.fn().mockResolvedValue(undefined),
      analyzeChunk: vi.fn().mockImplementation((text: string) => {
        return Promise.resolve(makeMockChunkResult(0));
      }),
      dispose: vi.fn().mockResolvedValue(undefined),
    };
    mockCreateBackend.mockResolvedValue(mockBackend);

    // Cache returns null (no cached result) by default
    mockGetCachedResult.mockResolvedValue(null);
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

  it('analyzeTab checks cache before running inference', async () => {
    const { analyzeTab, handlePageContentExtracted } = await import(
      '@/entrypoints/background'
    );
    const content = makeTestContent();
    handlePageContentExtracted(content, 42);

    await analyzeTab(42);

    expect(mockHashContent).toHaveBeenCalled();
    expect(mockGetCachedResult).toHaveBeenCalledWith('https://example.com/tos', 'abc123');
  });

  it('analyzeTab stores result in cache after successful analysis', async () => {
    const { analyzeTab, handlePageContentExtracted } = await import(
      '@/entrypoints/background'
    );
    const content = makeTestContent();
    handlePageContentExtracted(content, 42);

    await analyzeTab(42);

    expect(mockSetCachedResult).toHaveBeenCalledWith(
      'https://example.com/tos',
      'abc123',
      expect.objectContaining({ documentTitle: 'Test Terms of Service' }),
    );
  });

  it('analyzeTab uses backend abstraction instead of direct messaging', async () => {
    const { analyzeTab, handlePageContentExtracted } = await import(
      '@/entrypoints/background'
    );
    const content = makeTestContent();
    handlePageContentExtracted(content, 42);

    await analyzeTab(42);

    // Should have called createBackend
    expect(mockCreateBackend).toHaveBeenCalled();
    // Should NOT have called sendMessage with 'initModel' or 'analyzeChunk'
    const initModelCalls = mockSendMessage.mock.calls.filter(
      (c: unknown[]) => c[0] === 'initModel',
    );
    const analyzeChunkCalls = mockSendMessage.mock.calls.filter(
      (c: unknown[]) => c[0] === 'analyzeChunk',
    );
    expect(initModelCalls.length).toBe(0);
    expect(analyzeChunkCalls.length).toBe(0);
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
