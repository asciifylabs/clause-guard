/**
 * Inline highlighting engine using TreeWalker-based text matching.
 *
 * Finds sourceQuote text in the DOM (with whitespace normalization),
 * wraps matches in <mark> elements with severity/category data attributes,
 * and attaches hover listeners for tooltip display.
 */
import type { Issue } from '../types/analysis';
import { showTooltip, hideTooltip } from './tooltip';

/** Elements whose text content should be skipped during matching. */
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'NOSCRIPT']);

/** Collapse whitespace runs to single space, trim, lowercase. */
export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Find all Range objects in `root` whose text matches `query`
 * after whitespace normalization.
 */
export function findTextRanges(root: Element, query: string): Range[] {
  const normalizedQuery = normalizeWhitespace(query);
  if (!normalizedQuery) return [];

  // Collect text nodes via TreeWalker, skipping forbidden elements
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node: Node): number {
      const parent = node.parentElement;
      if (parent && SKIP_TAGS.has(parent.tagName)) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const textNodes: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    textNodes.push(node as Text);
  }

  if (textNodes.length === 0) return [];

  // Build concatenated normalized text and offset map
  // Each entry: { node, startInConcat, rawChars[] } where rawChars maps
  // normalized-char-index to raw offset within node
  interface NodeMap {
    node: Text;
    startInConcat: number;
    rawToNorm: number[]; // for each raw char, its index in normalized concat
    normOffsets: number[]; // for each normalized char contributed, its raw offset in this node
  }

  const nodeMaps: NodeMap[] = [];
  let concatNorm = '';

  for (const tn of textNodes) {
    const raw = tn.textContent || '';
    const normOffsets: number[] = [];
    const rawToNorm: number[] = [];
    let prevWasSpace = concatNorm.endsWith(' ');

    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      const isWs = /\s/.test(ch);
      if (isWs) {
        if (!prevWasSpace && concatNorm.length > 0) {
          rawToNorm.push(concatNorm.length);
          normOffsets.push(i);
          concatNorm += ' ';
          prevWasSpace = true;
        } else {
          rawToNorm.push(-1); // skipped
        }
      } else {
        rawToNorm.push(concatNorm.length);
        normOffsets.push(i);
        concatNorm += ch.toLowerCase();
        prevWasSpace = false;
      }
    }

    nodeMaps.push({
      node: tn,
      startInConcat: concatNorm.length - normOffsets.length,
      rawToNorm,
      normOffsets,
    });
  }

  // Trim trailing space for matching
  const trimmedConcat = concatNorm.replace(/ $/, '');

  // Search for all occurrences
  const ranges: Range[] = [];
  let searchFrom = 0;
  while (true) {
    const idx = trimmedConcat.indexOf(normalizedQuery, searchFrom);
    if (idx === -1) break;

    const startNorm = idx;
    const endNorm = idx + normalizedQuery.length - 1;

    // Map normalized positions back to DOM nodes and offsets
    const startPos = normToDom(nodeMaps, startNorm);
    const endPos = normToDom(nodeMaps, endNorm);

    if (startPos && endPos) {
      const range = document.createRange();
      range.setStart(startPos.node, startPos.offset);
      range.setEnd(endPos.node, endPos.offset + 1);
      ranges.push(range);
    }

    searchFrom = idx + 1;
  }

  return ranges;
}

interface DomPos {
  node: Text;
  offset: number;
}

/** Map a normalized-concat index back to a DOM text node + raw offset. */
function normToDom(
  nodeMaps: Array<{
    node: Text;
    startInConcat: number;
    normOffsets: number[];
  }>,
  normIdx: number,
): DomPos | null {
  let runningStart = 0;
  for (const nm of nodeMaps) {
    const runningEnd = runningStart + nm.normOffsets.length;
    if (normIdx >= runningStart && normIdx < runningEnd) {
      const localIdx = normIdx - runningStart;
      return { node: nm.node, offset: nm.normOffsets[localIdx] };
    }
    runningStart = runningEnd;
  }
  return null;
}

/**
 * Wrap a Range in a <mark> element with issue metadata.
 */
export function wrapRangeWithMark(
  range: Range,
  issueIndex: number,
  issue: Issue,
): HTMLElement {
  const mark = document.createElement('mark');
  mark.className = 'cg-highlight';
  mark.dataset.issueIndex = String(issueIndex);
  mark.dataset.severity = issue.severity;
  mark.dataset.category = issue.category;

  const contents = range.extractContents();
  mark.appendChild(contents);
  range.insertNode(mark);

  return mark;
}

/**
 * Find and highlight all issues in the current document.
 * Wraps in reverse document order to avoid invalidating ranges.
 * Returns the number of successfully matched highlights.
 */
export function findAndHighlight(
  issues: Issue[],
  tooltipRoot: ShadowRoot,
): number {
  // Collect all ranges with their issue metadata
  const entries: Array<{ range: Range; issueIndex: number; issue: Issue }> = [];

  for (let i = 0; i < issues.length; i++) {
    const issue = issues[i];
    const ranges = findTextRanges(document.body, issue.sourceQuote);
    for (const range of ranges) {
      entries.push({ range, issueIndex: i, issue });
    }
  }

  if (entries.length === 0) return 0;

  // Sort in reverse document order so wrapping doesn't invalidate earlier ranges
  entries.sort((a, b) => {
    const cmp = a.range.compareBoundaryPoints(Range.START_TO_START, b.range);
    return -cmp; // reverse
  });

  for (const entry of entries) {
    const mark = wrapRangeWithMark(entry.range, entry.issueIndex, entry.issue);

    // Attach hover listeners for tooltip
    mark.addEventListener('mouseenter', () => {
      showTooltip(mark, entry.issue, tooltipRoot);
    });
    mark.addEventListener('mouseleave', () => {
      hideTooltip(tooltipRoot);
    });
  }

  return entries.length;
}

/**
 * Remove all highlights, restoring the original DOM structure.
 */
export function removeAllHighlights(): void {
  const marks = document.querySelectorAll('mark.cg-highlight');
  marks.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
    parent.normalize();
  });

  // Remove tooltip host
  document.getElementById('clause-guard-tooltip-host')?.remove();
}
