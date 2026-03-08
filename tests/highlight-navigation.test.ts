/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * Tests for highlight navigation wiring:
 * - Content script highlight injection on analysisComplete
 * - Duplicate prevention
 * - scrollToHighlight with flash animation
 */

// Mock highlighter module
vi.mock('@/utils/highlighter', () => ({
  findAndHighlight: vi.fn().mockReturnValue(3),
  removeAllHighlights: vi.fn(),
}));

vi.mock('@/utils/tooltip', () => ({
  createTooltipHost: vi.fn().mockReturnValue({
    appendChild: vi.fn(),
    querySelector: vi.fn(),
  }),
  showTooltip: vi.fn(),
  hideTooltip: vi.fn(),
}));

// Provide browser.runtime.onMessage for content script listeners
const browserListeners: Array<(message: any, sender: any, sendResponse: any) => void> = [];

vi.stubGlobal('browser', {
  runtime: {
    onMessage: {
      addListener: vi.fn((fn: any) => browserListeners.push(fn)),
      removeListener: vi.fn(),
    },
  },
});

import { findAndHighlight } from '@/utils/highlighter';
import { createTooltipHost } from '@/utils/tooltip';
import {
  setupHighlightListeners,
  _resetState,
} from '@/utils/content-highlight';

const mockIssues = [
  {
    category: 'dataCollection' as const,
    severity: 'high' as const,
    title: 'Data sharing',
    description: 'Your data may be shared.',
    sourceQuote: 'we share your data',
  },
];

describe('Content highlight wiring', () => {
  beforeEach(() => {
    browserListeners.length = 0;
    vi.clearAllMocks();
    _resetState();

    // Set up a basic DOM
    document.body.innerHTML = '<p>Some terms of service text</p>';

    // Stub readyState
    Object.defineProperty(document, 'readyState', {
      value: 'complete',
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('calls findAndHighlight when receiving cg:highlightResults with issues', () => {
    setupHighlightListeners();
    expect(browserListeners.length).toBeGreaterThan(0);

    // Simulate message
    const listener = browserListeners[0];
    listener(
      { type: 'cg:highlightResults', data: { issues: mockIssues } },
      {},
      vi.fn(),
    );

    expect(createTooltipHost).toHaveBeenCalledOnce();
    expect(findAndHighlight).toHaveBeenCalledWith(
      mockIssues,
      expect.anything(),
    );
  });

  it('does NOT re-highlight if highlights already applied', () => {
    setupHighlightListeners();
    const listener = browserListeners[0];

    // First call
    listener(
      { type: 'cg:highlightResults', data: { issues: mockIssues } },
      {},
      vi.fn(),
    );
    // Second call
    listener(
      { type: 'cg:highlightResults', data: { issues: mockIssues } },
      {},
      vi.fn(),
    );

    expect(findAndHighlight).toHaveBeenCalledTimes(1);
  });

  it('scrollToHighlight scrolls to matching mark element with flash', () => {
    vi.useFakeTimers();

    // Create a mark element
    const mark = document.createElement('mark');
    mark.className = 'cg-highlight';
    mark.dataset.issueIndex = '0';
    mark.scrollIntoView = vi.fn();
    document.body.appendChild(mark);

    setupHighlightListeners();
    const listener = browserListeners[0];

    listener(
      { type: 'cg:scrollToHighlight', data: { issueIndex: 0 } },
      {},
      vi.fn(),
    );

    expect(mark.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
    });
    expect(mark.classList.contains('cg-highlight-flash')).toBe(true);

    // After timeout, class should be removed
    vi.advanceTimersByTime(1500);
    expect(mark.classList.contains('cg-highlight-flash')).toBe(false);

    vi.useRealTimers();
  });

  it('scrollToHighlight does nothing gracefully if mark not found', () => {
    setupHighlightListeners();
    const listener = browserListeners[0];

    // Should not throw
    expect(() => {
      listener(
        { type: 'cg:scrollToHighlight', data: { issueIndex: 99 } },
        {},
        vi.fn(),
      );
    }).not.toThrow();
  });
});
