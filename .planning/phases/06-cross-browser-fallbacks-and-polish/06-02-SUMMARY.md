---
phase: 06-cross-browser-fallbacks-and-polish
plan: 02
subsystem: llm
tags: [webllm, wllama, cloud-api, openai, gguf, wasm-inference, messaging]

# Dependency graph
requires:
  - phase: 06-cross-browser-fallbacks-and-polish
    provides: LlmBackend interface and createBackend factory
  - phase: 03-llm-engine-and-analysis
    provides: ChunkAnalysisResult types, ANALYSIS_SYSTEM_PROMPT, messaging protocol
provides:
  - WebLlmBackend class wrapping offscreen document messaging
  - WllamaBackend class for WASM-based GGUF model inference
  - CloudApiBackend class for OpenAI-compatible API fallback
affects: [06-03, 06-04]

# Tech tracking
tech-stack:
  added: []
  patterns: [offscreen-messaging-adapter, wasm-inference-with-retry, openai-compatible-api-client]

key-files:
  created:
    - src/utils/llm-backend-webllm.ts
    - src/utils/llm-backend-wllama.ts
    - src/utils/llm-backend-cloud.ts
    - tests/llm-backend-wllama.test.ts
    - tests/llm-backend-cloud.test.ts
    - tests/backend-factory.test.ts

key-decisions:
  - "WebLlmBackend is a thin messaging adapter -- no llm-engine import, all logic in offscreen document"
  - "WllamaBackend retries JSON parsing once with assistant prefill before returning empty issues"
  - "CloudApiBackend reads API key from browser.storage.local at init time"
  - "Wllama sampling config uses temp field (not temperature) per @wllama/wllama ChatCompletionOptions API"

patterns-established:
  - "Messaging adapter pattern: WebLlmBackend wraps sendMessage calls behind LlmBackend interface"
  - "JSON retry pattern: parse failure -> retry with assistant prefill -> fallback to empty result"
  - "Cloud API pattern: storage-based config, Bearer auth, JSON mode response_format"

requirements-completed: [LLM-03, LLM-04]

# Metrics
duration: 3min
completed: 2026-03-08
---

# Phase 6 Plan 2: LLM Backend Implementations Summary

**Three LlmBackend implementations: WebLLM offscreen adapter, Wllama WASM inference with JSON retry, and OpenAI-compatible cloud API fallback**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-08T12:02:16Z
- **Completed:** 2026-03-08T12:05:22Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- WebLlmBackend delegates to offscreen document via sendMessage without importing llm-engine directly
- WllamaBackend loads GGUF model via @wllama/wllama with progress reporting and JSON parse retry
- CloudApiBackend sends OpenAI-compatible chat completion requests with API key from browser.storage.local
- 18 tests passing across Wllama backend, Cloud backend, and factory resolution

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement WebLlmBackend and WllamaBackend** - `af4f204` (feat)
2. **Task 2: Implement CloudApiBackend and backend factory tests** - `de9bbc1` (feat)

## Files Created/Modified
- `src/utils/llm-backend-webllm.ts` - WebLlmBackend class, thin messaging adapter to offscreen document
- `src/utils/llm-backend-wllama.ts` - WllamaBackend class, GGUF model loading and WASM inference with JSON retry
- `src/utils/llm-backend-cloud.ts` - CloudApiBackend class, OpenAI-compatible API client with storage-based config
- `tests/llm-backend-wllama.test.ts` - 8 tests for Wllama init, inference, retry, and dispose
- `tests/llm-backend-cloud.test.ts` - 6 tests for Cloud API init, request format, parsing, errors
- `tests/backend-factory.test.ts` - 4 tests for createBackend factory resolution of all three types

## Decisions Made
- WebLlmBackend is a pure messaging adapter -- delegates entirely to offscreen document, no llm-engine dependency
- WllamaBackend retries JSON parsing once with assistant prefill `{"issues": [` before returning empty result
- CloudApiBackend reads API key/endpoint from browser.storage.local, defaults to OpenAI endpoint
- Used Wllama's `sampling.temp` field (not top-level `temperature`) per actual @wllama/wllama API

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- WXT vitest plugin provides its own `browser` global that overrides `vi.stubGlobal('browser', ...)`. Fixed cloud tests by using `vi.spyOn(browser.storage.local, 'get')` instead. Fixed Wllama test to use `expect.stringContaining` for WASM paths instead of hardcoding the extension ID.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- All three LlmBackend implementations ready for integration with backend selection logic (plan 03)
- Capability detector from plan 01 can recommend which backend to use based on WebGPU availability
- Cloud backend requires user to configure API key via extension options before use

---
*Phase: 06-cross-browser-fallbacks-and-polish*
*Completed: 2026-03-08*
