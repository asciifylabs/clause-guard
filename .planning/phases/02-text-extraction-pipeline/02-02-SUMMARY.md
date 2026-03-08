---
phase: 02-text-extraction-pipeline
plan: 02
subsystem: content-script
tags: [content-script, background-handler, badge-api, multi-page, tabpanel, detection-pipeline, wxt]

# Dependency graph
requires:
  - phase: 02-text-extraction-pipeline
    provides: Detection heuristics (detectToSPage), Readability extraction (extractContent), typed message protocol (tosDetected, pageContentExtracted)
provides:
  - End-to-end detection pipeline from page load to extracted text in background
  - Tab-specific badge notification on ToS detection
  - Multi-page/tabbed document expansion before extraction
  - Extracted content storage keyed by tab ID for Phase 3 consumption
affects: [03-llm-analysis, 04-side-panel]

# Tech tracking
tech-stack:
  added: []
  patterns: [exported orchestration function for testability, dummy document pattern for mocked integration tests, tab-keyed Map for cross-context content storage]

key-files:
  created:
    - src/utils/multi-page.ts
    - tests/multi-page.test.ts
    - tests/content-integration.test.ts
  modified:
    - src/entrypoints/content.ts
    - src/entrypoints/background.ts

key-decisions:
  - "Exported runContentScript as separate function from defineContentScript wrapper for unit testability"
  - "Exported background handler functions (handleTosDetected, handlePageContentExtracted, getExtractedContentByTab) separately from defineBackground for testability and Phase 3 reuse"
  - "Used dummy document object in integration tests instead of jsdom to avoid esbuild/TextEncoder incompatibility with @webext-core/messaging"

patterns-established:
  - "Content script pattern: extract orchestration logic into exported function, wire into defineContentScript main()"
  - "Background handler pattern: export handler functions + storage accessors for cross-phase reuse"
  - "Integration test pattern: mock all utils modules, use dummy document, no jsdom needed when all DOM ops are mocked"

requirements-completed: [DET-01, DET-03, DET-04]

# Metrics
duration: 4min
completed: 2026-03-08
---

# Phase 2 Plan 2: Content Script Wiring and Background Handlers Summary

**End-to-end ToS detection pipeline with auto-extraction on high confidence, tab-specific badge notification, multi-page section expansion, and extracted content storage in background service worker**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-08T09:24:41Z
- **Completed:** 2026-03-08T09:29:12Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments
- Content script detects ToS pages on load (document_idle) and notifies background with tab-specific badge
- High-confidence detections auto-expand collapsed sections and extract text, sending results to background
- Medium/low confidence detections only set badge (user triggers extraction manually later)
- Multi-page handling expands details elements, hidden tabpanels, and aria-hidden content before extraction
- Linked sub-page detection identifies same-origin related ToS pages for future aggregation
- 19 new tests (8 multi-page + 11 integration), 57 total tests passing

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement multi-page handling module with tests** - `7c63802` (feat)
2. **Task 2: Wire content script and background handlers for end-to-end pipeline** - `62fb0a9` (feat)

## Files Created/Modified
- `src/utils/multi-page.ts` - Collapsed section expansion and linked sub-page detection
- `tests/multi-page.test.ts` - 8 unit tests for multi-page handling
- `src/entrypoints/content.ts` - Detection + extraction orchestration on page load
- `src/entrypoints/background.ts` - Badge notification, content storage, exported handler functions
- `tests/content-integration.test.ts` - 11 integration tests for orchestration and background handlers

## Decisions Made
- Exported `runContentScript` as a standalone async function for testability, separate from the `defineContentScript` wrapper that calls it
- Exported background handler functions (`handleTosDetected`, `handlePageContentExtracted`, `getExtractedContentByTab`) for testability and Phase 3 consumption
- Used dummy document object in integration tests instead of jsdom environment to avoid esbuild TextEncoder invariant violation when importing modules that transitively depend on `@webext-core/messaging`
- `findLinkedSubPages` normalizes URLs to origin+pathname (strips query/hash) for deduplication

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed test environment incompatibility with esbuild in jsdom**
- **Found during:** Task 2 (integration tests)
- **Issue:** `@webext-core/messaging` transitively imports esbuild which fails in jsdom due to TextEncoder/Uint8Array invariant violation
- **Fix:** Removed jsdom environment pragma from integration test file; used dummy document object since all DOM operations are in mocked dependencies
- **Files modified:** tests/content-integration.test.ts
- **Verification:** All 11 integration tests pass without jsdom environment
- **Committed in:** 62fb0a9 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Fix necessary for test environment compatibility. No scope creep.

## Issues Encountered
None beyond the auto-fixed deviation above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Full detection-to-extraction pipeline operational: page load -> detection -> badge -> extraction -> background storage
- `getExtractedContentByTab(tabId)` available for Phase 3 LLM analysis consumption
- Phase 2 complete: all three requirements (DET-01, DET-03, DET-04) satisfied
- Ready for Phase 3: LLM engine integration and clause analysis

## Self-Check: PASSED

All 5 artifact files verified present. Both commit hashes verified in git log.

---
*Phase: 02-text-extraction-pipeline*
*Completed: 2026-03-08*
