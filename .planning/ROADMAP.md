# Roadmap: Clause Guard

## Overview

Clause Guard delivers a cross-browser extension that analyzes Terms of Service pages using a fully local in-browser LLM. The roadmap progresses from extension scaffold through text extraction, LLM-powered analysis, two UI surfaces (side panel and inline highlighting), and finally cross-browser compatibility with fallback inference engines. Each phase delivers a verifiable capability that builds on the previous one.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Extension Foundation** - WXT scaffold with message bus, toolbar trigger, and Chrome target
- [x] **Phase 2: Text Extraction Pipeline** - Auto-detection of ToS pages and robust text extraction from varied HTML (completed 2026-03-08)
- [x] **Phase 3: LLM Engine and Analysis** - In-browser LLM inference with structured issue detection across all categories (completed 2026-03-08)
- [x] **Phase 4: Side Panel UI** - React summary panel with letter grade and categorized issue display (completed 2026-03-08)
- [ ] **Phase 5: Inline Highlighting** - Color-coded clause highlighting on the ToS page with panel navigation
- [x] **Phase 6: Cross-Browser, Fallbacks, and Polish** - Firefox support, WASM/cloud fallbacks, and result caching (completed 2026-03-08)

## Phase Details

### Phase 1: Extension Foundation
**Goal**: User can install the extension on Chrome and trigger analysis from the toolbar
**Depends on**: Nothing (first phase)
**Requirements**: DET-02, PLT-01
**Success Criteria** (what must be TRUE):
  1. Extension installs on Chrome without errors and shows a toolbar icon
  2. User can click the toolbar button and the extension responds (opens side panel or popup)
  3. Service worker starts, manages offscreen document lifecycle, and routes messages between components
  4. Extension uses only the activeTab permission (no broad host permissions)
**Plans**: 2 plans

Plans:
- [ ] 01-01-PLAN.md — WXT scaffold with entrypoints, message bus, offscreen lifecycle, and tests
- [ ] 01-02-PLAN.md — Build validation and Chrome browser verification

### Phase 2: Text Extraction Pipeline
**Goal**: Extension can detect ToS/Privacy Policy pages and extract clean, structured text ready for analysis
**Depends on**: Phase 1
**Requirements**: DET-01, DET-03, DET-04
**Success Criteria** (what must be TRUE):
  1. Extension auto-detects ToS and Privacy Policy pages (via URL patterns, page title, content heuristics) and offers to analyze
  2. Extension extracts readable text from varied HTML structures using Readability, producing clean sections
  3. Extension handles multi-page or tabbed ToS documents by extracting text across sections
  4. Extracted text is passed to the service worker via the message bus and is ready for LLM consumption
**Plans**: 2 plans

Plans:
- [ ] 02-01-PLAN.md — Types, detection heuristics, Readability extraction, and message protocol
- [ ] 02-02-PLAN.md — Multi-page handling, content script wiring, and background handlers

### Phase 3: LLM Engine and Analysis
**Goal**: Extension analyzes ToS text using a local LLM and produces structured, categorized issue results
**Depends on**: Phase 2
**Requirements**: LLM-01, LLM-02, ISS-01, ISS-02, ISS-03, ISS-04
**Success Criteria** (what must be TRUE):
  1. WebLLM loads Phi-3.5-mini in the offscreen document and runs inference on extracted ToS text
  2. Long documents are chunked into sections and analyzed individually, with results aggregated into a unified report
  3. Analysis output identifies data collection risks, rights/IP concerns, unusual legal clauses, and vague language -- each with a source quote from the original text
  4. Output is validated against a Zod schema producing structured JSON with categories, severity, and source references
  5. Model download shows progress and is cached in IndexedDB for subsequent uses
**Plans**: 3 plans

Plans:
- [ ] 03-01-PLAN.md — Analysis types/Zod schemas, document chunker, prompt template, and result aggregator
- [ ] 03-02-PLAN.md — WebLLM engine wrapper, messaging protocol extension, and offscreen handlers
- [ ] 03-03-PLAN.md — Background analysis orchestration and end-to-end pipeline wiring

### Phase 4: Side Panel UI
**Goal**: User can view a clear summary of analysis results with a letter grade and categorized issues
**Depends on**: Phase 3
**Requirements**: RES-01, RES-02
**Success Criteria** (what must be TRUE):
  1. Side panel displays an A-F letter grade risk score derived from the analysis results
  2. Issues are grouped by category (data collection, rights/IP, unusual clauses, vague language) with clear labels
  3. Panel shows analysis progress stages while the LLM is running (extracting text, loading model, analyzing, complete)
  4. Panel persists across tab navigation within the same analysis session
**Plans**: 2 plans

Plans:
- [ ] 04-01-PLAN.md — React setup, grading utility with TDD, and side panel mount point
- [ ] 04-02-PLAN.md — React component tree, message wiring, and visual verification

### Phase 5: Inline Highlighting
**Goal**: User can see problematic clauses highlighted directly on the ToS page and navigate between panel and page
**Depends on**: Phase 4
**Requirements**: RES-03, RES-04
**Success Criteria** (what must be TRUE):
  1. Problematic clauses are highlighted inline on the ToS page with color-coding by severity or category
  2. Hovering over a highlighted clause shows an annotation tooltip explaining the concern
  3. Clicking an issue in the side panel scrolls the page to the corresponding highlighted clause
  4. Injected highlights and tooltips do not break the host page layout (Shadow DOM isolation)
**Plans**: 2 plans

Plans:
- [ ] 05-01-PLAN.md — TreeWalker text matching, mark element wrapping, Shadow DOM tooltip, and highlight CSS
- [ ] 05-02-PLAN.md — Message protocol extension, background relay, and panel-to-page navigation wiring

### Phase 6: Cross-Browser, Fallbacks, and Polish
**Goal**: Extension works on Firefox, provides fallback inference for non-WebGPU browsers, and caches results
**Depends on**: Phase 5
**Requirements**: PLT-02, LLM-03, LLM-04, PLT-03
**Success Criteria** (what must be TRUE):
  1. Extension installs and runs on Firefox with LLM inference via background Web Worker (instead of offscreen document)
  2. Browsers without WebGPU fall back to Wllama WASM inference with a user-facing message about slower performance
  3. User can opt in to a cloud API fallback and provide an API key for enhanced analysis
  4. Previously analyzed ToS pages load cached results instantly without re-running inference
  5. Extension detects hardware capabilities at first use and guides the user to the best available inference path
**Plans**: 4 plans

Plans:
- [ ] 06-01-PLAN.md — LLM backend interface, capability detector, cache utility, and dependency install
- [ ] 06-02-PLAN.md — WebLLM, Wllama, and Cloud API backend implementations
- [ ] 06-03-PLAN.md — WXT cross-browser config, Firefox compatibility, background refactor with caching
- [ ] 06-04-PLAN.md — Options page with API key entry, backend selector, and side panel backend indicator

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Extension Foundation | 2/2 | Complete | 2026-03-08 |
| 2. Text Extraction Pipeline | 2/2 | Complete   | 2026-03-08 |
| 3. LLM Engine and Analysis | 3/3 | Complete   | 2026-03-08 |
| 4. Side Panel UI | 2/2 | Complete   | 2026-03-08 |
| 5. Inline Highlighting | 1/2 | In Progress|  |
| 6. Cross-Browser, Fallbacks, and Polish | 4/4 | Complete   | 2026-03-08 |
