---
phase: 05-inline-highlighting
plan: 02
subsystem: ui
tags: [chrome-messaging, content-script, shadow-dom, inline-highlight, navigation]

requires:
  - phase: 05-inline-highlighting-01
    provides: "highlighter engine (findAndHighlight, createTooltipHost, highlight CSS)"
  - phase: 04-side-panel
    provides: "IssueCard, IssueList, App with analysis result display"
provides:
  - "Extended ProtocolMap with scrollToHighlight and highlightResults"
  - "Content script highlight injection on analysis completion"
  - "Panel-to-page scroll navigation with flash animation"
  - "Background relay for tab-targeted highlight messages"
affects: [06-cross-browser]

tech-stack:
  added: []
  patterns: ["raw chrome.tabs.sendMessage for tab-targeted messaging", "chrome.runtime.onMessage for content script tab receivers"]

key-files:
  created:
    - src/utils/content-highlight.ts
    - tests/highlight-navigation.test.ts
  modified:
    - src/utils/messaging.ts
    - src/entrypoints/content.ts
    - src/entrypoints/background.ts
    - src/entrypoints/sidepanel/components/IssueCard.tsx
    - src/entrypoints/sidepanel/components/IssueList.tsx

key-decisions:
  - "Raw chrome messaging for tab-targeted messages instead of @webext-core/messaging to avoid routing issues"
  - "Duplicate highlight guard via boolean flag (highlightsApplied) in content-highlight module"
  - "Global issueIndex passed through IssueList to IssueCard via Map lookup for correct scroll targeting"

patterns-established:
  - "cg: prefix on raw chrome message types to namespace content script messages"
  - "Separate content-highlight module for highlight wiring (not inline in content.ts)"

requirements-completed: [RES-03, RES-04]

duration: 2min
completed: 2026-03-08
---

# Phase 5 Plan 2: Highlight Navigation Wiring Summary

**End-to-end highlight wiring: analysis results trigger inline mark injection, panel clicks scroll to highlighted clauses with blue flash animation**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-08T10:38:08Z
- **Completed:** 2026-03-08T10:41:00Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments
- Extended message protocol with scrollToHighlight and highlightResults entries
- Content script receives analysis results via raw chrome messaging and injects highlights with duplicate prevention
- IssueCard click triggers scroll-to-highlight with smooth scroll and 1.5s blue flash animation
- Background relays scrollToHighlight from side panel to active tab's content script
- All 118 tests pass across 14 test files

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend message protocol and wire highlight injection** - `45149ca` (feat)
2. **Task 2: Background relay and side panel click-to-navigate** - `31d7a27` (feat)

## Files Created/Modified
- `src/utils/content-highlight.ts` - Chrome message listeners for highlight injection and scroll navigation
- `src/utils/messaging.ts` - Extended ProtocolMap with scrollToHighlight and highlightResults
- `src/entrypoints/content.ts` - Wired setupHighlightListeners into content script main()
- `src/entrypoints/background.ts` - Sends highlightResults after analysis, relays scrollToHighlight to tab
- `src/entrypoints/sidepanel/components/IssueCard.tsx` - Added click handler sending scrollToHighlight with issueIndex
- `src/entrypoints/sidepanel/components/IssueList.tsx` - Passes global issueIndex to each IssueCard
- `tests/highlight-navigation.test.ts` - 4 tests for highlight wiring and navigation

## Decisions Made
- Used raw chrome.tabs.sendMessage / chrome.runtime.onMessage for tab-targeted messages instead of @webext-core/messaging to avoid the routing issue identified in research (Pitfall 6)
- Kept ProtocolMap entries for type documentation but actual tab-targeted messaging uses raw chrome APIs with "cg:" prefix
- Global issue index computed via Map lookup in IssueList to ensure correct scroll targeting across grouped categories

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Inline highlighting fully wired end-to-end
- Phase 5 complete -- ready for Phase 6 (cross-browser/fallbacks)

---
*Phase: 05-inline-highlighting*
*Completed: 2026-03-08*
