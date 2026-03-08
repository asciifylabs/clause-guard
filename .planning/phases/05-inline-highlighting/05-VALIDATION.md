---
phase: 5
slug: inline-highlighting
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-08
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (from Phase 1) |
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
| TBD | 01 | 1 | RES-03 | unit | `npm test` | ⬜ pending |
| TBD | 02 | 2 | RES-03, RES-04 | unit | `npm test` | ⬜ pending |

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Highlights visible on ToS page | RES-03 | Requires real page rendering | Analyze a ToS page, verify color-coded marks appear |
| Tooltip on hover | RES-03 | Requires real DOM interaction | Hover over highlight, verify tooltip in Shadow DOM |
| Panel click scrolls to highlight | RES-04 | Requires real browser | Click issue in panel, verify page scrolls to clause |
| Host page layout unbroken | RES-03 | Visual verification | Verify ToS page layout unchanged with highlights |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
