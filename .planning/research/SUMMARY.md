# Project Research Summary

**Project:** Clause Guard
**Domain:** Browser extension with in-browser LLM for Terms of Service / Privacy Policy analysis
**Researched:** 2026-03-08
**Confidence:** HIGH

## Executive Summary

Clause Guard is a browser extension that analyzes Terms of Service and Privacy Policy pages using a fully local, in-browser LLM. The competitive landscape has cloud-based AI analyzers (Termzy, Clarity, T&C Reader) and a community-curated database (ToS;DR), but no product currently delivers high-quality AI analysis entirely locally. This is the gap. The recommended approach uses WXT as the extension framework, WebLLM with Phi-3.5-mini as the primary inference engine running in a Chrome offscreen document (or Firefox background worker), and React 19 with Tailwind v3 for the side panel UI. The architecture is a five-component message-passing system dictated by browser extension constraints -- content script, service worker, offscreen document, side panel, and popup.

The hardest technical challenge is running a useful LLM inside a browser extension. WebGPU is not available in service workers, so inference must run in an offscreen document. Service workers terminate after 30 seconds of inactivity, so the architecture must account for keep-alive patterns from day one. Real ToS documents are 5,000-15,000 words, which overflows the practical context window of small models -- section-by-section chunking with result aggregation is mandatory, not optional. Approximately 35% of browser users lack WebGPU support, so a WASM fallback (Wllama) and optional cloud API path are necessary for real-world viability.

The killer differentiator is inline clause highlighting directly on the ToS page. No competitor does this well. Combined with a side panel summary showing a letter grade and categorized issues, this creates a significantly better UX than the popup-only approach every competitor uses. The MVP should prioritize the core analysis pipeline and inline highlighting, deferring auto-detection, cloud fallback, and customizable categories to v2.

## Key Findings

### Recommended Stack

The stack centers on WXT (cross-browser extension framework with Vite, auto-manifest generation, React support) and WebLLM (WebGPU-accelerated in-browser LLM inference). These are the only mature options in their respective categories for this use case.

**Core technologies:**
- **WXT v0.20.x:** Extension framework -- best cross-browser support (Chrome MV3 + Firefox from single codebase), file-based entrypoints, ~43% smaller output than Plasmo
- **WebLLM v0.2.x:** In-browser LLM engine -- WebGPU-accelerated, has Chrome extension examples, OpenAI-compatible API, model caching via IndexedDB
- **Phi-3.5-mini-instruct (q4f32_1):** Primary model -- 3.8B params, ~2.5GB download, 128K context window, strong instruction following for structured extraction
- **React 19 + Tailwind v3:** UI -- first-class WXT support; Tailwind v4 has broken Shadow DOM support, must use v3
- **@mozilla/readability:** Text extraction -- same algorithm as Firefox Reader View, battle-tested
- **Zod v4.x:** Schema validation -- validates unpredictable LLM output into structured analysis results
- **Wllama:** WASM fallback -- llama.cpp compiled to WASM for browsers without WebGPU (Firefox on Linux)

**Critical version constraints:** Tailwind must be pinned to v3 (v4 Shadow DOM broken). WebLLM should track latest (rapid improvements). SmolLM2-360M serves as a lightweight fallback model (~720MB) for low-end hardware.

### Expected Features

**Must have (table stakes):**
- One-click analysis trigger (toolbar button initiates analysis)
- Plain-language summary of legal jargon
- A-F letter grade with explainable scoring breakdown
- Categorized issue breakdown (data collection, rights/IP, legal terms, financial, vague language)
- Privacy-first architecture (no data exfiltration by default)
- Cross-browser support (Chrome + Firefox)

**Should have (differentiators for v1):**
- Inline clause highlighting on the ToS page itself (no competitor does this well)
- Side panel summary view (persistent, survives tab navigation)
- Confidence/severity indicators per clause (red/orange/yellow)
- Annotation tooltips on highlighted clauses

**Defer to v2+:**
- Auto-detection of ToS pages (manual trigger is sufficient for launch)
- Cloud API fallback (plan the interface now, implement later)
- Customizable concern categories
- Analysis caching per domain
- PDF/iframe ToS extraction

**Anti-features (do not build):**
- ToS change monitoring / diff tracking
- Legal advice or recommendations (liability risk)
- Crowd-sourced ratings (ToS;DR already owns this)
- Cross-service comparison
- Mobile browser support
- Automatic popups / intrusive notifications

### Architecture Approach

The architecture is a five-component message-passing system where the service worker acts as a thin message router, the offscreen document (Chrome) or background worker (Firefox) runs LLM inference with WebGPU access, content scripts handle DOM reading/writing, and the side panel renders results. WXT abstracts the Chrome/Firefox platform differences at build time.

**Major components:**
1. **Content Script** -- detects ToS pages, extracts text via Readability, applies inline highlights to DOM
2. **Service Worker** -- routes messages between components, manages state and offscreen document lifecycle
3. **Offscreen Document** -- loads WebLLM model, runs inference, returns structured JSON results (Chrome); on Firefox, this is a Web Worker from the background page
4. **Side Panel** -- React UI showing letter grade, categorized issues, per-clause details, "scroll to clause" actions
5. **Popup** -- minimal; quick status indicator and link to open side panel

**Key architectural pattern:** Abstract the LLM backend behind an `LLMEngine` interface from day one. This allows swapping between WebLLM, Wllama (WASM), Chrome Prompt API (Gemini Nano), and cloud API without touching the analysis pipeline.

### Critical Pitfalls

1. **Service worker kills LLM mid-inference** -- MV3 workers terminate after 30s idle / 5min continuous. Run inference in offscreen document, use keep-alive pings every 25s, design for resumability. Must be addressed in Phase 1.
2. **Context window overflow on real documents** -- Real ToS pages are 7K-20K tokens; small models have 2K-4K effective context. Implement section-by-section semantic chunking with result aggregation from the start. Must be addressed in Phase 2.
3. **WebGPU excludes ~35% of users** -- Detect GPU capabilities at first use, provide clear messaging, plan WASM and cloud fallback paths. Must be addressed in Phase 1 (detection) and Phase 4 (fallbacks).
4. **LLM hallucinations in legal analysis** -- Small models hallucinate more. Use extractive analysis (quote source text), add verification pass, include prominent disclaimer. Must be addressed in Phase 2.
5. **1-2GB model download as first experience** -- Show size, progress, ETA before download. Cache in IndexedDB. Offer smallest viable model first. Must be addressed in Phase 2.
6. **Content script CSS destroys page layout** -- Use Shadow DOM for injected UI, namespaced classes for highlights, test on 20+ diverse ToS pages. Must be addressed in Phase 3.
7. **Wildly inconsistent ToS page structure** -- Use Readability.js, implement multiple extraction strategies, add manual text selection fallback. Must be addressed in Phase 1.

## Implications for Roadmap

Based on research, suggested phase structure:

### Phase 1: Extension Foundation and Text Pipeline
**Rationale:** The message bus, service worker architecture, and text extraction are dependencies for everything else. Getting the architecture wrong here (especially the service worker lifecycle) has HIGH recovery cost. Text extraction must work before LLM integration can be tested with real data.
**Delivers:** Working extension skeleton with typed message passing, content script that detects ToS pages and extracts clean structured text, service worker that routes messages and manages offscreen document lifecycle.
**Addresses:** Cross-browser support (table stakes), privacy-first architecture (table stakes), one-click trigger (table stakes).
**Avoids:** Service worker lifecycle pitfall (design for it from day one), inconsistent ToS page structure (robust extraction pipeline), permission over-requesting (use activeTab from start).

### Phase 2: LLM Engine and Analysis Pipeline
**Rationale:** This is the highest-risk component and the core value proposition. It depends on Phase 1's message passing and text extraction being solid. Chunking strategy, prompt engineering, and output validation are tightly coupled and must be designed together.
**Delivers:** WebLLM integration in offscreen document, model download with progress UI, structured analysis prompts, section-by-section chunking with aggregation, Zod-validated output, letter grade scoring.
**Addresses:** Plain-language summary (table stakes), letter grade scoring (table stakes), categorized issue breakdown (table stakes).
**Avoids:** Context window overflow (semantic chunking), LLM hallucinations (extractive analysis + verification pass), model download UX (progress UI + consent).

### Phase 3: Side Panel UI and Results Display
**Rationale:** Needs real analysis data from Phase 2 to design against. The side panel is the primary user-facing surface and must present structured results clearly.
**Delivers:** React side panel with grade display, categorized issue list, per-clause severity indicators, model status indicator, analysis progress stages.
**Addresses:** Side panel summary view (differentiator), confidence/severity indicators (differentiator).
**Avoids:** Raw LLM output display (parse into structured UI), no progress indication (multi-stage progress), overwhelming users (prioritize by severity, top findings first).

### Phase 4: Inline Clause Highlighting
**Rationale:** The killer differentiator, but technically complex DOM manipulation that depends on having analysis results (Phase 2) and a working UI (Phase 3). CSS isolation challenges mean this needs focused attention.
**Delivers:** Color-coded inline highlights on ToS page text, annotation tooltips on hover, "scroll to clause" from side panel, Shadow DOM-isolated injected UI.
**Addresses:** Inline clause highlighting (key differentiator), annotation tooltips (differentiator).
**Avoids:** CSS conflicts with host pages (Shadow DOM + namespaced classes), highlight positioning drift (test on 20+ diverse pages).

### Phase 5: Cross-Browser Polish and Fallbacks
**Rationale:** Firefox compatibility (background worker instead of offscreen document), WASM fallback for non-WebGPU browsers, and optional cloud API integration. These broaden the user base but are not needed for initial Chrome launch.
**Delivers:** Firefox-compatible LLM inference via Web Worker, Wllama WASM fallback, optional cloud API with user-provided key, hardware capability detection and graceful degradation messaging.
**Addresses:** Cross-browser support (table stakes, finalized), optional cloud fallback (differentiator).
**Avoids:** WebGPU compatibility gaps (WASM fallback), excluding 35% of users.

### Phase 6: Optimization and v2 Features
**Rationale:** Quality-of-life improvements that make the product stickier but are not needed for launch.
**Delivers:** Auto-detection of ToS pages with subtle badge notification, analysis caching per domain (IndexedDB with TTL), customizable concern categories, Chrome Prompt API (Gemini Nano) as zero-download option.
**Addresses:** Auto-detection (deferred table stakes), analysis caching (deferred differentiator), customizable categories (deferred differentiator).

### Phase Ordering Rationale

- **Foundation before LLM:** The message bus and text extraction are dependencies for the LLM pipeline. Testing LLM integration requires real extracted text from real ToS pages. Getting the service worker architecture wrong has the highest recovery cost of any pitfall.
- **LLM before UI:** The side panel needs real analysis data to design against. Building UI with mock data leads to rework when real LLM output has different structure, timing, and failure modes.
- **Side panel before highlighting:** Inline highlighting is the most complex content script work and benefits from having the full analysis pipeline proven first. The side panel also provides the "scroll to clause" coordination point.
- **Chrome first, Firefox second:** Chrome has better WebGPU support and the offscreen document API. Get the product working on Chrome, then adapt for Firefox's different extension model. WXT makes this adaptation manageable.
- **Fallbacks last:** Cloud API and WASM fallbacks are important for reach but not for proving the core product. The LLMEngine interface (designed in Phase 2) makes adding backends straightforward.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 2 (LLM Engine):** Prompt engineering for structured ToS analysis is not well-documented. Chunking strategy needs experimentation. Model selection may need revisiting based on real-world performance. The Terminators paper (arXiv 2505.11672) is the best reference but uses cloud models.
- **Phase 4 (Inline Highlighting):** CSS Custom Highlight API has limited Firefox support. DOM traversal to match LLM-identified clauses back to page elements is a novel problem with sparse documentation.

Phases with standard patterns (skip research-phase):
- **Phase 1 (Foundation):** WXT setup, message passing, and Readability text extraction are well-documented with official examples.
- **Phase 3 (Side Panel):** Standard React UI development. Chrome Side Panel API is well-documented.
- **Phase 5 (Cross-Browser):** WXT abstracts most differences. WebLLM and Wllama both have documentation for their respective patterns.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All technologies verified with official docs and version-pinned. WXT, WebLLM, React, Readability are mature. Tailwind v3 constraint verified against real bug reports. |
| Features | HIGH | Competitive landscape mapped with 10+ existing products. Table stakes vs differentiators clearly delineated. Anti-features well-reasoned. |
| Architecture | HIGH | Five-component pattern validated by WebLLM's own Chrome extension examples and ZeroTrust project. Offscreen document pattern is Chrome-documented. |
| Pitfalls | HIGH | Multiple verified sources including academic research (Terminators paper), official Chrome docs, and practitioner experience. Service worker lifecycle and context window issues are well-known failure modes. |

**Overall confidence:** HIGH

### Gaps to Address

- **Prompt engineering for ToS analysis:** No established best practices for structured clause extraction with small models. Will need iterative experimentation in Phase 2. Consider the Terminators paper's approach as a starting point but adapt for smaller models.
- **Phi-3.5-mini real-world performance:** Model selection is MEDIUM confidence. May need to switch to a different model (Qwen2.5-3B, Llama-3.2-3B) based on actual output quality on real ToS documents. The LLMEngine interface mitigates this risk.
- **CSS Custom Highlight API browser support:** Firefox support is limited. May need span-wrapping fallback. Test early in Phase 4.
- **Offscreen document memory management:** Unclear how long Chrome allows an offscreen document with a loaded model to persist. May need teardown/reload strategy. Test during Phase 2.
- **WebLLM model caching durability:** Unclear whether IndexedDB model cache survives extension updates. Must verify early.

## Sources

### Primary (HIGH confidence)
- [WXT Framework](https://wxt.dev/) -- extension framework, build system, cross-browser support
- [WebLLM Documentation](https://webllm.mlc.ai/docs/) -- in-browser LLM inference, Chrome extension patterns
- [Chrome Offscreen Documents API](https://developer.chrome.com/docs/extensions/reference/api/offscreen) -- LLM hosting pattern
- [Chrome Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) -- primary UI surface
- [Chrome MV3 Service Workers](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers) -- lifecycle constraints
- [Mozilla Readability](https://github.com/mozilla/readability) -- text extraction
- [Terminators: ToS Parsing and Auditing Agents (arXiv 2505.11672)](https://arxiv.org/html/2505.11672v1) -- academic research on LLM-based ToS analysis
- [Zod](https://zod.dev/) -- schema validation

### Secondary (MEDIUM confidence)
- [WebLLM GitHub Extension Examples](https://github.com/mlc-ai/web-llm/tree/main/examples/chrome-extension-webgpu-service-worker) -- validates offscreen document pattern
- [ZeroTrust Extension Architecture](https://dev.to/sattyamjjain/i-built-a-chrome-extension-that-scans-websites-for-threats-using-ai-entirely-on-device-23kp) -- validates architecture with deployed project
- [2025 Extension Framework Comparison](https://redreamality.com/blog/the-2025-state-of-browser-extension-frameworks-a-comparative-analysis-of-plasmo-wxt-and-crxjs/) -- WXT vs alternatives
- [Wllama GitHub](https://github.com/ngxson/wllama) -- WASM fallback option
- [WebGPU bugs holding back browser AI](https://medium.com/@marcelo.emmerich/webgpu-bugs-are-holding-back-the-browser-ai-revolution-27d5f8c1dfca) -- compatibility concerns

### Tertiary (LOW confidence)
- [Chrome Prompt API (Gemini Nano)](https://developer.chrome.com/docs/ai/prompt-api) -- evolving API, limitations may change
- Model size/performance comparisons -- based on community benchmarks, actual performance on ToS content needs validation

---
*Research completed: 2026-03-08*
*Ready for roadmap: yes*
