# Phase 2: Text Extraction Pipeline - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Auto-detect ToS/Privacy Policy pages via URL patterns, page title, and content heuristics. Extract clean, structured text from varied HTML using Readability. Handle multi-page or tabbed ToS documents. Pass extracted text to the service worker via the message bus for LLM consumption.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
- ToS/Privacy Policy detection heuristics (URL patterns, title keywords, content signals)
- How to surface the "offer to analyze" prompt to the user (badge, notification, auto-open panel)
- Readability integration approach and text cleaning pipeline
- Multi-page/tabbed document handling strategy
- Text chunking and section boundary detection
- Message format for passing extracted text to service worker
- Content script injection timing and lifecycle

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches. User opted for full autopilot across all phases.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/utils/messaging.ts`: Typed message bus with protocol map — extend with new message types for text extraction
- `src/entrypoints/content.ts`: Content script shell — will host the extraction logic
- `src/entrypoints/background.ts`: Service worker — will receive extracted text via message bus

### Established Patterns
- WXT file-convention entrypoints
- @webext-core/messaging typed protocol map
- TypeScript strict mode

### Integration Points
- Content script sends extracted text → background service worker via message bus
- Background routes text to offscreen document (Phase 3) for LLM processing
- Detection signals may trigger side panel opening (Phase 4)

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-text-extraction-pipeline*
*Context gathered: 2026-03-08*
