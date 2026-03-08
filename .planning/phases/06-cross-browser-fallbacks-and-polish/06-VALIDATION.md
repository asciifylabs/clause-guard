---
phase: 6
slug: cross-browser-fallbacks-and-polish
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-08
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest 3.x with WxtVitest plugin |
| **Config file** | `vitest.config.ts` |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run --reporter=verbose` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose`
- **After every plan wave:** Run `npx vitest run --reporter=verbose`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 06-01-01 | 01 | 1 | PLT-02 | smoke | `npx wxt build --browser firefox` | ❌ W0 | ⬜ pending |
| 06-01-02 | 01 | 1 | PLT-02 | unit | `npx vitest run tests/backend-factory.test.ts -t "firefox"` | ❌ W0 | ⬜ pending |
| 06-02-01 | 02 | 1 | LLM-04 | unit | `npx vitest run tests/llm-backend-wllama.test.ts` | ❌ W0 | ⬜ pending |
| 06-02-02 | 02 | 1 | LLM-04 | unit | `npx vitest run tests/capability-detector.test.ts` | ❌ W0 | ⬜ pending |
| 06-03-01 | 03 | 1 | LLM-03 | unit | `npx vitest run tests/llm-backend-cloud.test.ts` | ❌ W0 | ⬜ pending |
| 06-04-01 | 04 | 2 | PLT-03 | unit | `npx vitest run tests/cache.test.ts` | ❌ W0 | ⬜ pending |
| 06-04-02 | 04 | 2 | PLT-03 | unit | `npx vitest run tests/cache.test.ts -t "invalidation"` | ❌ W0 | ⬜ pending |
| 06-04-03 | 04 | 2 | PLT-03 | unit | `npx vitest run tests/cache.test.ts -t "TTL"` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `tests/llm-backend-cloud.test.ts` — stubs for LLM-03 cloud API backend
- [ ] `tests/llm-backend-wllama.test.ts` — stubs for LLM-04 (mock Wllama constructor/API)
- [ ] `tests/capability-detector.test.ts` — stubs for LLM-04, PLT-02 hardware detection
- [ ] `tests/cache.test.ts` — stubs for PLT-03 caching
- [ ] `tests/backend-factory.test.ts` — stubs for PLT-02 Firefox conditional
- [ ] Install `@wllama/wllama` and `idb-keyval` dependencies

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Extension installs on Firefox | PLT-02 | Requires actual Firefox browser | Load built extension in Firefox about:debugging |
| Side panel opens on Firefox | PLT-02 | Firefox sidebar API requires browser | Click extension icon, verify sidebar opens |
| Hardware detection guides user | LLM-04 | Requires browsers with/without WebGPU | Test in Chrome (WebGPU) and Firefox Linux (no WebGPU) |
| WASM performance message shown | LLM-04 | UI behavior in non-WebGPU browser | Load extension in non-WebGPU browser, verify message |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
