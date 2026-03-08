# Phase 3: LLM Engine and Analysis - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Integrate WebLLM with Phi-3.5-mini in the offscreen document for in-browser LLM inference. Chunk long ToS documents into processable sections, analyze each for data collection risks, rights/IP concerns, unusual clauses, and vague language. Validate output against a Zod schema producing structured JSON with categories, severity, and source references. Show model download progress and cache the model in IndexedDB.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
- WebLLM initialization and model loading in offscreen document
- Prompt engineering for ToS analysis (system prompt, few-shot examples)
- Document chunking strategy (token-based, section-based, or hybrid)
- Chunk result aggregation and deduplication approach
- Zod schema design for structured analysis output
- Severity scoring algorithm per issue
- Model download progress reporting mechanism
- IndexedDB caching strategy for model weights
- Error handling for inference failures and timeouts
- Memory management for loaded model in offscreen document

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches. User opted for full autopilot across all phases.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/utils/messaging.ts`: Typed message bus — extend with LLM-related message types (analysisProgress, analysisComplete, modelDownloadProgress)
- `src/utils/offscreen.ts`: Offscreen document lifecycle — already manages creation/teardown
- `src/entrypoints/offscreen/main.ts`: Offscreen document shell — will host WebLLM engine
- `src/types/extraction.ts`: ExtractedContent type — input for analysis pipeline

### Established Patterns
- WXT entrypoints with file conventions
- @webext-core/messaging typed protocol map
- TDD with vitest, jsdom environment for DOM tests

### Integration Points
- Background receives extracted text (from Phase 2) → forwards to offscreen for analysis
- Offscreen runs WebLLM inference → sends structured results back to background
- Background stores results and notifies side panel (Phase 4)
- Progress updates flow from offscreen → background → side panel

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 03-llm-engine-and-analysis*
*Context gathered: 2026-03-08*
