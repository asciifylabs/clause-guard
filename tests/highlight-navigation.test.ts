import { describe, it, expect, vi, beforeEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { fakeBrowser } from 'wxt/testing';

/**
 * Tests for highlight navigation wiring.
 *
 * Uses JSDOM directly (not as vitest environment) to avoid esbuild
 * TextEncoder invariant violation when @webext-core/messaging is
 * transitively imported.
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

// Capture listeners registered via the real browser global (from WXT fakeBrowser)
let capturedListeners: Array<(message: any, sender: any, sendResponse: any) => void> = [];

describe('Content highlight wiring', () => {
  let dom: JSDOM;

  beforeEach(() => {
    capturedListeners = [];
    vi.clearAllMocks();
    _resetState();

    // Set up a minimal DOM
    dom = new JSDOM('<!DOCTYPE html><html><head></head><body><p>Some terms of service text</p></body></html>');
    vi.stubGlobal('document', dom.window.document);

    Object.defineProperty(document, 'readyState', {
      value: 'complete',
      writable: true,
      configurable: true,
    });

    // Spy on the WXT-provided browser.runtime.onMessage.addListener
    vi.spyOn(fakeBrowser.runtime.onMessage, 'addListener').mockImplementation(
      (fn: any) => { capturedListeners.push(fn); },
    );
  });

  it('calls findAndHighlight when receiving cg:highlightResults with issues', () => {
    setupHighlightListeners();
    expect(capturedListeners.length).toBeGreaterThan(0);

    const listener = capturedListeners[0];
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
    const listener = capturedListeners[0];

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
    const listener = capturedListeners[0];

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
    const listener = capturedListeners[0];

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
