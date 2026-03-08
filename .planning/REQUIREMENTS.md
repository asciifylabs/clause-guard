# Requirements: Clause Guard

**Defined:** 2026-03-08
**Core Value:** Users can instantly see what's risky or unusual in any Terms of Service — without their data ever leaving the browser by default.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Detection

- [x] **DET-01**: Extension auto-detects ToS/Privacy Policy pages and offers to analyze
- [x] **DET-02**: User can manually trigger analysis via toolbar button on any page
- [x] **DET-03**: Extension extracts readable text from varied HTML structures
- [x] **DET-04**: Extension handles multi-page/tabbed ToS documents

### LLM Engine

- [x] **LLM-01**: Extension runs in-browser LLM inference via WebLLM + Phi-3.5-mini
- [x] **LLM-02**: Extension chunks long documents into processable sections for analysis
- [x] **LLM-03**: Extension provides optional cloud API fallback for users without WebGPU
- [x] **LLM-04**: Extension provides WASM fallback (Wllama) for browsers without WebGPU

### Issue Detection

- [x] **ISS-01**: Extension flags data collection risks (broad harvesting, third-party sharing, data selling)
- [x] **ISS-02**: Extension flags rights users give up (content licensing, IP transfers, liability waivers)
- [x] **ISS-03**: Extension flags unusual clauses (arbitration, class action waivers, auto-renewal traps)
- [x] **ISS-04**: Extension flags vague/ambiguous language interpretable against users

### Results Display

- [x] **RES-01**: Extension shows side panel summary with categorized issues
- [x] **RES-02**: Extension displays A-F letter grade risk score
- [x] **RES-03**: Extension highlights problematic clauses inline on the actual page
- [x] **RES-04**: User can click panel item to navigate to highlighted clause on page

### Platform

- [x] **PLT-01**: Extension works on Chrome and Chromium-based browsers
- [x] **PLT-02**: Extension works on Firefox
- [x] **PLT-03**: Extension caches analysis results to avoid re-analyzing same ToS

## v2 Requirements

### Customization

- **CUST-01**: User can customize which issue categories to flag
- **CUST-02**: Extension shows severity levels per individual clause

### LLM Enhancements

- **LLME-01**: Extension shows model download progress indicator
- **LLME-02**: Extension supports Chrome Prompt API (Gemini Nano) as lightweight option

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mobile browser support | Desktop-first; mobile extension APIs are limited |
| ToS change monitoring | High complexity, not core to analysis value |
| Legal advice or recommendations | Liability risk; informational highlighting only |
| Crowd-sourced ratings | Requires backend infrastructure, different product |
| PDF ToS extraction | Edge case; HTML ToS pages cover vast majority |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| DET-01 | Phase 2 | Complete |
| DET-02 | Phase 1 | Complete |
| DET-03 | Phase 2 | Complete |
| DET-04 | Phase 2 | Complete |
| LLM-01 | Phase 3 | Complete |
| LLM-02 | Phase 3 | Complete |
| LLM-03 | Phase 6 | Complete |
| LLM-04 | Phase 6 | Complete |
| ISS-01 | Phase 3 | Complete |
| ISS-02 | Phase 3 | Complete |
| ISS-03 | Phase 3 | Complete |
| ISS-04 | Phase 3 | Complete |
| RES-01 | Phase 4 | Complete |
| RES-02 | Phase 4 | Complete |
| RES-03 | Phase 5 | Complete |
| RES-04 | Phase 5 | Complete |
| PLT-01 | Phase 1 | Complete |
| PLT-02 | Phase 6 | Complete |
| PLT-03 | Phase 6 | Complete |

**Coverage:**
- v1 requirements: 19 total
- Mapped to phases: 19
- Unmapped: 0

---
*Requirements defined: 2026-03-08*
*Last updated: 2026-03-08 after roadmap creation*
