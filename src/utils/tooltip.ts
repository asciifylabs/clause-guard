/**
 * Shadow DOM tooltip for inline highlights.
 *
 * Creates an isolated tooltip container that floats above highlighted
 * text, showing issue title, description, and severity pill.
 */
import type { Issue } from '../types/analysis';

const TOOLTIP_CSS = `
.cg-tooltip {
  position: fixed;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  max-width: 320px;
  font-family: system-ui, -apple-system, sans-serif;
  font-size: 13px;
  line-height: 1.4;
  color: #1e293b;
  z-index: 2147483647;
  pointer-events: auto;
}
.cg-tooltip-title {
  font-weight: 600;
  margin-bottom: 4px;
}
.cg-tooltip-desc {
  margin-bottom: 6px;
  color: #475569;
}
.cg-tooltip-severity {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.cg-tooltip-severity[data-severity="critical"] { background: rgba(239,68,68,0.15); color: #dc2626; }
.cg-tooltip-severity[data-severity="high"]     { background: rgba(249,115,22,0.15); color: #ea580c; }
.cg-tooltip-severity[data-severity="medium"]   { background: rgba(234,179,8,0.15);  color: #ca8a04; }
.cg-tooltip-severity[data-severity="low"]      { background: rgba(132,204,22,0.15); color: #65a30d; }
.cg-tooltip-severity[data-severity="info"]     { background: rgba(107,114,128,0.15); color: #6b7280; }
`;

/** Escape HTML special chars for safe innerHTML usage. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Create an isolated Shadow DOM host for tooltips.
 * Appended to document.body with zero visual footprint.
 */
export function createTooltipHost(): ShadowRoot {
  const existing = document.getElementById('clause-guard-tooltip-host');
  if (existing) {
    return existing.shadowRoot!;
  }

  const host = document.createElement('div');
  host.id = 'clause-guard-tooltip-host';
  Object.assign(host.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '0',
    height: '0',
    overflow: 'visible',
    zIndex: '2147483647',
    pointerEvents: 'none',
  });
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = TOOLTIP_CSS;
  shadow.appendChild(style);

  return shadow;
}

/**
 * Show tooltip above a mark element with issue details.
 */
export function showTooltip(
  mark: HTMLElement,
  issue: Issue,
  shadowRoot: ShadowRoot,
): void {
  // Remove any existing tooltip first
  hideTooltip(shadowRoot);

  const rect = mark.getBoundingClientRect();
  const tooltip = document.createElement('div');
  tooltip.className = 'cg-tooltip';

  tooltip.innerHTML = `
    <div class="cg-tooltip-title">${escapeHtml(issue.title)}</div>
    <div class="cg-tooltip-desc">${escapeHtml(issue.description)}</div>
    <span class="cg-tooltip-severity" data-severity="${escapeHtml(issue.severity)}">${escapeHtml(issue.severity)}</span>
  `;

  // Position above the mark element
  tooltip.style.left = `${rect.left}px`;
  tooltip.style.top = `${rect.top - 8}px`;
  tooltip.style.transform = 'translateY(-100%)';

  shadowRoot.appendChild(tooltip);
}

/**
 * Remove tooltip from shadow root.
 */
export function hideTooltip(shadowRoot: ShadowRoot): void {
  const existing = shadowRoot.querySelector('.cg-tooltip');
  if (existing) {
    existing.remove();
  }
}
