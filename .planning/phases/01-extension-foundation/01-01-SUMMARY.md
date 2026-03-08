---
phase: 01-extension-foundation
plan: 01
subsystem: infra
tags: [wxt, chrome-extension, manifest-v3, webext-core-messaging, vitest, typescript]

# Dependency graph
requires: []
provides:
  - WXT project scaffold with Chrome MV3 build pipeline
  - Typed message bus (sendMessage/onMessage) via @webext-core/messaging
  - Offscreen document lifecycle helpers (ensure/teardown)
  - Service worker with side panel toggle and offscreen management
  - Side panel, offscreen, and content script entrypoint shells
affects: [02-text-extraction, 03-llm-analysis, 04-side-panel, 05-inline-highlighting]

# Tech tracking
tech-stack:
  added: [wxt@0.20.18, "@webext-core/messaging@^1.4.0", vitest@^3.0.0, typescript@^5.7.0]
  patterns: [WXT file-based entrypoints, typed message protocol map, offscreen singleton lifecycle, TDD for utils]

key-files:
  created:
    - wxt.config.ts
    - vitest.config.ts
    - src/utils/messaging.ts
    - src/utils/offscreen.ts
    - src/entrypoints/background.ts
    - src/entrypoints/sidepanel/index.html
    - src/entrypoints/sidepanel/main.ts
    - src/entrypoints/offscreen/index.html
    - src/entrypoints/offscreen/main.ts
    - src/entrypoints/content.ts
    - tests/messaging.test.ts
    - tests/offscreen.test.ts
    - tests/background.test.ts
  modified: []

key-decisions:
  - "Used chrome.* directly for offscreen/sidePanel APIs (Chrome-specific, not in WXT browser polyfill)"
  - "Used vi.stubGlobal + vi.doMock for Chrome-specific API mocking in tests (fakeBrowser only covers browser.* APIs)"
  - "defineBackground returns {main: fn} -- tests must call main() explicitly"

patterns-established:
  - "Message protocol: define ProtocolMap interface in src/utils/messaging.ts, export sendMessage/onMessage"
  - "Offscreen lifecycle: always check getContexts before createDocument, wrap teardown in try/catch"
  - "Background testing: mock @/utils/messaging and @/utils/offscreen modules, call bgModule.default.main()"

requirements-completed: [DET-02, PLT-01]

# Metrics
duration: 5min
completed: 2026-03-08
---

# Phase 1 Plan 1: WXT Extension Scaffold Summary

**WXT Chrome MV3 extension with typed message bus, offscreen document lifecycle, side panel toggle, and 8 passing unit tests**

## Performance

- **Duration:** 5 min
- **Started:** 2026-03-08T08:55:23Z
- **Completed:** 2026-03-08T09:00:12Z
- **Tasks:** 3
- **Files modified:** 15

## Accomplishments
- Buildable WXT Chrome extension producing valid MV3 manifest with activeTab, offscreen, sidePanel permissions
- Typed message bus with ProtocolMap for inter-context communication (extensible for phases 2-3)
- Offscreen document singleton lifecycle with create/skip/teardown behavior
- 8 unit tests covering messaging exports, offscreen lifecycle, and side panel behavior

## Task Commits

Each task was committed atomically:

1. **Task 1: Initialize WXT project and configure build tooling** - `974f2cd` (feat)
2. **Task 2: Create message bus, offscreen lifecycle, and unit tests** - `4d28861` (test/RED), `08195e2` (feat/GREEN)
3. **Task 3: Create all extension entrypoints** - `1f8a7f4` (feat)

## Files Created/Modified
- `package.json` - WXT project with dependencies and test script
- `wxt.config.ts` - WXT config with manifest permissions and action entry
- `tsconfig.json` - Strict TypeScript extending WXT config
- `vitest.config.ts` - Vitest with WxtVitest plugin
- `src/utils/messaging.ts` - Typed ProtocolMap with sendMessage/onMessage
- `src/utils/offscreen.ts` - ensureOffscreenDocument/teardownOffscreenDocument helpers
- `src/entrypoints/background.ts` - Service worker: side panel behavior + offscreen lifecycle + message routing
- `src/entrypoints/sidepanel/index.html` - Side panel shell HTML
- `src/entrypoints/sidepanel/main.ts` - Placeholder UI for Phase 4
- `src/entrypoints/offscreen/index.html` - Offscreen document shell
- `src/entrypoints/offscreen/main.ts` - Offscreen entry (Phase 3 LLM inference)
- `src/entrypoints/content.ts` - Content script stub for Phase 2
- `tests/messaging.test.ts` - Message protocol export and type tests
- `tests/offscreen.test.ts` - Offscreen lifecycle unit tests
- `tests/background.test.ts` - Service worker behavior test

## Decisions Made
- Used `chrome.*` APIs directly for offscreen and sidePanel (Chrome-specific, not available through WXT's browser polyfill)
- Mocked Chrome-specific APIs with `vi.stubGlobal` and `vi.doMock` since WXT's fakeBrowser only covers standard browser.* APIs
- Discovered that WXT's `defineBackground` returns `{main: fn}` without executing -- tests must call `main()` explicitly

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] WXT init interactive prompt bypassed with manual setup**
- **Found during:** Task 1
- **Issue:** `npx wxt@latest init . --template vanilla` opens interactive prompt for package manager selection
- **Fix:** Manually created package.json with WXT dependencies and ran npm install
- **Files modified:** package.json
- **Verification:** npm install succeeds, wxt prepare generates types
- **Committed in:** 974f2cd (Task 1 commit)

**2. [Rule 1 - Bug] Fixed fakeBrowser.runtime.getURL mock approach**
- **Found during:** Task 2
- **Issue:** fakeBrowser.runtime.getURL is not a vi.fn mock -- calling .mockImplementation fails
- **Fix:** Used vi.stubGlobal('browser', ...) with plain function instead of fakeBrowser mock methods; used expect.stringContaining for URL assertions since WXT provides its own test-extension-id
- **Files modified:** tests/offscreen.test.ts, tests/background.test.ts
- **Verification:** All 8 tests pass
- **Committed in:** 08195e2 (Task 2 GREEN commit)

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug)
**Impact on plan:** Both auto-fixes necessary for test infrastructure correctness. No scope creep.

## Issues Encountered
None beyond the auto-fixed deviations above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Extension scaffold complete with all entrypoints, message bus, and offscreen lifecycle
- Phase 1 Plan 2 can build on this foundation
- Phase 2 (text extraction) can add content script logic and new message types to ProtocolMap
- Phase 3 (LLM engine) can add inference code to offscreen/main.ts

## Self-Check: PASSED

All 13 artifact files verified present. All 4 commit hashes verified in git log.

---
*Phase: 01-extension-foundation*
*Completed: 2026-03-08*
