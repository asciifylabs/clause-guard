# Phase 5: Inline Highlighting - Research

**Researched:** 2026-03-08
**Domain:** DOM text matching, inline highlighting, Shadow DOM isolation, tooltip injection
**Confidence:** HIGH

## Summary

Phase 5 requires finding analysis `sourceQuote` text on the host ToS page, visually highlighting it, showing tooltips on hover, and enabling panel-to-page navigation. The core challenge is a reliable text-matching algorithm that handles whitespace normalization and text split across DOM nodes, combined with UI injection that does not break the host page.

Two approaches exist for highlighting: the CSS Custom Highlight API and span wrapping. The CSS Custom Highlight API is now supported across all major browsers (including Firefox 140+) and avoids DOM mutation, but it only supports a limited set of CSS properties (background-color, color, text-decoration, text-shadow) and provides no mechanism for hover/click event detection on highlighted ranges. Since Phase 5 requires tooltip display on hover, the CSS Custom Highlight API alone is insufficient. **Span wrapping is the recommended approach** -- it wraps matched text in `<mark>` elements that support full event handling and tooltip attachment. Tooltips and overlay UI should be rendered inside a Shadow DOM container to prevent style leakage in both directions.

**Primary recommendation:** Use span-wrapping with `<mark>` elements for highlights (enabling hover/click events), a single Shadow DOM host for tooltip/overlay UI, and TreeWalker-based text matching with whitespace normalization.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None -- all implementation decisions are at Claude's discretion.

### Claude's Discretion
- Highlight color scheme (by severity vs by category)
- CSS Custom Highlight API vs span-wrapping approach
- Shadow DOM isolation strategy for injected UI
- Tooltip design and positioning
- Panel-to-page scroll navigation implementation
- Text matching algorithm (exact match, fuzzy match, or range-based)
- Animation/transition for scroll-to-highlight
- Highlight toggle (show/hide all highlights)

### Deferred Ideas (OUT OF SCOPE)
None
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| RES-03 | Extension highlights problematic clauses inline on the actual page | Text matching via TreeWalker + span wrapping with severity-based color coding |
| RES-04 | User can click panel item to navigate to highlighted clause on page | Message bus extension + scrollIntoView with smooth scroll animation |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Native DOM APIs | - | TreeWalker, Range, Element.scrollIntoView | No external deps needed for DOM traversal and scrolling |
| Shadow DOM (native) | - | Style isolation for tooltip container | Built-in browser API, no library needed |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @webext-core/messaging | ^1.4.0 | Already in project; extend for highlight navigation messages | Panel-to-content-script communication |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Span wrapping | CSS Custom Highlight API | Highlight API avoids DOM mutation but cannot attach hover/click events or show tooltips -- disqualified for this phase's requirements |
| Custom tooltip positioning | Floating UI (@floating-ui/dom) | Adds ~8KB dependency for edge-case positioning; manual positioning with getBoundingClientRect is sufficient for tooltip-on-highlight since highlights are inline text |
| Shadow DOM tooltip | iframe injection | Heavier isolation but adds complexity; Shadow DOM is the standard approach for extensions |

**Installation:**
No new dependencies required. All functionality uses native browser APIs and the existing `@webext-core/messaging` library.

## Architecture Patterns

### Recommended Project Structure
```
src/
  utils/
    highlighter.ts       # Text matching + span wrapping logic
    tooltip.ts           # Shadow DOM tooltip container + rendering
  entrypoints/
    content.ts           # Extended to receive analysis results and trigger highlighting
    content-highlight.css  # Highlight styles (injected into page, scoped via unique class prefix)
  types/
    analysis.ts          # Existing -- already has sourceQuote field
  utils/
    messaging.ts         # Extended with scrollToHighlight + highlightResults messages
```

### Pattern 1: TreeWalker Text Matching
**What:** Walk all text nodes in the document body, build a normalized text buffer, find sourceQuote matches, then map buffer offsets back to DOM Range objects.
**When to use:** Every time analysis results arrive in the content script.
**Example:**
```typescript
function findTextRanges(root: Element, query: string): Range[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: { node: Text; start: number; end: number }[] = [];
  let offset = 0;

  // Build text buffer with node offset mapping
  let node: Text | null;
  while ((node = walker.nextNode() as Text | null)) {
    const len = node.textContent?.length ?? 0;
    nodes.push({ node, start: offset, end: offset + len });
    offset += len;
  }

  const fullText = nodes.map((n) => n.node.textContent).join('');
  const normalizedFull = normalizeWhitespace(fullText);
  const normalizedQuery = normalizeWhitespace(query);

  // Find match in normalized text
  const matchIndex = normalizedFull.indexOf(normalizedQuery);
  if (matchIndex === -1) return [];

  // Map normalized offset back to original offsets
  // Then create Range spanning the matched text nodes
  return [createRangeFromOffset(nodes, matchIndex, normalizedQuery.length)];
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}
```

### Pattern 2: Span Wrapping with Mark Elements
**What:** Surround matched text with `<mark>` elements that carry data attributes for issue identification, severity, and category.
**When to use:** After text ranges are found.
**Example:**
```typescript
function wrapRangeWithMark(range: Range, issueIndex: number, issue: Issue): void {
  const mark = document.createElement('mark');
  mark.className = 'cg-highlight';
  mark.dataset.issueIndex = String(issueIndex);
  mark.dataset.severity = issue.severity;
  mark.dataset.category = issue.category;
  // Preserve original content
  mark.appendChild(range.extractContents());
  range.insertNode(mark);
}
```

### Pattern 3: Shadow DOM Tooltip Container
**What:** Create a single Shadow DOM host element appended to document.body. All tooltip UI renders inside this shadow root, fully isolated from host page styles.
**When to use:** Once, when highlights are first injected.
**Example:**
```typescript
function createTooltipHost(): ShadowRoot {
  const host = document.createElement('div');
  host.id = 'clause-guard-tooltip-host';
  host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });
  // Inject tooltip styles into shadow root
  const style = document.createElement('style');
  style.textContent = tooltipCSS;
  shadow.appendChild(style);
  return shadow;
}
```

### Pattern 4: Panel-to-Page Navigation via Message Bus
**What:** Extend the messaging protocol with a `scrollToHighlight` message. IssueCard click sends the message; content script receives it and scrolls to the matching `<mark>` element.
**When to use:** When user clicks an issue in the side panel.
**Example:**
```typescript
// In messaging.ts ProtocolMap:
scrollToHighlight(data: { issueIndex: number }): void;
highlightResults(data: { tabId: number }): void;

// In content script handler:
onMessage('scrollToHighlight', ({ data }) => {
  const mark = document.querySelector(`mark.cg-highlight[data-issue-index="${data.issueIndex}"]`);
  if (mark) {
    mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Flash animation to draw attention
    mark.classList.add('cg-highlight-flash');
    setTimeout(() => mark.classList.remove('cg-highlight-flash'), 1500);
  }
});
```

### Anti-Patterns to Avoid
- **Mutating text content directly:** Never use innerHTML or textContent replacement to inject highlights -- it destroys event listeners and form state on the host page. Always use Range.extractContents() + insertNode().
- **Global CSS without scoping:** Never inject unscoped CSS into the host page. All highlight styles must use a unique prefix (e.g., `cg-highlight`) and tooltip styles must live inside the Shadow DOM.
- **Highlighting inside script/style/textarea/input elements:** The TreeWalker must skip non-visible elements to avoid breaking the page.
- **Re-highlighting on every message:** Track whether highlights are already applied for a given analysis result to avoid duplicate wrapping.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Smooth scrolling | Custom animation loop | `Element.scrollIntoView({ behavior: 'smooth', block: 'center' })` | Native, performant, handles all edge cases |
| Unique element identification | UUID generator | `data-issue-index` attributes with numeric index from Issue array | Simple, deterministic, matches panel list order |
| Message routing | Custom postMessage protocol | `@webext-core/messaging` (already in project) | Type-safe, handles sender/receiver context, already wired |

## Common Pitfalls

### Pitfall 1: Text Not Found Due to Whitespace Differences
**What goes wrong:** The `sourceQuote` from LLM analysis may not exactly match the DOM text due to whitespace normalization, line breaks, or non-breaking spaces.
**Why it happens:** HTML rendering collapses whitespace; the LLM may have received pre-processed text with different whitespace.
**How to avoid:** Normalize both the DOM text and the sourceQuote before matching -- collapse all whitespace to single spaces, trim, and do case-insensitive comparison.
**Warning signs:** Many highlights fail to match (0 highlights shown despite issues in panel).

### Pitfall 2: Span Wrapping Breaks Page Layout
**What goes wrong:** Wrapping text in `<mark>` elements can break CSS selectors, flex layouts, or JavaScript that depends on specific DOM structure.
**Why it happens:** The page may use `> *` selectors, nth-child selectors, or JavaScript that enumerates child nodes.
**How to avoid:** Use `<mark>` elements (semantically appropriate, inline by default), keep styles minimal (only background-color and cursor), avoid adding display or positioning properties to the mark element itself.
**Warning signs:** Page layout shifts after highlighting; interactive elements stop working.

### Pitfall 3: Tooltip Styled by Host Page
**What goes wrong:** Host page CSS bleeds into tooltip, making it unreadable or invisible.
**Why it happens:** Injected DOM elements inherit host page styles unless isolated.
**How to avoid:** Render all tooltip UI inside a Shadow DOM container. The Shadow DOM boundary prevents style inheritance.
**Warning signs:** Tooltip looks different on different websites.

### Pitfall 4: Multiple Highlights Overlapping
**What goes wrong:** When two sourceQuotes overlap in the DOM, span wrapping one breaks the range for the other.
**Why it happens:** DOM manipulation invalidates previously computed Range objects.
**How to avoid:** Find all ranges first, then wrap in reverse document order (last match first). This preserves earlier ranges because DOM mutations only affect nodes after the mutation point.
**Warning signs:** Second or third highlight throws DOM exception.

### Pitfall 5: Content Script Message Timing
**What goes wrong:** Content script receives `highlightResults` message before the page is fully loaded, or before a previous highlight pass is complete.
**Why it happens:** The background script sends the message immediately after analysis completes.
**How to avoid:** Guard the highlight function with a ready check (document.readyState === 'complete' or MutationObserver) and debounce/deduplicate calls.
**Warning signs:** Highlights appear partially or not at all on slow-loading pages.

### Pitfall 6: sendMessage from Side Panel to Content Script
**What goes wrong:** `@webext-core/messaging` sendMessage goes to the background script, not directly to a content script tab.
**Why it happens:** Extension messaging architecture routes through the background by default.
**How to avoid:** The side panel sends `scrollToHighlight` to the background, which relays to the content script via `chrome.tabs.sendMessage(tabId, ...)`. Alternatively, use `onMessage` in the content script and have the background relay. Check if @webext-core/messaging supports `tabId` targeting -- if not, use raw `chrome.tabs.sendMessage`.
**Warning signs:** Content script never receives the scroll message.

## Code Examples

### Complete Text Matching and Highlighting Flow
```typescript
// Source: Native DOM APIs

interface HighlightMatch {
  range: Range;
  issueIndex: number;
  issue: Issue;
}

function findAndHighlight(issues: Issue[]): number {
  const body = document.body;
  const matches: HighlightMatch[] = [];

  // 1. Find all matches
  for (let i = 0; i < issues.length; i++) {
    const ranges = findTextRanges(body, issues[i].sourceQuote);
    for (const range of ranges) {
      matches.push({ range, issueIndex: i, issue: issues[i] });
    }
  }

  // 2. Sort by document position (reverse order for safe wrapping)
  matches.sort((a, b) => {
    const pos = a.range.compareBoundaryPoints(Range.START_TO_START, b.range);
    return -pos; // Reverse: wrap last-in-document first
  });

  // 3. Wrap each match
  for (const match of matches) {
    wrapRangeWithMark(match.range, match.issueIndex, match.issue);
  }

  return matches.length;
}
```

### Severity Color Scheme
```css
/* Injected into host page -- scoped with cg- prefix */
mark.cg-highlight {
  cursor: pointer;
  border-radius: 2px;
  padding: 1px 0;
  transition: background-color 0.2s;
}
mark.cg-highlight[data-severity="critical"] { background-color: rgba(239, 68, 68, 0.3); }
mark.cg-highlight[data-severity="high"]     { background-color: rgba(249, 115, 22, 0.3); }
mark.cg-highlight[data-severity="medium"]   { background-color: rgba(234, 179, 8, 0.25); }
mark.cg-highlight[data-severity="low"]      { background-color: rgba(132, 204, 22, 0.2); }
mark.cg-highlight[data-severity="info"]     { background-color: rgba(107, 114, 128, 0.15); }

mark.cg-highlight:hover {
  filter: brightness(0.9);
}

mark.cg-highlight-flash {
  animation: cg-flash 1.5s ease;
}

@keyframes cg-flash {
  0%, 100% { box-shadow: none; }
  25%, 75% { box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.5); }
}
```

### Tooltip Inside Shadow DOM
```typescript
function showTooltip(mark: HTMLElement, issue: Issue, shadowRoot: ShadowRoot): void {
  // Remove any existing tooltip
  const existing = shadowRoot.querySelector('.cg-tooltip');
  existing?.remove();

  const rect = mark.getBoundingClientRect();
  const tooltip = document.createElement('div');
  tooltip.className = 'cg-tooltip';
  tooltip.style.pointerEvents = 'auto';
  tooltip.innerHTML = `
    <div class="cg-tooltip-title">${escapeHtml(issue.title)}</div>
    <div class="cg-tooltip-desc">${escapeHtml(issue.description)}</div>
    <div class="cg-tooltip-severity">${issue.severity}</div>
  `;

  // Position above the mark element
  tooltip.style.position = 'fixed';
  tooltip.style.left = `${rect.left}px`;
  tooltip.style.top = `${rect.top - 8}px`;
  tooltip.style.transform = 'translateY(-100%)';

  shadowRoot.appendChild(tooltip);
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Span wrapping only | CSS Custom Highlight API | Chrome 105+ / Firefox 140+ (2025) | Non-destructive highlighting possible, but limited to styling-only (no events) |
| iframe isolation | Shadow DOM | Widely supported since 2020 | Lighter, same-document isolation without cross-origin restrictions |
| window.find() for text search | TreeWalker + Range API | Always preferred | Reliable programmatic access with offset tracking |

**Deprecated/outdated:**
- `document.execCommand('hiliteColor')`: Deprecated, unreliable, modifies contentEditable state
- `window.find()`: Non-standard, limited control, cannot create Range objects

## Open Questions

1. **Partial sourceQuote matches**
   - What we know: The LLM's sourceQuote may be truncated or slightly different from the actual page text.
   - What's unclear: How frequently partial matches will occur in practice with Phi-3.5-mini output.
   - Recommendation: Start with normalized exact matching. If match rates are low (< 70%), add substring/fuzzy matching as a follow-up. Log match statistics to console for debugging.

2. **Dynamic page content (SPAs)**
   - What we know: Some ToS pages may load content dynamically or use client-side routing.
   - What's unclear: Whether re-highlighting is needed after DOM mutations.
   - Recommendation: For v1, highlight once when results arrive. Defer MutationObserver-based re-highlighting to a future iteration if needed.

3. **Performance with many highlights**
   - What we know: A typical ToS analysis might produce 5-20 issues.
   - What's unclear: Impact on very long pages with many matches.
   - Recommendation: 5-20 highlights is well within performance bounds. No optimization needed for v1.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 3.x |
| Config file | vitest.config.ts |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run --reporter=verbose` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RES-03 | Text matching finds sourceQuote in DOM | unit | `npx vitest run tests/highlighter.test.ts -x` | No -- Wave 0 |
| RES-03 | Span wrapping creates mark elements with correct attributes | unit | `npx vitest run tests/highlighter.test.ts -x` | No -- Wave 0 |
| RES-03 | Highlight colors match severity levels | unit | `npx vitest run tests/highlighter.test.ts -x` | No -- Wave 0 |
| RES-04 | scrollToHighlight message triggers scrollIntoView | unit | `npx vitest run tests/highlight-navigation.test.ts -x` | No -- Wave 0 |
| RES-04 | Panel IssueCard click sends scrollToHighlight message | unit | `npx vitest run tests/highlight-navigation.test.ts -x` | No -- Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run --reporter=verbose`
- **Per wave merge:** `npx vitest run --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/highlighter.test.ts` -- covers RES-03 (text matching, span wrapping, color mapping)
- [ ] `tests/highlight-navigation.test.ts` -- covers RES-04 (scroll-to-highlight, message handling)

## Sources

### Primary (HIGH confidence)
- [MDN CSS Custom Highlight API](https://developer.mozilla.org/en-US/docs/Web/API/CSS_Custom_Highlight_API) - API capabilities, limitations, browser support
- [MDN ::highlight() pseudo-element](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/::highlight) - Allowed CSS properties (only color, background-color, text-decoration, text-shadow)
- [MDN TreeWalker](https://developer.mozilla.org/en-US/docs/Web/API/TreeWalker) - Text node traversal API
- [MDN Shadow DOM](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM) - Shadow DOM isolation

### Secondary (MEDIUM confidence)
- [Sling Academy - Interactive Annotations](https://www.slingacademy.com/article/interactive-annotations-using-the-css-custom-highlight-api-in-javascript/) - Confirmed ::highlight cannot receive hover/click events directly
- [Floating UI Shadow DOM issues](https://github.com/floating-ui/floating-ui/issues/2934) - Known positioning issues with Shadow DOM; use fixed strategy
- [Chrome Extensions and Shadow DOM](https://railwaymen.org/blog/chrome-extensions-shadow-dom) - Shadow DOM patterns for content script UI

### Tertiary (LOW confidence)
- None

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - all native browser APIs, no library selection needed
- Architecture: HIGH - span wrapping is a well-established pattern for interactive text highlighting; Shadow DOM isolation is standard for extensions
- Pitfalls: HIGH - common issues well-documented across extension development guides
- Text matching: MEDIUM - exact match approach is solid but real-world LLM sourceQuote accuracy with Phi-3.5-mini is untested

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (stable browser APIs, unlikely to change)
