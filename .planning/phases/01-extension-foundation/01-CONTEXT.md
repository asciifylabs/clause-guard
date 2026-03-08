# Phase 1: Extension Foundation - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Scaffold a WXT-based Chrome extension with Manifest V3. Deliver a working toolbar button that opens the side panel, a service worker that manages offscreen document lifecycle, and a message bus connecting all extension components. Only the activeTab permission is used.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
- WXT project structure and configuration
- Message bus design (typed message passing between content script, service worker, offscreen document, side panel)
- Offscreen document creation/teardown lifecycle
- Toolbar button behavior (open side panel on click)
- Side panel shell (empty placeholder — content comes in Phase 4)
- Build tooling and dev workflow setup
- TypeScript configuration and shared types
- Icon placeholder design

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches. User opted to skip discussion for this infrastructure phase.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- None — greenfield project, no existing code

### Established Patterns
- None yet — this phase establishes the foundational patterns

### Integration Points
- This phase creates the scaffold that all subsequent phases build on
- Message bus established here will be used by Phase 2 (text extraction), Phase 3 (LLM engine), Phase 4 (side panel), and Phase 5 (inline highlighting)

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-extension-foundation*
*Context gathered: 2026-03-08*
