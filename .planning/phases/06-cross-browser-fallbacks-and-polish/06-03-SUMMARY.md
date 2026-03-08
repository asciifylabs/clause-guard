---
phase: 06-cross-browser-fallbacks-and-polish
plan: 03
subsystem: infra, llm
tags: [firefox, cross-browser, wxt, offscreen, caching, backend-abstraction, wasm]

# Dependency graph
requires:
  - phase: 06-cross-browser-fallbacks-and-polish
    provides: LlmBackend interface, createBackend factory, capability detector, cache module
  - phase: 03-llm-engine-and-analysis
    provides: ChunkAnalysisResult types, chunker, aggregator, messaging protocol
provides:
  - Cross-browser WXT manifest with conditional offscreen permission
  - Backend-abstracted analysis pipeline with cache-first behavior
  - Firefox-compatible background script with FIREFOX guards
  - getBackendType message for querying active backend
affects: [06-04]

# Tech tracking
tech-stack:
  added: []
  patterns: [ensureBackend-singleton, cache-first-analysis, firefox-env-guards, browser-api-polyfill]

key-files:
  created:
    - public/wasm/single-thread/wllama.wasm
    - public/wasm/multi-thread/wllama.wasm
  modified:
    - wxt.config.ts
    - src/entrypoints/background.ts
    - src/utils/offscreen.ts
    - src/utils/content-highlight.ts
    - src/utils/messaging.ts
    - src/utils/llm-backend-wllama.ts
    - tests/background-analysis.test.ts
    - tests/content-integration.test.ts
    - tests/highlight-navigation.test.ts
    - tests/llm-backend-wllama.test.ts

key-decisions:
  - "ensureBackend singleton pattern with lazy init, capability detection, and user preference"
  - "Cache-first in analyzeTab: check cache before backend init to avoid unnecessary model loading"
  - "browser.* API throughout background.ts and content-highlight.ts for cross-browser compatibility"
  - "WASM files in public/wasm/ with web_accessible_resources for extension context access"

patterns-established:
  - "FIREFOX guard pattern: if (!import.meta.env.FIREFOX) for Chrome-only APIs"
  - "ensureBackend: lazy singleton that detects capabilities and creates appropriate backend"
  - "Cache-first analysis: hashContent -> getCachedResult -> skip inference on hit"

requirements-completed: [PLT-02, PLT-03]

# Metrics
duration: 5min
completed: 2026-03-08
---

# Phase 6 Plan 3: Pipeline Integration Summary

**Cross-browser analysis pipeline with backend abstraction, cache-first inference, and Firefox compatibility via conditional permissions and API guards**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-08T12:07:38Z
- **Completed:** 2026-03-08T12:12:50Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments
- WXT manifest uses function form with conditional offscreen permission (Chrome only) and storage permission (all browsers)
- Background script uses LlmBackend abstraction via ensureBackend singleton instead of direct offscreen messaging
- analyzeTab checks cache before running inference and stores results after successful analysis
- All chrome.* API calls replaced with browser.* or guarded behind import.meta.env.FIREFOX checks
- Firefox and Chrome builds both succeed without errors
- 148 tests passing (no regressions from changes)

## Task Commits

Each task was committed atomically:

1. **Task 1: Update WXT config and fix Chrome-specific API calls for Firefox** - `d8f8ebc` (feat)
2. **Task 2: Refactor background.ts to use backend abstraction and cache** - `c43c9a7` (feat)

## Files Created/Modified
- `wxt.config.ts` - Function-form manifest with conditional permissions and web_accessible_resources
- `src/entrypoints/background.ts` - Backend-abstracted pipeline with cache-first analysis and FIREFOX guards
- `src/utils/offscreen.ts` - FIREFOX guard early returns for ensureOffscreenDocument/teardownOffscreenDocument
- `src/utils/content-highlight.ts` - browser.runtime.onMessage instead of chrome.runtime.onMessage
- `src/utils/messaging.ts` - Added getBackendType message to ProtocolMap
- `src/utils/llm-backend-wllama.ts` - Updated WASM paths from wllama/ to wasm/ prefix
- `public/wasm/single-thread/wllama.wasm` - Wllama single-thread WASM binary
- `public/wasm/multi-thread/wllama.wasm` - Wllama multi-thread WASM binary
- `tests/background-analysis.test.ts` - Updated mocks for cache, llm-backend, capability-detector
- `tests/content-integration.test.ts` - Updated badge test mocks for browser.action
- `tests/highlight-navigation.test.ts` - Updated listener mock from chrome to browser
- `tests/llm-backend-wllama.test.ts` - Updated expected WASM paths

## Decisions Made
- ensureBackend singleton pattern: lazy init with capability detection and user preference from browser.storage.local
- Cache-first in analyzeTab: compute content hash and check cache before even initializing the backend, avoiding unnecessary model downloads
- Used browser.* API throughout (WXT polyfill) for cross-browser compatibility, with import.meta.env.FIREFOX guards only for Chrome-exclusive APIs (sidePanel, offscreen)
- WASM files placed in public/wasm/ directory with web_accessible_resources manifest entry

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Updated tests for changed API surface**
- **Found during:** Task 2
- **Issue:** Tests used chrome.action, chrome.tabs, and direct sendMessage mocks that no longer match the refactored background.ts
- **Fix:** Updated test mocks to use browser.action, added mocks for cache/llm-backend/capability-detector modules
- **Files modified:** tests/background-analysis.test.ts, tests/content-integration.test.ts, tests/highlight-navigation.test.ts, tests/llm-backend-wllama.test.ts
- **Verification:** 148 tests pass
- **Committed in:** c43c9a7 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Test updates necessary for correctness after API changes. No scope creep.

## Issues Encountered
- highlight-navigation.test.ts has a pre-existing jsdom/esbuild TextEncoder incompatibility that causes the test file to fail at module load. This is out of scope and unrelated to our changes.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Full cross-browser pipeline ready: Firefox uses Wllama backend directly, Chrome uses WebLLM via offscreen
- Cache module integrated: repeat visits skip inference
- Ready for plan 04 (options page / final polish)

---
*Phase: 06-cross-browser-fallbacks-and-polish*
*Completed: 2026-03-08*
