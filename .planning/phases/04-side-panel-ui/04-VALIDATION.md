---
phase: 4
slug: side-panel-ui
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-08
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest + @testing-library/react |
| **Config file** | vitest.config.ts |
| **Quick run command** | `npm test` |
| **Full suite command** | `npm test -- --run` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test -- --run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | Status |
|---------|------|------|-------------|-----------|-------------------|--------|
| TBD | 01 | 1 | RES-02 | unit | `npm test` | ⬜ pending |
| TBD | 01 | 1 | RES-01 | component | `npm test` | ⬜ pending |
| TBD | 02 | 2 | RES-01 | manual | Load in Chrome | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `react`, `react-dom`, `@types/react`, `@types/react-dom` — React dependencies
- [ ] `@wxt-dev/module-react` — WXT React integration
- [ ] `@testing-library/react`, `@testing-library/jest-dom` — Component testing

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Side panel shows letter grade | RES-02 | Visual verification | Analyze a ToS page, verify grade displays correctly |
| Issues grouped by category | RES-01 | Visual verification | Verify 4 category sections with expandable issues |
| Progress stages display | RES-01 | Requires real LLM | Trigger analysis, verify progress indicators update |
| Panel persists across tabs | RES-01 | Requires real browser | Switch tabs during analysis, verify panel maintains state |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
