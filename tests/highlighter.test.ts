/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  findTextRanges,
  wrapRangeWithMark,
  findAndHighlight,
  removeAllHighlights,
} from '../src/utils/highlighter';
import {
  createTooltipHost,
  showTooltip,
  hideTooltip,
} from '../src/utils/tooltip';
import type { Issue } from '../src/types/analysis';

function makeIssue(overrides: Partial<Issue> = {}): Issue {
  return {
    category: 'dataCollection',
    severity: 'high',
    title: 'Test Issue',
    description: 'Test description of the issue.',
    sourceQuote: 'some text',
    ...overrides,
  };
}

describe('findTextRanges', () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    root = document.createElement('div');
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it('finds exact text match in simple paragraph', () => {
    root.innerHTML = '<p>This is some text in a paragraph.</p>';
    const ranges = findTextRanges(root, 'some text');
    expect(ranges).toHaveLength(1);
    expect(ranges[0].toString()).toBe('some text');
  });

  it('normalizes whitespace to match', () => {
    root.innerHTML = '<p>This is   some\n\ntext   in a paragraph.</p>';
    const ranges = findTextRanges(root, 'some text');
    expect(ranges).toHaveLength(1);
    expect(ranges[0].toString().replace(/\s+/g, ' ')).toBe('some text');
  });

  it('returns empty array when text not found', () => {
    root.innerHTML = '<p>Nothing relevant here.</p>';
    const ranges = findTextRanges(root, 'missing phrase');
    expect(ranges).toHaveLength(0);
  });

  it('handles text spanning multiple inline elements', () => {
    root.innerHTML = '<p>This is <em>some</em> <strong>text</strong> in a paragraph.</p>';
    const ranges = findTextRanges(root, 'some text');
    expect(ranges).toHaveLength(1);
    expect(ranges[0].toString().replace(/\s+/g, ' ')).toBe('some text');
  });

  it('skips script/style/textarea elements', () => {
    root.innerHTML = `
      <script>var x = "some text";</script>
      <style>.some { text-align: left; }</style>
      <textarea>some text</textarea>
      <p>visible some text here</p>
    `;
    const ranges = findTextRanges(root, 'some text');
    expect(ranges).toHaveLength(1);
    expect(ranges[0].toString()).toBe('some text');
  });
});

describe('wrapRangeWithMark', () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    root = document.createElement('div');
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it('creates mark with correct data attributes', () => {
    root.innerHTML = '<p>This has some text inside.</p>';
    const ranges = findTextRanges(root, 'some text');
    expect(ranges).toHaveLength(1);
    const issue = makeIssue({ severity: 'critical', category: 'rightsAndIP' });
    const mark = wrapRangeWithMark(ranges[0], 0, issue);
    expect(mark.tagName).toBe('MARK');
    expect(mark.classList.contains('cg-highlight')).toBe(true);
    expect(mark.dataset.issueIndex).toBe('0');
    expect(mark.dataset.severity).toBe('critical');
    expect(mark.dataset.category).toBe('rightsAndIP');
    expect(mark.textContent).toBe('some text');
  });
});

describe('findAndHighlight', () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    root = document.createElement('div');
    document.body.appendChild(root);
  });

  afterEach(() => {
    removeAllHighlights();
    root.remove();
  });

  it('returns correct match count', () => {
    root.innerHTML = '<p>We collect your personal data for analytics.</p>';
    const issues: Issue[] = [
      makeIssue({ sourceQuote: 'personal data' }),
      makeIssue({ sourceQuote: 'not found phrase' }),
    ];
    const tooltipRoot = createTooltipHost();
    const count = findAndHighlight(issues, tooltipRoot);
    expect(count).toBe(1);
  });

  it('wraps in reverse document order preserving all ranges', () => {
    root.innerHTML = '<p>First clause here and second clause there.</p>';
    const issues: Issue[] = [
      makeIssue({ sourceQuote: 'First clause', severity: 'high' }),
      makeIssue({ sourceQuote: 'second clause', severity: 'low' }),
    ];
    const tooltipRoot = createTooltipHost();
    const count = findAndHighlight(issues, tooltipRoot);
    expect(count).toBe(2);
    const marks = document.querySelectorAll('mark.cg-highlight');
    expect(marks).toHaveLength(2);
    // Both should exist with correct text
    const texts = Array.from(marks).map((m) => m.textContent);
    expect(texts).toContain('First clause');
    expect(texts).toContain('second clause');
  });
});

describe('removeAllHighlights', () => {
  let root: HTMLDivElement;

  beforeEach(() => {
    root = document.createElement('div');
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it('restores original DOM structure', () => {
    root.innerHTML = '<p>This has some text inside.</p>';
    const tooltipRoot = createTooltipHost();
    findAndHighlight([makeIssue({ sourceQuote: 'some text' })], tooltipRoot);
    expect(document.querySelectorAll('mark.cg-highlight')).toHaveLength(1);
    removeAllHighlights();
    expect(document.querySelectorAll('mark.cg-highlight')).toHaveLength(0);
    expect(root.querySelector('p')!.textContent).toBe('This has some text inside.');
  });
});

describe('tooltip', () => {
  afterEach(() => {
    document.getElementById('clause-guard-tooltip-host')?.remove();
  });

  it('createTooltipHost returns a ShadowRoot with styles', () => {
    const sr = createTooltipHost();
    expect(sr).toBeInstanceOf(ShadowRoot);
    expect(sr.querySelector('style')).not.toBeNull();
  });

  it('showTooltip creates tooltip div', () => {
    const sr = createTooltipHost();
    const mark = document.createElement('mark');
    document.body.appendChild(mark);
    // Stub getBoundingClientRect
    mark.getBoundingClientRect = () => ({
      top: 100, left: 50, bottom: 120, right: 200, width: 150, height: 20,
      x: 50, y: 100, toJSON: () => {},
    });
    const issue = makeIssue({ title: 'Data Sharing', description: 'Shares data with third parties.', severity: 'critical' });
    showTooltip(mark, issue, sr);
    const tooltip = sr.querySelector('.cg-tooltip');
    expect(tooltip).not.toBeNull();
    expect(tooltip!.textContent).toContain('Data Sharing');
    expect(tooltip!.textContent).toContain('Shares data with third parties.');
    expect(tooltip!.textContent).toContain('critical');
    mark.remove();
  });

  it('hideTooltip removes tooltip from shadow root', () => {
    const sr = createTooltipHost();
    const mark = document.createElement('mark');
    document.body.appendChild(mark);
    mark.getBoundingClientRect = () => ({
      top: 100, left: 50, bottom: 120, right: 200, width: 150, height: 20,
      x: 50, y: 100, toJSON: () => {},
    });
    showTooltip(mark, makeIssue(), sr);
    expect(sr.querySelector('.cg-tooltip')).not.toBeNull();
    hideTooltip(sr);
    expect(sr.querySelector('.cg-tooltip')).toBeNull();
    mark.remove();
  });
});
