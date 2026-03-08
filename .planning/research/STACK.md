# Technology Stack

**Project:** Clause Guard
**Researched:** 2026-03-08

## Recommended Stack

### Extension Framework

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| [WXT](https://wxt.dev/) | ^0.20.18 | Cross-browser extension framework | Best-in-class cross-browser support (Chrome MV3 + Firefox MV2 from single codebase), file-based entrypoints, auto-manifest generation, built on Vite, ~43% smaller output than Plasmo, active maintenance. The clear winner in 2025-2026 extension framework comparisons. | HIGH |
| TypeScript | ^5.7 | Language | Type safety across content scripts, background workers, and UI panels. Non-negotiable for a project with multiple execution contexts. | HIGH |
| React 19 | ^19.0 | UI framework (popup, side panel) | WXT has first-class React support via `@wxt-dev/module-react`. Side panel and popup UIs benefit from component model. React 19 is current stable. | HIGH |

### In-Browser LLM (Primary)

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| [WebLLM](https://webllm.mlc.ai/) | ^0.2.81 | In-browser LLM inference engine | WebGPU-accelerated, has explicit Chrome extension examples (including service worker pattern), supports Phi/Qwen/SmolLM models in quantized MLC format, OpenAI-compatible API, model caching via IndexedDB. The only mature option for GPU-accelerated LLM in extensions. | HIGH |
| Phi-3.5-mini-instruct (q4f32_1) | - | Primary analysis model | Best balance of capability vs size for ToS analysis. 3.8B params, ~2.5GB download (q4 quantized), strong instruction following for structured extraction. Handles multi-step reasoning needed for clause analysis. | MEDIUM |
| SmolLM2-360M-Instruct (q0f32) | - | Lightweight fallback model | ~720MB download, runs on low-end hardware. Good enough for basic clause flagging when user's GPU can't handle Phi-3.5. Offer as "lite mode." | MEDIUM |

### In-Browser LLM (Fallback Strategy)

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| [Wllama](https://github.com/ngxson/wllama) | ^2.x | WASM fallback when WebGPU unavailable | llama.cpp compiled to WASM. Works on Firefox/Linux where WebGPU is not yet enabled by default. Runs GGUF models. Slower than WebGPU but functional everywhere. Critical for Firefox cross-browser promise. | MEDIUM |
| Chrome Prompt API (Gemini Nano) | - | Chrome-only zero-download option | Ships with Chrome 137+, no model download needed (~1.5-2.4GB already bundled). BUT: only 6K token context, 1024 token per-prompt limit, weak instruction following, Chrome-only, still behind flags for most users. Use as optional "instant mode" for Chrome users, NOT as primary engine. | LOW |

### UI & Styling

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Tailwind CSS | ^3.4 | Styling for popup and side panel | Use v3, NOT v4. Tailwind v4 has broken Shadow DOM support (@property declarations don't work in shadow roots, --spacing variable missing). v3 works reliably in extension contexts. | HIGH |
| CSS Modules | - | Content script inline highlighting | For content script injections, use vanilla CSS or CSS Modules. Avoid Tailwind in content scripts -- rem units compute against host page's root font-size, and Shadow DOM isolation is unreliable. | HIGH |
| CSS Custom Highlight API | - | Non-destructive text highlighting | Browser-native API for highlighting text ranges without DOM mutation. Preferred over wrapping text in spans (which can break page layouts). Falls back to span-wrapping on Firefox where support is limited. | MEDIUM |

### Text Extraction

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| [@mozilla/readability](https://github.com/mozilla/readability) | latest | Clean text extraction from ToS pages | Same algorithm as Firefox Reader View. Strips navigation, ads, footers -- extracts the actual ToS content. Battle-tested on millions of pages. | HIGH |
| DOMPurify | ^3.x | HTML sanitization | Sanitize extracted content before processing. Defense-in-depth for content script security. | HIGH |

### Data Validation & State

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| [Zod](https://zod.dev/) | ^4.3 | Schema validation for LLM output | LLM output is unpredictable. Zod schemas validate structured analysis results (clause categories, risk scores, annotations). TypeScript-first with static inference. | HIGH |
| @wxt-dev/storage | latest | Extension storage abstraction | WXT's built-in storage module. Cross-browser abstraction over chrome.storage / browser.storage. Handles model preferences, analysis history, user settings. | HIGH |

### Build & Dev

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Vite | ^6.x | Build tool | Bundled with WXT. Fast HMR during development, optimized production builds. | HIGH |
| Vitest | ^3.x | Testing | Native Vite integration, same config. Fast unit tests for analysis logic, schema validation, text extraction. | HIGH |
| ESLint | ^9.x | Linting | Flat config format. Catch issues across multiple extension contexts. | HIGH |
| Prettier | ^3.x | Formatting | Consistent code style. | HIGH |

### Optional: Cloud API Fallback

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| OpenAI-compatible API client | - | Cloud LLM for enhanced analysis | Opt-in only. User provides their own API key. WebLLM already uses OpenAI-compatible API shape, so the analysis pipeline works identically with local or remote model. No specific SDK needed -- use fetch with the same request format. | MEDIUM |

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Extension Framework | WXT | Plasmo | Maintenance trajectory is concerning. Heavier output (~800KB vs ~400KB). React-only. WXT is framework-agnostic and more actively maintained. |
| Extension Framework | WXT | CRXJS | Great HMR but narrower scope. Less cross-browser support. WXT is more comprehensive. |
| Extension Framework | WXT | Raw Manifest V3 | Too much boilerplate. Cross-browser compat requires manual polyfilling. No HMR. |
| LLM Engine | WebLLM | Transformers.js | Transformers.js focuses on smaller models (embeddings, classification). WebLLM is purpose-built for generative LLM inference with WebGPU. |
| LLM Engine | WebLLM | Chrome Prompt API only | Chrome-only, 6K token context is too small for long ToS pages, weak instruction following, still behind flags. Cannot be the primary engine. |
| Primary Model | Phi-3.5-mini | Llama 3.1 8B | 8B model requires ~5GB+ VRAM, too heavy for most users' browsers. Phi-3.5 at 3.8B hits the sweet spot. |
| Primary Model | Phi-3.5-mini | Qwen2.5-0.5B | Too small for reliable multi-clause analysis. Good at simple tasks but ToS analysis needs reasoning capability. |
| Styling | Tailwind v3 | Tailwind v4 | Broken Shadow DOM support. @property declarations fail in shadow roots, --spacing variable missing. Known issues with no fix timeline. |
| Styling (content) | CSS Modules | Tailwind in content scripts | rem units compute against host page root font-size. Shadow DOM isolation unreliable with Tailwind. Vanilla CSS/CSS Modules are predictable. |
| Text Extraction | @mozilla/readability | Custom DOM parsing | Why reinvent Firefox Reader View? Readability handles edge cases across millions of page structures. |
| WASM Fallback | Wllama | None | Without WASM fallback, Firefox on Linux users get no LLM at all. Wllama is the only mature WASM-based llama.cpp port for browsers. |

## WebGPU Browser Support Matrix

This is critical context for the LLM strategy.

| Browser | Platform | WebGPU Status | Implication |
|---------|----------|---------------|-------------|
| Chrome 113+ | All desktop | Enabled by default | WebLLM works natively |
| Edge 113+ | All desktop | Enabled by default | WebLLM works natively |
| Firefox 141+ | Windows | Enabled by default | WebLLM works |
| Firefox 145+ | macOS (AS) | Enabled by default | WebLLM works |
| Firefox | Linux | NOT enabled (Nightly only) | Needs Wllama WASM fallback |
| Safari | macOS | In progress | Out of scope per PROJECT.md |

## LLM Model Selection Rationale

ToS documents range from 2,000 to 20,000+ words. The model needs:

1. **Sufficient context window** -- Phi-3.5-mini has 128K context (more than enough)
2. **Instruction following** -- Must output structured JSON with clause categories, risk levels, explanations
3. **Reasoning** -- Must identify subtle problematic patterns (vague language, buried arbitration clauses)
4. **Reasonable size** -- Must download and run on consumer hardware

**Phi-3.5-mini (q4f32_1)** meets all criteria. ~2.5GB download, ~3-4GB VRAM in use, 128K context, strong instruction following at its size class.

**SmolLM2-360M** is the "lite" fallback -- fast, small, adequate for basic flagging but will miss nuanced issues.

**Gemini Nano** is the "instant" option for Chrome users who don't want to download a model, but its 6K token context means long ToS pages must be chunked aggressively, and weak instruction following means structured output is unreliable.

## Architecture Implications

```
Content Script (per tab)
  - Text extraction (Readability)
  - Inline highlighting (CSS Custom Highlight API / span injection)
  - Message passing to background

Background Service Worker
  - WebLLM engine (persistent via service worker)
  - Model management (download, cache, switch)
  - Analysis pipeline (chunk text -> analyze -> aggregate)

Side Panel / Popup
  - React UI with Tailwind v3
  - Summary display, risk score, settings
  - Communicates with background via messaging
```

## Installation

```bash
# Initialize WXT project
npx wxt@latest init clause-guard --template react

# Core dependencies
npm install @mlc-ai/web-llm @mozilla/readability dompurify zod

# Dev dependencies (most included by WXT)
npm install -D tailwindcss@3 postcss autoprefixer @types/dompurify

# WXT modules
npm install -D @wxt-dev/module-react
```

## Key Version Constraints

- **Tailwind: Pin to v3.x** -- Do NOT upgrade to v4 until Shadow DOM support is fixed
- **WebLLM: Track latest** -- Rapidly evolving, each release adds models and perf improvements
- **WXT: Track latest 0.20.x** -- Actively maintained, breaking changes are rare within minor versions
- **React: 19.x** -- Current stable, WXT module supports it

## Sources

- [WXT Framework](https://wxt.dev/) - Official documentation
- [WXT GitHub](https://github.com/wxt-dev/wxt) - v0.20.18 current
- [WebLLM Documentation](https://webllm.mlc.ai/docs/) - v0.2.81 current
- [WebLLM GitHub](https://github.com/mlc-ai/web-llm) - Chrome extension examples
- [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api) - Gemini Nano in Chrome
- [Gemini Nano in Chrome 137 Analysis](https://www.swyx.io/gemini-nano) - Limitations and status
- [WebGPU Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status) - Browser support matrix
- [WebGPU Critical Mass](https://www.webgpu.com/news/webgpu-hits-critical-mass-all-major-browsers/) - All major browsers shipping
- [Wllama GitHub](https://github.com/ngxson/wllama) - WASM fallback for llama.cpp
- [Mozilla Readability](https://github.com/mozilla/readability) - Text extraction
- [Tailwind v4 Shadow DOM Issues](https://github.com/tailwindlabs/tailwindcss/discussions/15556) - Why v3 not v4
- [CSS Custom Highlight API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/CSS_Custom_Highlight_API) - Native text highlighting
- [2025 Extension Framework Comparison](https://redreamality.com/blog/the-2025-state-of-browser-extension-frameworks-a-comparative-analysis-of-plasmo-wxt-and-crxjs/) - WXT vs Plasmo vs CRXJS
- [Zod](https://zod.dev/) - v4.3 current
- [DataCamp SLM Comparison](https://www.datacamp.com/blog/top-small-language-models) - Model size/capability comparison
- [LocalAI Master WebLLM Guide](https://localaimaster.com/blog/webllm-browser-ai-guide) - Model sizes and performance data
