---
phase: 3
slug: llm-engine-and-analysis
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-08
---

# Phase 3 — Validation Strategy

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
| TBD | 01 | 1 | LLM-01 | unit | `npm test` | ⬜ pending |
| TBD | 01 | 1 | LLM-02 | unit | `npm test` | ⬜ pending |
| TBD | 02 | 2 | ISS-01, ISS-02, ISS-03, ISS-04 | unit | `npm test` | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `@anthropic-ai/sdk` or `@mlc-ai/web-llm` — install WebLLM dependency
- [ ] `zod` — install for schema validation
- [ ] Test mocks for WebLLM engine (cannot run real inference in tests)

*Existing vitest infrastructure from Phase 1 covers framework needs.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| WebLLM loads Phi-3.5-mini in offscreen | LLM-01 | Requires WebGPU hardware | Load extension, trigger analysis, verify model loads in offscreen devtools |
| Model download shows progress | LLM-01 | Requires real download | First-time load, verify progress UI updates |
| Real ToS analysis produces meaningful results | ISS-01-04 | LLM output quality | Analyze 3 real ToS pages, verify issues are relevant and categorized |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
