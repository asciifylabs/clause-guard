---
phase: 02-text-extraction-pipeline
plan: 01
subsystem: detection
tags: [readability, jsdom, tos-detection, text-extraction, content-script, webext-core-messaging]

# Dependency graph
requires:
  - phase: 01-extension-foundation
    provides: WXT scaffold, typed message bus (ProtocolMap), content script shell
provides:
  - Three-tier ToS page detection heuristics (URL, title/heading, content signals)
  - Readability-based text extraction with section splitting
  - Shared types for detection and extraction (DetectionResult, ExtractedContent, etc.)
  - Extended message protocol with tosDetected and pageContentExtracted
affects: [02-02-content-wiring, 03-llm-analysis, 04-side-panel]

# Tech tracking
tech-stack:
  added: ["@mozilla/readability@0.6.0", jsdom]
  patterns: [three-tier detection heuristic, document cloning before Readability, nested content node walking for section splitting]

key-files:
  created:
    - src/types/extraction.ts
    - src/utils/detection.ts
    - src/utils/extractor.ts
    - tests/detection.test.ts
    - tests/extractor.test.ts
  modified:
    - src/utils/messaging.ts
    - package.json

key-decisions:
  - "Used querySelectorAll-based content node walker for section splitting instead of direct childNodes iteration (handles Readability's nested wrapper output)"
  - "Content signal detection defaults to pageType 'tos' when only body text signals match (no URL or title context)"

patterns-established:
  - "Detection pattern: detectToSPage(url, doc) returns DetectionResult with confidence and signals"
  - "Extraction pattern: extractContent(doc, url) clones document, runs Readability with charThreshold:200, splits into sections"
  - "Test pattern: jsdom environment via pragma, createHTMLDocument for DOM fixtures"

requirements-completed: [DET-01, DET-03]

# Metrics
duration: 4min
completed: 2026-03-08
---

# Phase 2 Plan 1: Detection and Extraction Summary

**Three-tier ToS detection (URL/title/content) with Readability extraction and heading-based section splitting, backed by 30 unit tests**

## Performance

- **Duration:** 4 min
- **Started:** 2026-03-08T09:18:08Z
- **Completed:** 2026-03-08T09:21:59Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Three-tier detection heuristic identifies ToS/Privacy/Legal pages via URL patterns (high confidence), title/heading keywords (high), and content body signals (medium/low)
- Readability-based text extraction produces clean text and structured heading-based sections from varied HTML
- Extended ProtocolMap with tosDetected and pageContentExtracted message types for Phase 2 wiring
- 30 total tests passing (24 detection + 6 extraction), plus 8 existing Phase 1 tests

## Task Commits

Each task was committed atomically:

1. **Task 1: Define shared types and implement detection module with tests** - `407af44` (feat)
2. **Task 2: Implement Readability extraction module with tests and extend message protocol** - `f17d652` (feat)

## Files Created/Modified
- `src/types/extraction.ts` - Shared types: DetectionResult, DetectionNotification, TextSection, ExtractedContent
- `src/utils/detection.ts` - Three-tier detection: URL patterns, title/heading keywords, content signals
- `src/utils/extractor.ts` - Readability wrapper with document cloning and section splitting
- `tests/detection.test.ts` - 24 detection tests covering all tiers, confidence levels, page types
- `tests/extractor.test.ts` - 6 extraction tests covering parsing, sections, null handling, immutability
- `src/utils/messaging.ts` - Extended ProtocolMap with tosDetected and pageContentExtracted
- `package.json` - Added @mozilla/readability dependency

## Decisions Made
- Used a recursive content node walker (`collectContentNodes`) for section splitting instead of simple childNodes iteration, because Readability wraps output in nested `div.page > article` containers
- Content signal detection defaults pageType to 'tos' when only body text signals match (no URL or heading context to derive more specific type)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed missing jsdom dependency**
- **Found during:** Task 1 (detection tests)
- **Issue:** Vitest jsdom environment pragma requires jsdom package, which was not installed
- **Fix:** Ran `pnpm add -D jsdom`
- **Files modified:** package.json, pnpm-lock.yaml
- **Verification:** All tests run successfully with jsdom environment
- **Committed in:** 407af44 (Task 1 commit)

**2. [Rule 1 - Bug] Fixed section splitting for Readability's nested output**
- **Found during:** Task 2 (extractor implementation)
- **Issue:** splitIntoSections only checked direct children of container div, but Readability wraps content in `div#readability-page-1 > article`, so headings were not at the expected depth
- **Fix:** Replaced flat childNodes iteration with recursive content node walker that descends into wrapper elements (div, article, section, main)
- **Files modified:** src/utils/extractor.ts
- **Verification:** Section splitting test passes, sections correctly split by headings
- **Committed in:** f17d652 (Task 2 commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both fixes necessary for correct operation. No scope creep.

## Issues Encountered
None beyond the auto-fixed deviations above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Detection and extraction modules ready for content script wiring in Plan 02-02
- Message protocol extended with Phase 2 message types
- Plan 02-02 can wire detectToSPage into content.ts and add background handlers for tosDetected/pageContentExtracted

## Self-Check: PASSED

All 6 artifact files verified present. Both commit hashes verified in git log.

---
*Phase: 02-text-extraction-pipeline*
*Completed: 2026-03-08*
