# Architecture Patterns

**Domain:** Browser extension with in-browser LLM analysis (ToS/Privacy Policy analyzer)
**Researched:** 2026-03-08

## Recommended Architecture

Clause Guard follows a five-component architecture dictated by browser extension constraints. The central insight: **WebGPU is not available in service workers**, so LLM inference must run in either an offscreen document (Chrome) or via the Chrome Prompt API / WebLLM web worker. This constraint shapes the entire component topology.

```
+------------------+       +--------------------+       +-------------------+
|  Content Script  | <---> |  Service Worker    | <---> |  Side Panel UI    |
|  (per tab)       |       |  (background)      |       |  (summary + grade)|
|                  |       |  Message router     |       |                   |
|  - ToS detection |       |  + state manager    |       |  - Risk score     |
|  - Text extract  |       |                    |       |  - Issue list     |
|  - DOM highlight |       +--------+-----------+       |  - Category view  |
+------------------+                |                   +-------------------+
                                    |
                           +--------v-----------+
                           |  Offscreen Document |
                           |  (LLM Engine)       |
                           |                     |
                           |  - WebLLM / WebGPU  |
                           |  - Model loading    |
                           |  - Inference        |
                           +---------------------+
```

### Why This Shape

1. **Service workers cannot access WebGPU or DOM** -- Chrome's MV3 constraint. LLM inference needs GPU access, so it must live elsewhere.
2. **Offscreen documents** provide a hidden page context with full WebGPU access, purpose-built for this exact use case (Chrome 109+).
3. **Content scripts** are the only component that can read and modify page DOM -- required for both text extraction and inline highlighting.
4. **Side panel** (Chrome `sidePanel` API / Firefox `sidebar_action`) provides persistent UI that survives tab navigation, ideal for a summary view.
5. **Service worker** acts as the central message router and state coordinator, the only component that persists across all contexts.

### Component Boundaries

| Component | Responsibility | Communicates With | Runs In |
|-----------|---------------|-------------------|---------|
| **Content Script** | Detect ToS pages, extract text, apply inline highlights | Service Worker (messages) | Page context (per tab) |
| **Service Worker** | Route messages, manage analysis state, coordinate lifecycle | All other components | Background (event-driven) |
| **Offscreen Document** | Load LLM model, run inference, return structured results | Service Worker (messages) | Hidden page context |
| **Side Panel** | Display risk score, categorized issues, overall summary | Service Worker (messages) | Extension page context |
| **Popup** (minimal) | Quick status indicator, link to open side panel | Service Worker | Extension popup |

### Firefox Compatibility Note

Firefox uses `sidebar_action` (not `sidePanel`), and does not support offscreen documents. For Firefox:
- The sidebar maps to `sidebar_action` manifest key -- WXT abstracts this.
- LLM inference runs in a **web worker** spawned from the background script (Firefox background scripts are full pages, not service workers, so they can spawn workers with WebGPU access).
- This is the strongest argument for using WXT: it handles these platform differences in the build step.

**Confidence: HIGH** -- This architecture is validated by existing projects like ZeroTrust (on-device security scanner) and WebLLM's own chrome-extension examples, which use the identical offscreen document pattern.

## Data Flow

### Primary Analysis Flow

```
1. User navigates to a ToS page
   |
2. Content Script detects ToS page (URL heuristics + DOM signals)
   |  Sends: { type: "TOS_DETECTED", url, title }
   v
3. Service Worker receives detection event
   |  Sends: { type: "EXTRACT_TEXT" } back to content script
   v
4. Content Script extracts and cleans page text
   |  Sends: { type: "TEXT_EXTRACTED", text, sections[] }
   v
5. Service Worker forwards to LLM engine
   |  Sends: { type: "ANALYZE", text, sections[] }
   v
6. Offscreen Document runs LLM inference
   |  - Chunks text if needed (context window limits)
   |  - Runs structured analysis prompt
   |  - Returns clause-level annotations
   |  Sends: { type: "ANALYSIS_RESULT", issues[], score, summary }
   v
7. Service Worker stores result, notifies UI components
   |  Sends to Side Panel: full analysis result
   |  Sends to Content Script: clause locations + severity for highlighting
   v
8. Content Script applies inline highlights to DOM
   Side Panel renders summary view with grade
```

### Model Lifecycle Flow

```
1. Extension installed / first analysis triggered
   |
2. Service Worker creates offscreen document (if not exists)
   |
3. Offscreen Document downloads model (one-time, ~1-4 GB)
   |  Progress events -> Service Worker -> Side Panel (progress bar)
   |
4. Model cached in browser (IndexedDB / Cache API)
   |
5. Subsequent analyses reuse cached model (fast warm start)
```

### Message Protocol

All inter-component communication uses `chrome.runtime.sendMessage` / `chrome.runtime.onMessage` with a typed action field:

```typescript
type Message =
  | { action: "TOS_DETECTED"; url: string; title: string; tabId: number }
  | { action: "EXTRACT_TEXT"; tabId: number }
  | { action: "TEXT_EXTRACTED"; text: string; sections: Section[] }
  | { action: "ANALYZE"; text: string; sections: Section[] }
  | { action: "ANALYSIS_RESULT"; issues: Issue[]; score: Grade; summary: string }
  | { action: "HIGHLIGHT_CLAUSES"; clauses: ClauseHighlight[] }
  | { action: "MODEL_PROGRESS"; percent: number; stage: string }
  | { action: "MODEL_READY" }
  | { action: "ERROR"; code: string; message: string }
```

**Confidence: HIGH** -- Standard extension messaging patterns, validated against Chrome docs and WebLLM examples.

## Patterns to Follow

### Pattern 1: Offscreen Document as Inference Silo

**What:** Isolate all LLM inference in the offscreen document. It loads the model, accepts analysis requests, and returns structured results. It knows nothing about the DOM, UI, or extension state.

**When:** Always for Chrome. This is the only way to get WebGPU in a MV3 extension.

**Why:** Separation of concerns, crash isolation (if inference fails, the extension still works), and the offscreen document can be torn down to free GPU memory when idle.

```typescript
// background/service-worker.ts
async function ensureOffscreenDocument() {
  const existing = await chrome.offscreen.hasDocument();
  if (!existing) {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: [chrome.offscreen.Reason.WORKERS],
      justification: "LLM inference via WebGPU",
    });
  }
}
```

### Pattern 2: Typed Message Bus

**What:** Define a union type for all messages and use a central dispatcher in the service worker. No free-form string messages.

**When:** Always. From the start.

**Why:** Browser extension message passing is stringly-typed by default and becomes unmaintainable fast. A typed message bus catches errors at compile time.

```typescript
// shared/messages.ts
export type MessageMap = {
  "tos:detected": { url: string; title: string };
  "tos:analyze": { text: string };
  "tos:result": { issues: Issue[]; grade: Grade };
  // ...
};

// Type-safe send helper
export function sendMessage<K extends keyof MessageMap>(
  action: K,
  payload: MessageMap[K]
) {
  return chrome.runtime.sendMessage({ action, ...payload });
}
```

### Pattern 3: Chunked Analysis with Aggregation

**What:** Split long ToS documents into logical sections, analyze each chunk separately, then aggregate results into a unified score and issue list.

**When:** Always. ToS pages routinely exceed 10,000+ words. Small in-browser models have 2K-8K context windows.

**Why:** Avoids truncation. Each section gets focused analysis. Aggregation step deduplicates and ranks findings.

```
Full text -> Section splitter -> [chunk1, chunk2, ...chunkN]
  -> Parallel/sequential inference on each chunk
  -> Aggregator merges issues, computes overall grade
```

### Pattern 4: Progressive Enhancement for LLM Backend

**What:** Abstract the LLM backend behind an interface so the engine can be swapped (WebLLM, Chrome Prompt API, cloud fallback) without touching the rest of the architecture.

**When:** From the start. The LLM landscape is moving fast.

**Why:** Chrome's Prompt API (Gemini Nano) is simpler but Chrome-only. WebLLM is cross-browser but heavier. Cloud API is most capable but breaks privacy promise. An interface lets users choose and lets the codebase evolve.

```typescript
// engine/llm-interface.ts
export interface LLMEngine {
  initialize(onProgress?: (p: number) => void): Promise<void>;
  analyze(text: string, prompt: string): Promise<AnalysisResult>;
  isReady(): boolean;
  destroy(): Promise<void>;
}

// engine/webllm-engine.ts   -- implements LLMEngine
// engine/prompt-api-engine.ts -- implements LLMEngine
// engine/cloud-engine.ts     -- implements LLMEngine
```

## Anti-Patterns to Avoid

### Anti-Pattern 1: Running LLM in Content Script

**What:** Loading WebLLM or any model directly in the content script context.

**Why bad:** Content scripts share the page's main thread. LLM loading/inference would freeze the page. Content scripts also have restricted CSP that blocks WASM/WebGPU in many configurations. Model would reload on every page navigation.

**Instead:** Always run inference in the offscreen document (Chrome) or background worker (Firefox). Content scripts only handle DOM read/write.

### Anti-Pattern 2: Monolithic Service Worker

**What:** Putting all logic (detection, extraction, analysis, UI updates) in the service worker.

**Why bad:** Service workers are event-driven and can be terminated at any time (Chrome kills them after ~5 minutes of inactivity). Complex state gets lost. Heavy computation blocks the event loop.

**Instead:** Service worker is a thin message router and state coordinator. Heavy work lives in the offscreen document. UI logic lives in the side panel.

### Anti-Pattern 3: Storing Analysis Results Only in Memory

**What:** Keeping analysis results in service worker variables.

**Why bad:** Service worker restarts kill all in-memory state. User switches tabs and comes back -- results gone.

**Instead:** Persist results to `chrome.storage.session` (ephemeral, per-session) or `chrome.storage.local` (persistent). Side panel and content scripts read from storage on activation.

### Anti-Pattern 4: Synchronous Full-Document Analysis

**What:** Sending the entire ToS text to the LLM in one shot and waiting for the complete response.

**Why bad:** Small models choke on long inputs. No progress feedback. If inference fails partway, everything is lost.

**Instead:** Chunk the document, analyze progressively, stream partial results to the UI as each chunk completes.

## Component Detail

### Content Script

The content script is the most complex component because it handles two distinct jobs:

**Job 1: Detection and Extraction**
- URL pattern matching (paths containing `/terms`, `/tos`, `/privacy`, `/legal`, `/eula`)
- DOM heuristics (headings containing "Terms of Service", "Privacy Policy", etc.)
- Text extraction with structure preservation (headings, lists, paragraphs)
- Cleaning: strip navigation, footers, ads, cookie banners

**Job 2: Inline Highlighting**
- Receive clause locations from analysis results
- Wrap matching text nodes in highlight spans with severity-based colors
- Attach tooltip annotations explaining each flagged clause
- Handle dynamic pages (MutationObserver for SPAs that lazy-load content)

These two jobs should be separate modules within the content script to keep concerns clean.

### Offscreen Document (LLM Engine)

Single-purpose: load model, run inference, return results.

- Initializes WebLLM with a specific model (e.g., Phi-3.5-mini-instruct, SmolLM2, Qwen2.5)
- Caches model weights in IndexedDB via WebLLM's built-in caching
- Accepts analysis requests with structured prompts
- Returns JSON-structured results (not free-form text)
- Reports progress events during model download and inference

### Side Panel

The primary UI surface. Renders:
- Letter grade (A-F) with color coding
- Issue categories: Data Collection, Rights Given Up, Unusual Clauses, Vague Language
- Per-issue detail with severity and explanation
- "Scroll to clause" action that messages content script to scroll to and flash the relevant highlight
- Model status indicator (downloading, ready, analyzing)

### Service Worker

Thin coordinator:
- Routes messages between components
- Manages offscreen document lifecycle (create on first analysis, destroy after idle timeout)
- Persists analysis results to `chrome.storage.session`
- Handles toolbar badge updates (shows grade letter on extension icon)
- Manages optional cloud API fallback routing

## Suggested Build Order

Based on component dependencies:

```
Phase 1: Foundation
  [Message Bus] -> [Service Worker skeleton] -> [Content Script detection]
  No LLM yet. Prove the message flow works.

Phase 2: Text Pipeline
  [Content Script extraction] -> [Text cleaning/chunking]
  Get clean, structured text from real ToS pages.

Phase 3: LLM Engine
  [Offscreen Document] -> [WebLLM integration] -> [Structured prompts]
  Hardest component. Get inference working in isolation first.

Phase 4: Analysis Pipeline
  [Service Worker routing] -> [Chunk analysis] -> [Result aggregation]
  Connect extraction to inference to results.

Phase 5: UI
  [Side Panel] -> [Risk scoring] -> [Category display]
  Render analysis results in the panel.

Phase 6: Inline Highlighting
  [Content Script highlighting] -> [Scroll-to-clause]
  Apply highlights to page DOM based on analysis results.

Phase 7: Cross-Browser + Polish
  [Firefox compatibility] -> [Chrome Prompt API alternative] -> [Cloud fallback]
  Broaden support beyond Chrome + WebLLM.
```

**Rationale:** The message bus and service worker are the backbone -- everything depends on them. Text extraction must work before LLM integration can be tested with real data. The LLM engine is the highest-risk component and should be tackled early (Phase 3) but after the plumbing is proven. UI comes after analysis works because you need real data to design against. Inline highlighting is technically complex DOM manipulation that depends on having analysis results. Cross-browser and alternative engines are polish.

## Scalability Considerations

| Concern | Single Page | Power User (10+ analyses/session) | Edge Cases |
|---------|-------------|-----------------------------------|------------|
| **Memory** | Model: 1-4 GB GPU. Manageable. | Same model stays loaded. Fine. | Very long ToS (50K+ words): chunk aggressively |
| **Latency** | First load: 10-30s (model download). Analysis: 5-30s depending on model/length | Warm model: analysis only (5-30s) | PDF ToS pages: need extraction layer (future) |
| **Storage** | Model cache: 1-4 GB in IndexedDB | Results cache: negligible (<1 MB) | User with limited disk: need graceful fallback |
| **GPU contention** | Extension uses GPU; page may too (video, WebGL) | Same concern | Low-end GPU: CPU fallback via WASM (slower but works) |

## Technology Mapping

| Component | Chrome | Firefox | Abstraction Layer |
|-----------|--------|---------|-------------------|
| Background | Service Worker | Background Page (or Event Page) | WXT handles this |
| Side UI | `chrome.sidePanel` | `browser.sidebarAction` | WXT or manual polyfill |
| LLM Runtime | Offscreen Document + WebGPU | Background Worker + WebGPU | LLMEngine interface |
| Storage | `chrome.storage.session` / `.local` | `browser.storage.session` / `.local` | WXT unified API |
| Messaging | `chrome.runtime.*` | `browser.runtime.*` | WXT unified API |

## Sources

- [WebLLM Chrome Extension Integration (DeepWiki)](https://deepwiki.com/mlc-ai/web-llm/3.3-chrome-extension-integration) -- HIGH confidence
- [WebLLM GitHub - Extension Examples](https://github.com/mlc-ai/web-llm/tree/main/examples/chrome-extension-webgpu-service-worker) -- HIGH confidence
- [Chrome Offscreen Documents API](https://developer.chrome.com/docs/extensions/reference/api/offscreen) -- HIGH confidence
- [Chrome Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) -- HIGH confidence
- [Firefox sidebarAction API (MDN)](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/sidebarAction) -- HIGH confidence
- [ZeroTrust Extension Architecture (dev.to)](https://dev.to/sattyamjjain/i-built-a-chrome-extension-that-scans-websites-for-threats-using-ai-entirely-on-device-23kp) -- MEDIUM confidence (validates pattern with real project)
- [WXT Framework](https://wxt.dev/) -- HIGH confidence
- [2025 State of Browser Extension Frameworks](https://redreamality.com/blog/the-2025-state-of-browser-extension-frameworks-a-comparative-analysis-of-plasmo-wxt-and-crxjs/) -- MEDIUM confidence
- [Chrome Prompt API (Gemini Nano)](https://developer.chrome.com/docs/ai/prompt-api) -- HIGH confidence
- [Mozilla Blog: WebLLM + WASM + WebWorkers](https://blog.mozilla.ai/3w-for-in-browser-ai-webllm-wasm-webworkers/) -- HIGH confidence
- [Chrome MV3 Service Workers](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers) -- HIGH confidence
