/**
 * Content script highlight wiring.
 *
 * Listens for chrome messages from the background script to:
 * 1. Apply inline highlights when analysis results arrive
 * 2. Scroll to a specific highlight when the panel requests navigation
 */
import type { Issue } from '@/types/analysis';
import { findAndHighlight } from '@/utils/highlighter';
import { createTooltipHost } from '@/utils/tooltip';

/** CSS for highlight marks -- injected once into the page <head>. */
const HIGHLIGHT_CSS = `
mark.cg-highlight {
  border-radius: 2px;
  cursor: pointer;
  transition: filter 0.15s ease;
}
mark.cg-highlight:hover {
  filter: brightness(0.9);
}
mark.cg-highlight[data-severity="critical"] { background-color: rgba(239, 68, 68, 0.3); }
mark.cg-highlight[data-severity="high"]     { background-color: rgba(249, 115, 22, 0.3); }
mark.cg-highlight[data-severity="medium"]   { background-color: rgba(234, 179, 8, 0.25); }
mark.cg-highlight[data-severity="low"]      { background-color: rgba(132, 204, 22, 0.2); }
mark.cg-highlight[data-severity="info"]     { background-color: rgba(107, 114, 128, 0.15); }

@keyframes cg-highlight-flash {
  0%   { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.6); }
  50%  { box-shadow: 0 0 8px 4px rgba(59, 130, 246, 0.3); }
  100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0); }
}
mark.cg-highlight.cg-highlight-flash {
  animation: cg-highlight-flash 1.5s ease-out;
}
`;

let tooltipRoot: ShadowRoot | null = null;
let highlightsApplied = false;

/** Reset module state (for testing). */
export function _resetState(): void {
  tooltipRoot = null;
  highlightsApplied = false;
}

/** Inject highlight CSS into the page head (idempotent). */
function injectHighlightStyles(): void {
  if (document.getElementById('clause-guard-highlight-styles')) return;
  const style = document.createElement('style');
  style.id = 'clause-guard-highlight-styles';
  style.textContent = HIGHLIGHT_CSS;
  document.head.appendChild(style);
}

/** Handle highlightResults message. */
function handleHighlightResults(issues: Issue[]): void {
  if (highlightsApplied) return;
  if (!issues || issues.length === 0) return;

  const readyState = document.readyState;
  if (readyState !== 'complete' && readyState !== 'interactive') return;

  injectHighlightStyles();

  if (!tooltipRoot) {
    tooltipRoot = createTooltipHost();
  }

  findAndHighlight(issues, tooltipRoot);
  highlightsApplied = true;
}

/** Handle scrollToHighlight message. */
function handleScrollToHighlight(issueIndex: number): void {
  const mark = document.querySelector(
    `mark.cg-highlight[data-issue-index="${issueIndex}"]`,
  );
  if (!mark) return;

  (mark as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
  mark.classList.add('cg-highlight-flash');
  setTimeout(() => {
    mark.classList.remove('cg-highlight-flash');
  }, 1500);
}

/**
 * Set up chrome.runtime.onMessage listeners for highlight wiring.
 * Uses raw chrome messaging (not @webext-core/messaging) because these
 * messages are sent tab-targeted from the background script.
 */
export function setupHighlightListeners(): void {
  browser.runtime.onMessage.addListener((message: any, _sender: any, _sendResponse: any) => {
    if (message.type === 'cg:highlightResults') {
      handleHighlightResults(message.data.issues);
    }
    if (message.type === 'cg:scrollToHighlight') {
      handleScrollToHighlight(message.data.issueIndex);
    }
  });
}
