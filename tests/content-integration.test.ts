import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ExtractedContent } from '@/types/extraction';

vi.mock('@/utils/messaging', () => ({
  sendMessage: vi.fn(),
  onMessage: vi.fn(),
}));

vi.mock('@/utils/detection', () => ({
  detectToSPage: vi.fn(),
}));

vi.mock('@/utils/extractor', () => ({
  extractContent: vi.fn(),
}));

vi.mock('@/utils/multi-page', () => ({
  expandCollapsedSections: vi.fn(),
}));

vi.mock('@/utils/offscreen', () => ({
  ensureOffscreenDocument: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/utils/cache', () => ({
  getCachedResult: vi.fn().mockResolvedValue(null),
  setCachedResult: vi.fn().mockResolvedValue(undefined),
  hashContent: vi.fn().mockReturnValue('test-hash'),
}));

vi.mock('@/utils/llm-backend', () => ({
  createBackend: vi.fn().mockResolvedValue({
    name: 'wllama',
    init: vi.fn().mockResolvedValue(undefined),
    analyzeChunk: vi.fn().mockResolvedValue({ issues: [] }),
    dispose: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock('@/utils/capability-detector', () => ({
  detectCapabilities: vi.fn().mockResolvedValue({ hasWebGpu: false, detectedAt: Date.now() }),
  recommendBackend: vi.fn().mockReturnValue('wllama'),
}));

// Import after mocks
import { runContentScript } from '@/entrypoints/content';
import { sendMessage } from '@/utils/messaging';
import { detectToSPage } from '@/utils/detection';
import { extractContent } from '@/utils/extractor';
import { expandCollapsedSections } from '@/utils/multi-page';
import {
  handleTosDetected,
  handlePageContentExtracted,
  getExtractedContentByTab,
} from '@/entrypoints/background';

// Cast to mocked versions
const mockSendMessage = vi.mocked(sendMessage);
const mockDetectToSPage = vi.mocked(detectToSPage);
const mockExtractContent = vi.mocked(extractContent);
const mockExpandCollapsedSections = vi.mocked(expandCollapsedSections);

// Dummy document object -- all DOM operations are in mocked dependencies
const dummyDoc = {} as Document;

const fakeExtractedContent: ExtractedContent = {
  title: 'Terms of Service',
  textContent: 'You agree to these terms...',
  htmlContent: '<p>You agree to these terms...</p>',
  excerpt: 'You agree',
  byline: null,
  length: 28,
  sections: [{ heading: 'Introduction', content: 'You agree to these terms...', index: 0 }],
  sourceUrl: 'https://example.com/terms',
  extractedAt: Date.now(),
};

describe('Content script orchestration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exits early on non-ToS pages (no messages sent)', async () => {
    mockDetectToSPage.mockReturnValue({
      isToSPage: false,
      confidence: 'low',
      pageType: 'unknown',
      signals: [],
    });

    await runContentScript('https://example.com/', dummyDoc);

    expect(mockSendMessage).not.toHaveBeenCalled();
    expect(mockExtractContent).not.toHaveBeenCalled();
    expect(mockExpandCollapsedSections).not.toHaveBeenCalled();
  });

  it('sends tosDetected message on high-confidence detection', async () => {
    mockDetectToSPage.mockReturnValue({
      isToSPage: true,
      confidence: 'high',
      pageType: 'tos',
      signals: ['url:/terms-of-service'],
    });
    mockExtractContent.mockReturnValue(fakeExtractedContent);

    await runContentScript('https://example.com/terms-of-service', dummyDoc);

    expect(mockSendMessage).toHaveBeenCalledWith('tosDetected', {
      pageType: 'tos',
      confidence: 'high',
      url: 'https://example.com/terms-of-service',
      signals: ['url:/terms-of-service'],
    });
  });

  it('calls expandCollapsedSections then extractContent on high-confidence', async () => {
    mockDetectToSPage.mockReturnValue({
      isToSPage: true,
      confidence: 'high',
      pageType: 'tos',
      signals: ['url:/tos'],
    });
    mockExtractContent.mockReturnValue(fakeExtractedContent);

    await runContentScript('https://example.com/tos', dummyDoc);

    expect(mockExpandCollapsedSections).toHaveBeenCalledWith(dummyDoc);
    expect(mockExtractContent).toHaveBeenCalledWith(dummyDoc, 'https://example.com/tos');

    // Verify order: expandCollapsedSections called before extractContent
    const expandOrder = mockExpandCollapsedSections.mock.invocationCallOrder[0];
    const extractOrder = mockExtractContent.mock.invocationCallOrder[0];
    expect(expandOrder).toBeLessThan(extractOrder);
  });

  it('sends pageContentExtracted with extracted content on high-confidence', async () => {
    mockDetectToSPage.mockReturnValue({
      isToSPage: true,
      confidence: 'high',
      pageType: 'privacy',
      signals: ['url:/privacy'],
    });
    mockExtractContent.mockReturnValue(fakeExtractedContent);

    await runContentScript('https://example.com/privacy', dummyDoc);

    expect(mockSendMessage).toHaveBeenCalledWith('pageContentExtracted', fakeExtractedContent);
  });

  it('does NOT send pageContentExtracted if extraction returns null', async () => {
    mockDetectToSPage.mockReturnValue({
      isToSPage: true,
      confidence: 'high',
      pageType: 'tos',
      signals: ['url:/tos'],
    });
    mockExtractContent.mockReturnValue(null);

    await runContentScript('https://example.com/tos', dummyDoc);

    expect(mockSendMessage).toHaveBeenCalledWith('tosDetected', expect.any(Object));
    expect(mockSendMessage).not.toHaveBeenCalledWith('pageContentExtracted', expect.any(Object));
  });

  it('sends tosDetected but NOT extractContent on medium-confidence', async () => {
    mockDetectToSPage.mockReturnValue({
      isToSPage: true,
      confidence: 'medium',
      pageType: 'tos',
      signals: ['content:hereby agree', 'content:governing law', 'content:indemnify'],
    });

    await runContentScript('https://example.com/page', dummyDoc);

    expect(mockSendMessage).toHaveBeenCalledWith('tosDetected', expect.objectContaining({
      pageType: 'tos',
      confidence: 'medium',
    }));
    expect(mockExtractContent).not.toHaveBeenCalled();
    expect(mockExpandCollapsedSections).not.toHaveBeenCalled();
  });

  it('does not send tosDetected when pageType is unknown', async () => {
    mockDetectToSPage.mockReturnValue({
      isToSPage: true,
      confidence: 'low',
      pageType: 'unknown',
      signals: ['content:personal data'],
    });

    await runContentScript('https://example.com/page', dummyDoc);

    expect(mockSendMessage).not.toHaveBeenCalledWith('tosDetected', expect.any(Object));
  });
});

describe('Background handler - tosDetected', () => {
  let mockSetBadgeText: ReturnType<typeof vi.fn>;
  let mockSetBadgeBgColor: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockSetBadgeText = vi.fn().mockResolvedValue(undefined);
    mockSetBadgeBgColor = vi.fn().mockResolvedValue(undefined);
    browser.action.setBadgeText = mockSetBadgeText;
    browser.action.setBadgeBackgroundColor = mockSetBadgeBgColor;
  });

  it('sets badge text and color with tab-specific tabId', async () => {
    await handleTosDetected(
      {
        pageType: 'tos',
        confidence: 'high',
        url: 'https://example.com/terms',
        signals: ['url:/terms'],
      },
      42,
    );

    expect(mockSetBadgeText).toHaveBeenCalledWith({ text: '!', tabId: 42 });
    expect(mockSetBadgeBgColor).toHaveBeenCalledWith({ color: '#e53e3e', tabId: 42 });
  });

  it('does nothing if tabId is undefined', async () => {
    await handleTosDetected(
      {
        pageType: 'tos',
        confidence: 'high',
        url: 'https://example.com/terms',
        signals: ['url:/terms'],
      },
      undefined,
    );

    expect(mockSetBadgeText).not.toHaveBeenCalled();
  });
});

describe('Background handler - pageContentExtracted', () => {
  it('stores extracted content keyed by tab ID', () => {
    handlePageContentExtracted(fakeExtractedContent, 42);

    const stored = getExtractedContentByTab(42);
    expect(stored).toEqual(fakeExtractedContent);
  });

  it('does nothing if tabId is undefined', () => {
    handlePageContentExtracted(fakeExtractedContent, undefined);
    // No error thrown, content not stored for undefined tab
  });
});
