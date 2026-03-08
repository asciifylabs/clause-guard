# Phase 5: Inline Highlighting - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Highlight problematic clauses directly on the ToS page with color-coding by severity or category. Hovering shows annotation tooltips explaining concerns. Clicking an issue in the side panel scrolls to the corresponding highlighted clause. Injected highlights use Shadow DOM to avoid breaking host page layout.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
- Highlight color scheme (by severity vs by category)
- CSS Custom Highlight API vs span-wrapping approach
- Shadow DOM isolation strategy for injected UI
- Tooltip design and positioning
- Panel-to-page scroll navigation implementation
- Text matching algorithm (exact match, fuzzy match, or range-based)
- Animation/transition for scroll-to-highlight
- Highlight toggle (show/hide all highlights)

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches. User opted for full autopilot across all phases.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/types/analysis.ts`: Issue type with sourceQuote field — the text to find and highlight
- `src/entrypoints/content.ts`: Content script — will host highlight injection logic
- `src/utils/messaging.ts`: Message bus — extend with highlight navigation messages
- `src/entrypoints/sidepanel/components/IssueCard.tsx`: Click handler will trigger scroll-to-highlight

### Established Patterns
- Content script runs in page context (Phase 2)
- Message bus for cross-component communication
- Plain CSS for UI styling (Phase 4)

### Integration Points
- Content script receives analysis results → finds and highlights source quotes on page
- Side panel IssueCard click → sends message → content script scrolls to highlight
- Highlights must not interfere with page's own styling or functionality

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 05-inline-highlighting*
*Context gathered: 2026-03-08*
