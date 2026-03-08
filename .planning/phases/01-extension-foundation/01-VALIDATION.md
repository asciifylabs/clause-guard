---
phase: 1
slug: extension-foundation
status: active
nyquist_compliant: true
wave_0_complete: true
created: 2026-03-08
updated: 2026-03-08
---

# Phase 1 -- Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts (created in Plan 01, Task 1) |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm test` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test && npx wxt build`
- **Before `/gsd:verify-work`:** Full suite must be green + build succeeds
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | Status |
|---------|------|------|-------------|-----------|-------------------|--------|
| 01-01-T1 | 01 | 1 | PLT-01 | smoke | `npm test && npx wxt build` | pending |
| 01-01-T2 | 01 | 1 | DET-02 | unit | `npm test` | pending |
| 01-01-T3 | 01 | 1 | PLT-01 | smoke | `npm test && npx wxt build` | pending |
| 01-02-T1 | 02 | 2 | PLT-01 | smoke | `npx wxt build && cat .output/chrome-mv3/manifest.json` | pending |
| 01-02-T2 | 02 | 2 | DET-02, PLT-01 | manual | Load in Chrome, click toolbar, verify side panel | pending |

*Status: pending / green / red / flaky*

---

## Wave 0 Requirements

- [x] `vitest` -- installed as dev dependency in Plan 01, Task 1
- [x] `vitest.config.ts` -- created with WxtVitest plugin in Plan 01, Task 1
- [x] Test files -- created in Plan 01, Task 2 (messaging, offscreen, background)

*All Wave 0 dependencies are addressed by Plan 01, Task 1.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Extension installs on Chrome | PLT-01 | Requires real browser | Load unpacked extension in chrome://extensions, verify no errors |
| Toolbar button opens side panel | DET-02 | Requires real browser | Click toolbar icon, verify side panel opens |
| Service worker manages offscreen doc | PLT-01 | Chrome-only API | Open devtools > service worker, verify offscreen doc creation |
| activeTab permission only | PLT-01 | Manifest review | Inspect manifest.json, confirm only activeTab permission |

*All Phase 1 manual behaviors are covered by Plan 02, Task 2 (checkpoint:human-verify).*

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 5s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** ready
