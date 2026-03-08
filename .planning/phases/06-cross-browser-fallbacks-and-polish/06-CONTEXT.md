# Phase 6: Cross-Browser, Fallbacks, and Polish - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Firefox support with LLM inference via background Web Worker (instead of offscreen document). WASM fallback (Wllama) for browsers without WebGPU. Optional cloud API fallback with user-provided API key. Result caching for previously analyzed ToS pages. Hardware capability detection to guide users to the best inference path.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion
- Firefox manifest and Web Worker LLM hosting approach
- Wllama WASM integration and model selection
- Cloud API fallback design (which API, key storage, opt-in flow)
- Hardware capability detection strategy (WebGPU feature detection)
- Result caching mechanism (IndexedDB, localStorage, or extension storage)
- Cache invalidation strategy (TTL, URL-based)
- User-facing messages for slower WASM performance
- First-use onboarding flow for inference path selection
- WXT cross-browser build configuration

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches. User opted for full autopilot across all phases.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/utils/llm-engine.ts`: WebLLM engine wrapper — needs abstraction for multiple backends
- `src/utils/messaging.ts`: Message bus — may need Firefox-compatible alternatives
- `src/entrypoints/offscreen/`: Chrome-only offscreen document — Firefox needs Web Worker equivalent
- `src/types/analysis.ts`: Analysis types — shared across all backends

### Established Patterns
- WXT handles cross-browser manifest generation
- Typed message protocol via @webext-core/messaging
- Zod schema validation for structured output

### Integration Points
- LLM engine abstraction layer (WebLLM/Wllama/Cloud share same interface)
- Background service worker detects capabilities and selects engine
- Cached results bypass the entire analysis pipeline

</code_context>

<deferred>
## Deferred Ideas

None — this is the final phase

</deferred>

---

*Phase: 06-cross-browser-fallbacks-and-polish*
*Context gathered: 2026-03-08*
