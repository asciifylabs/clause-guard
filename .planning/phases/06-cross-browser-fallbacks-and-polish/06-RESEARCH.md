# Phase 6: Cross-Browser, Fallbacks, and Polish - Research

**Researched:** 2026-03-08
**Domain:** Cross-browser extension support, WASM LLM inference fallback, caching, hardware detection
**Confidence:** MEDIUM

## Summary

Phase 6 covers four distinct concerns: (1) Firefox compatibility by replacing Chrome-only offscreen documents with Web Workers in the Firefox build, (2) WASM fallback inference via Wllama for browsers without WebGPU, (3) optional cloud API fallback with user API key storage, and (4) caching analyzed ToS results to avoid re-inference. The extension already uses WXT which handles most cross-browser manifest differences automatically. The primary architectural challenge is abstracting the LLM engine behind a unified interface that the background script can swap between WebLLM (WebGPU), Wllama (WASM/CPU), and a cloud API based on detected hardware capabilities.

Firefox now supports WebGPU on Windows (Firefox 141+) and macOS Apple Silicon (Firefox 145+), but Linux and older macOS lack support. The WASM fallback via Wllama is therefore critical for broad coverage. Wllama runs inference in a Web Worker by default, uses GGUF model format, and the same Phi-3.5-mini model family is available in GGUF quantizations on Hugging Face. However, Wllama's `createChatCompletion` does not have the same JSON schema enforcement as WebLLM's `response_format` -- structured output requires GBNF grammar constraints, which adds complexity.

**Primary recommendation:** Build a `LlmBackend` interface with `init()`, `analyze(text): ChunkAnalysisResult`, and `dispose()` methods. Implement three backends (WebLLM, Wllama, Cloud API). Use `navigator.gpu?.requestAdapter()` at first launch to detect WebGPU, cache the capability result, and auto-select the best backend with a user override in the options page.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None -- all implementation details are at Claude's discretion.

### Claude's Discretion
- Firefox manifest and Web Worker LLM hosting approach
- Wllama WASM integration and model selection
- Cloud API fallback design (which API, key storage, opt-in flow)
- Hardware capability detection strategy (WebGPU feature detection)
- Result caching mechanism (IndexedDB, localStorage, or extension storage)
- Cache invalidation strategy (TTL, URL-based)
- User-facing messages for slower WASM performance
- First-use onboarding flow for inference path selection
- WXT cross-browser build configuration

### Deferred Ideas (OUT OF SCOPE)
None -- this is the final phase.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| PLT-02 | Extension works on Firefox | WXT auto-generates MV2 manifest for Firefox; offscreen document must be replaced with Web Worker; `chrome.*` calls need `browser.*` polyfill or WXT's `import.meta.env.FIREFOX` conditional |
| LLM-03 | Optional cloud API fallback for users without WebGPU | LlmBackend abstraction with CloudApiBackend implementing fetch-based inference; API key stored in `browser.storage.local`; user opt-in via options page |
| LLM-04 | WASM fallback via Wllama for browsers without WebGPU | `@wllama/wllama` package provides CPU-based GGUF inference in Web Worker; needs GBNF grammar for structured JSON output; Phi-3.5-mini Q4_K_M GGUF model from HuggingFace |
| PLT-03 | Cache analysis results to avoid re-analyzing same ToS | IndexedDB-based cache keyed by URL + content hash; TTL-based invalidation; bypass entire analysis pipeline on cache hit |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@wllama/wllama` | ^2.0 | WASM-based LLM inference via llama.cpp | Only mature browser WASM binding for llama.cpp; Firefox uses it internally for Link Preview; runs inference in Web Worker automatically |
| `wxt` | ^0.20 (existing) | Cross-browser extension framework | Already in project; handles MV2/MV3 manifest generation, `import.meta.env.BROWSER` conditionals |
| `@mlc-ai/web-llm` | ^0.2 (existing) | WebGPU-based LLM inference | Already integrated; remains primary engine for WebGPU-capable browsers |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `idb-keyval` | ^6.2 | Simple IndexedDB wrapper | For caching analysis results -- simpler API than raw IndexedDB, cross-browser compatible |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `idb-keyval` | Raw IndexedDB | Raw IndexedDB is verbose; idb-keyval is 600 bytes and covers get/set/del |
| `idb-keyval` | `browser.storage.local` | storage.local has 10MB limit and serializes all values as JSON strings; IndexedDB handles structured data and larger payloads better |
| `@wllama/wllama` | `llama.cpp WASM` directly | Wllama wraps llama.cpp with worker management, model downloading, and a high-level API |

**Installation:**
```bash
npm install @wllama/wllama idb-keyval
```

## Architecture Patterns

### Recommended Project Structure
```
src/
  utils/
    llm-backend.ts          # LlmBackend interface + factory
    llm-backend-webllm.ts   # WebLLM backend (existing logic extracted)
    llm-backend-wllama.ts   # Wllama WASM backend
    llm-backend-cloud.ts    # Cloud API backend
    capability-detector.ts  # WebGPU/hardware detection
    cache.ts                # Analysis result caching (IndexedDB)
  entrypoints/
    offscreen/              # Chrome-only (exclude from Firefox build)
    background.ts           # Updated to use backend abstraction + caching
    options/                # New: settings page for API key, backend preference
```

### Pattern 1: LLM Backend Abstraction
**What:** Unified interface for all inference backends
**When to use:** Always -- the background script should never know which backend is active
**Example:**
```typescript
// src/utils/llm-backend.ts
export interface LlmBackend {
  readonly name: string;
  init(onProgress?: (pct: number, msg: string) => void): Promise<void>;
  analyzeChunk(text: string): Promise<ChunkAnalysisResult>;
  dispose(): Promise<void>;
}

export type BackendType = 'webllm' | 'wllama' | 'cloud';

export async function createBackend(type: BackendType): Promise<LlmBackend> {
  switch (type) {
    case 'webllm': return new WebLlmBackend();
    case 'wllama': return new WllamaBackend();
    case 'cloud':  return new CloudApiBackend();
  }
}
```

### Pattern 2: Capability Detection and Backend Selection
**What:** Detect WebGPU at first launch, cache result, select best backend
**When to use:** On extension install and when user opens options
**Example:**
```typescript
// src/utils/capability-detector.ts
export interface Capabilities {
  hasWebGpu: boolean;
  gpuAdapterInfo?: string;
  detectedAt: number;
}

export async function detectCapabilities(): Promise<Capabilities> {
  try {
    const gpu = navigator.gpu;
    if (!gpu) return { hasWebGpu: false, detectedAt: Date.now() };
    const adapter = await gpu.requestAdapter();
    if (!adapter) return { hasWebGpu: false, detectedAt: Date.now() };
    return {
      hasWebGpu: true,
      gpuAdapterInfo: adapter.info?.device ?? 'unknown',
      detectedAt: Date.now(),
    };
  } catch {
    return { hasWebGpu: false, detectedAt: Date.now() };
  }
}

export function recommendBackend(caps: Capabilities, userPref?: BackendType): BackendType {
  if (userPref) return userPref;
  return caps.hasWebGpu ? 'webllm' : 'wllama';
}
```

### Pattern 3: Firefox-Conditional Offscreen vs Worker
**What:** Use WXT's `import.meta.env.FIREFOX` to skip offscreen document creation on Firefox
**When to use:** In background.ts where offscreen document is created
**Example:**
```typescript
// In background.ts
if (!import.meta.env.FIREFOX) {
  // Chrome: use offscreen document for LLM (existing flow)
  await ensureOffscreenDocument();
} else {
  // Firefox: LLM runs directly in background page context
  // (Firefox MV2 background pages have full DOM access)
}
```
**Key insight:** Firefox MV2 background pages are persistent and have DOM access, so they can host Web Workers directly. No offscreen document equivalent is needed -- the LLM backend runs in the background page's Web Worker context.

### Pattern 4: Cache-First Analysis Pipeline
**What:** Check cache before running inference; store results after analysis
**When to use:** Every analysis request in analyzeTab
**Example:**
```typescript
// src/utils/cache.ts
import { get, set, del } from 'idb-keyval';

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface CachedResult {
  result: AnalysisResult;
  cachedAt: number;
  contentHash: string;
}

function hashContent(text: string): string {
  // Simple FNV-1a hash -- no crypto needed for cache keys
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = (hash * 16777619) >>> 0;
  }
  return hash.toString(36);
}

export async function getCachedResult(url: string, contentHash: string): Promise<AnalysisResult | null> {
  const cached = await get<CachedResult>(`cg:${url}`);
  if (!cached) return null;
  if (cached.contentHash !== contentHash) return null;
  if (Date.now() - cached.cachedAt > CACHE_TTL_MS) {
    await del(`cg:${url}`);
    return null;
  }
  return cached.result;
}

export async function setCachedResult(url: string, contentHash: string, result: AnalysisResult): Promise<void> {
  await set(`cg:${url}`, { result, cachedAt: Date.now(), contentHash });
}
```

### Anti-Patterns to Avoid
- **Monolithic backend switching:** Do not put all three backend implementations in one file. Each backend has different imports and dependencies that bloat the bundle.
- **Checking WebGPU on every analysis:** Detect once at install/first-use, cache the result. Re-detect only if user clicks "re-check" in settings.
- **Storing full analysis results in browser.storage.local:** The 10MB limit fills quickly with multiple cached analyses. Use IndexedDB.
- **Trying to use offscreen documents on Firefox:** They do not exist in Firefox. Guard all offscreen code behind `!import.meta.env.FIREFOX`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| IndexedDB CRUD | Raw IndexedDB transactions | `idb-keyval` | IndexedDB API is callback-heavy and error-prone; idb-keyval is 600B |
| WASM LLM inference | Custom llama.cpp WASM bindings | `@wllama/wllama` | Threading, model loading, worker management all handled |
| Cross-browser manifest | Separate manifest.json files | WXT `manifest()` function in config | WXT converts MV3 keys to MV2 automatically |
| Content hashing | Full SHA-256 via SubtleCrypto | FNV-1a or simple hash | SubtleCrypto is async and overkill for cache invalidation keys |

**Key insight:** The LLM inference backends (WebLLM, Wllama) each handle their own worker management internally. Do not create additional Web Workers on top of what these libraries provide.

## Common Pitfalls

### Pitfall 1: Offscreen Permission in Firefox Manifest
**What goes wrong:** Firefox build fails or shows warnings because `offscreen` permission does not exist in MV2/Firefox.
**Why it happens:** Current `wxt.config.ts` includes `offscreen` in permissions unconditionally.
**How to avoid:** Use the manifest function form to conditionally include `offscreen` only for non-Firefox builds:
```typescript
manifest: ({ browser }) => ({
  permissions: [
    'activeTab',
    ...(browser !== 'firefox' ? ['offscreen'] : []),
  ],
})
```
**Warning signs:** Build warnings about unrecognized permissions.

### Pitfall 2: chrome.* API Calls Without browser.* Polyfill
**What goes wrong:** Firefox throws "chrome is not defined" or API not found errors.
**Why it happens:** The codebase uses `chrome.sidePanel`, `chrome.action`, `chrome.tabs.sendMessage` directly in background.ts and content-highlight.ts.
**How to avoid:** Use WXT's `browser.*` namespace (which WXT polyfills for both browsers) wherever possible. For Chrome-specific APIs like `sidePanel`, guard with `import.meta.env.FIREFOX` and provide Firefox alternatives (e.g., `browser.sidebarAction` for Firefox sidebar).
**Warning signs:** Runtime errors in Firefox developer console.

### Pitfall 3: Wllama Structured Output Differs from WebLLM
**What goes wrong:** Wllama returns free-text instead of valid JSON matching the ChunkAnalysisResult schema.
**Why it happens:** WebLLM uses `response_format: { type: "json_object", schema }` for guaranteed JSON. Wllama's `createChatCompletion` does not support this -- it requires GBNF grammar for constrained output.
**How to avoid:** Two options: (a) Convert the JSON schema to GBNF grammar for Wllama, or (b) instruct via prompt + parse + validate with Zod, retrying on parse failure. Option (b) is simpler and more maintainable; the prompt already instructs JSON output. Add a retry loop with up to 2 attempts if JSON parsing fails.
**Warning signs:** JSON.parse errors during Wllama inference.

### Pitfall 4: WASM Binary Path Resolution in Extension Context
**What goes wrong:** Wllama cannot find its WASM binaries (.wasm files) at runtime.
**Why it happens:** Browser extensions serve files from `chrome-extension://` or `moz-extension://` URLs, not regular HTTP paths. WASM files must be declared in `web_accessible_resources`.
**How to avoid:** Include Wllama's WASM files in the extension's public directory and configure paths using `browser.runtime.getURL()`:
```typescript
const wllama = new Wllama({
  'single-thread/wllama.wasm': browser.runtime.getURL('/wasm/single-thread/wllama.wasm'),
  'multi-thread/wllama.wasm': browser.runtime.getURL('/wasm/multi-thread/wllama.wasm'),
});
```
Declare these in `web_accessible_resources` in the manifest.
**Warning signs:** 404 or CORS errors loading WASM files.

### Pitfall 5: Firefox Sidebar vs Chrome Side Panel
**What goes wrong:** Side panel does not open on Firefox.
**Why it happens:** Chrome uses `chrome.sidePanel` API; Firefox uses `browser.sidebarAction` API. These are different APIs with different manifest keys.
**How to avoid:** WXT may handle some of this, but the current code uses `chrome.sidePanel.setPanelBehavior()` directly. Need to conditionally use Firefox's sidebar_action manifest key and `browser.sidebarAction` API, or check if WXT abstracts this. If not, guard with `import.meta.env.FIREFOX`.
**Warning signs:** Side panel button does nothing on Firefox.

### Pitfall 6: Model Download Size on WASM Path
**What goes wrong:** Users on the WASM fallback path wait for a large model download (Phi-3.5-mini Q4 is ~2.2GB).
**Why it happens:** WASM inference is already slower; adding a large download makes first-use experience poor.
**How to avoid:** Consider a smaller model for the WASM path (e.g., Phi-3.5-mini Q4_K_M at ~2.2GB is the same model, or TinyLlama-1.1B at ~670MB for faster download but lower quality). Display clear download progress and allow cancellation. Cache the model via Wllama's built-in IndexedDB caching (`useCache: true`).
**Warning signs:** Users abandon the extension before inference starts.

## Code Examples

### Wllama Backend Implementation
```typescript
// src/utils/llm-backend-wllama.ts
import { Wllama } from '@wllama/wllama';
import { ChunkAnalysisResult } from '@/types/analysis';
import { ANALYSIS_SYSTEM_PROMPT } from '@/utils/prompt';
import type { LlmBackend } from '@/utils/llm-backend';

const MODEL_URL = 'https://huggingface.co/microsoft/Phi-3.5-mini-instruct-GGUF/resolve/main/Phi-3.5-mini-instruct-Q4_K_M.gguf';

export class WllamaBackend implements LlmBackend {
  readonly name = 'wllama';
  private wllama: Wllama | null = null;

  async init(onProgress?: (pct: number, msg: string) => void): Promise<void> {
    this.wllama = new Wllama({
      'single-thread/wllama.wasm': browser.runtime.getURL('/wasm/single-thread/wllama.wasm'),
      'multi-thread/wllama.wasm': browser.runtime.getURL('/wasm/multi-thread/wllama.wasm'),
    });

    await this.wllama.loadModelFromUrl(MODEL_URL, {
      useCache: true,
      progressCallback: ({ loaded, total }) => {
        const pct = total > 0 ? loaded / total : 0;
        onProgress?.(pct, `Downloading model: ${Math.round(pct * 100)}%`);
      },
    });
  }

  async analyzeChunk(text: string): Promise<ChunkAnalysisResult> {
    if (!this.wllama) throw new Error('Wllama not initialized');

    const response = await this.wllama.createChatCompletion(
      [
        { role: 'system', content: ANALYSIS_SYSTEM_PROMPT + '\n\nYou MUST respond with valid JSON only.' },
        { role: 'user', content: text },
      ],
      { nPredict: 2048, temperature: 0.1 }
    );

    // Parse and validate with Zod; retry once on failure
    try {
      return ChunkAnalysisResult.parse(JSON.parse(response));
    } catch {
      // Retry with explicit JSON reminder
      const retry = await this.wllama.createChatCompletion(
        [
          { role: 'system', content: ANALYSIS_SYSTEM_PROMPT },
          { role: 'user', content: text },
          { role: 'assistant', content: '{"issues": [' },
        ],
        { nPredict: 2048, temperature: 0.0 }
      );
      try {
        return ChunkAnalysisResult.parse(JSON.parse('{"issues": [' + retry));
      } catch {
        return { issues: [] };
      }
    }
  }

  async dispose(): Promise<void> {
    // Wllama v2 unload not well documented; set to null
    this.wllama = null;
  }
}
```

### Cloud API Backend
```typescript
// src/utils/llm-backend-cloud.ts
import { ChunkAnalysisResult } from '@/types/analysis';
import { ANALYSIS_SYSTEM_PROMPT, getChunkAnalysisSchemaStr } from '@/utils/prompt';
import type { LlmBackend } from '@/utils/llm-backend';

export class CloudApiBackend implements LlmBackend {
  readonly name = 'cloud';
  private apiKey: string = '';
  private endpoint: string = '';

  async init(): Promise<void> {
    const stored = await browser.storage.local.get(['cloudApiKey', 'cloudEndpoint']);
    this.apiKey = stored.cloudApiKey ?? '';
    this.endpoint = stored.cloudEndpoint ?? 'https://api.openai.com/v1/chat/completions';
    if (!this.apiKey) throw new Error('No API key configured');
  }

  async analyzeChunk(text: string): Promise<ChunkAnalysisResult> {
    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: ANALYSIS_SYSTEM_PROMPT },
          { role: 'user', content: text },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
        max_tokens: 2048,
      }),
    });
    const json = await res.json();
    const content = json.choices[0].message.content;
    return ChunkAnalysisResult.parse(JSON.parse(content));
  }

  async dispose(): Promise<void> {}
}
```

### WXT Config for Cross-Browser
```typescript
// wxt.config.ts
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: ({ browser }) => ({
    name: 'Clause Guard',
    description: 'Analyze Terms of Service for risky clauses',
    permissions: [
      'activeTab',
      'storage',
      ...(browser !== 'firefox' ? ['offscreen'] : []),
    ],
    action: {},
    // Firefox sidebar_action equivalent will be handled by WXT
    // if it has support, or added conditionally here
  }),
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| WebGPU Chrome-only | WebGPU in all major browsers | Nov 2025 (Firefox 141) | Firefox may support WebGPU directly on Windows/macOS |
| Wllama v1 | Wllama v2 | 2025 | New API (constructor, loadModelFromHF); migration guide available |
| WXT MV2-only Firefox | WXT auto MV2/MV3 | Current | `--browser firefox` produces MV2 automatically |
| Offscreen documents required | Firefox background pages are persistent | MV2 | Firefox background pages have DOM, can host workers natively |

**Deprecated/outdated:**
- Wllama v1 API: Constructor and model loading changed in v2. Use `new Wllama(pathConfig)` and `loadModelFromUrl/loadModelFromHF`.

## Open Questions

1. **Firefox sidebar_action vs Chrome sidePanel**
   - What we know: Chrome uses `chrome.sidePanel` API; Firefox uses `browser.sidebarAction`. These are different APIs.
   - What's unclear: Whether WXT abstracts the sidebar/side-panel difference, or if we need conditional code.
   - Recommendation: Test with `wxt -b firefox` to see if the side panel entrypoint works. If not, create a Firefox-specific sidebar entrypoint or use conditional API calls. LOW confidence.

2. **Wllama GGUF Model for Phi-3.5-mini**
   - What we know: Phi-3.5-mini GGUF files exist on HuggingFace. Wllama loads GGUF from URL or HuggingFace.
   - What's unclear: Exact HuggingFace path for the split GGUF files (model may exceed 2GB ArrayBuffer limit and need splitting).
   - Recommendation: Use `loadModelFromHF('microsoft/Phi-3.5-mini-instruct-gguf', 'Phi-3.5-mini-instruct-Q4_K_M.gguf')`. If the file is >2GB, find pre-split shards or use a smaller quantization. MEDIUM confidence.

3. **Wllama Structured JSON Output Reliability**
   - What we know: Wllama supports GBNF grammar for constrained output. The `createChatCompletion` API exists but structured output via JSON schema is not directly supported like WebLLM.
   - What's unclear: Whether prompt-only JSON instruction is reliable enough with Phi-3.5-mini via WASM, or if GBNF grammar is needed.
   - Recommendation: Start with prompt-based JSON + Zod validation + retry. If failure rate is high, add GBNF grammar as a second iteration. MEDIUM confidence.

4. **Content hash stability for caching**
   - What we know: ToS pages may have dynamic ads, timestamps, or session tokens that change extracted text.
   - What's unclear: How stable the extracted text is across visits to the same page.
   - Recommendation: Hash only the sections text (from Readability extraction), not raw HTML. The existing extractor already strips ads/nav via Readability. MEDIUM confidence.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 3.x with WxtVitest plugin |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run --reporter=verbose` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PLT-02 | Firefox build compiles and background loads | smoke | `npx wxt build --browser firefox` | No -- Wave 0 |
| PLT-02 | Offscreen code excluded from Firefox build | unit | `npx vitest run tests/backend-factory.test.ts -t "firefox"` | No -- Wave 0 |
| LLM-03 | Cloud API backend sends correct request and parses response | unit | `npx vitest run tests/llm-backend-cloud.test.ts` | No -- Wave 0 |
| LLM-04 | Wllama backend initializes and runs inference | unit | `npx vitest run tests/llm-backend-wllama.test.ts` | No -- Wave 0 |
| LLM-04 | Backend factory selects wllama when no WebGPU | unit | `npx vitest run tests/capability-detector.test.ts` | No -- Wave 0 |
| PLT-03 | Cache stores and retrieves analysis results | unit | `npx vitest run tests/cache.test.ts` | No -- Wave 0 |
| PLT-03 | Cache invalidates on content hash change | unit | `npx vitest run tests/cache.test.ts` | No -- Wave 0 |
| PLT-03 | Cache invalidates after TTL expires | unit | `npx vitest run tests/cache.test.ts` | No -- Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run --reporter=verbose`
- **Per wave merge:** `npx vitest run --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/llm-backend-cloud.test.ts` -- covers LLM-03
- [ ] `tests/llm-backend-wllama.test.ts` -- covers LLM-04 (mock Wllama constructor/API)
- [ ] `tests/capability-detector.test.ts` -- covers LLM-04, PLT-02
- [ ] `tests/cache.test.ts` -- covers PLT-03
- [ ] `tests/backend-factory.test.ts` -- covers PLT-02 (Firefox conditional)
- [ ] Install `@wllama/wllama` and `idb-keyval`

## Sources

### Primary (HIGH confidence)
- [WXT target different browsers](https://wxt.dev/guide/essentials/target-different-browsers) - `import.meta.env.BROWSER`, `import.meta.env.FIREFOX`, entrypoint include/exclude
- [WXT manifest config](https://wxt.dev/guide/essentials/config/manifest) - manifest function with browser parameter
- [MDN Navigator.gpu](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/gpu) - WebGPU feature detection
- [MDN GPU.requestAdapter](https://developer.mozilla.org/en-US/docs/Web/API/GPU/requestAdapter) - adapter request pattern

### Secondary (MEDIUM confidence)
- [Wllama GitHub](https://github.com/ngxson/wllama) - API overview, worker architecture, GGUF support
- [Wllama API docs](https://github.ngxson.com/wllama/docs/classes/Wllama.html) - createChatCompletion, loadModelFromHF, loadModelFromUrl signatures
- [Wllama npm](https://www.npmjs.com/package/@wllama/wllama) - v2.0 release, installation
- [WebGPU browser support](https://web.dev/blog/webgpu-supported-major-browsers) - Firefox 141+ Windows, 145+ macOS
- [Firefox background scripts MDN](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Background_scripts) - persistent background page with DOM access

### Tertiary (LOW confidence)
- [llama.cpp GBNF grammars](https://github.com/ggml-org/llama.cpp/blob/master/grammars/README.md) - JSON schema to GBNF conversion (unclear if Wllama exposes this)
- Firefox sidebar_action vs Chrome sidePanel equivalence in WXT -- not confirmed

## Metadata

**Confidence breakdown:**
- Standard stack: MEDIUM - Wllama v2 API verified via docs but not hands-on tested; idb-keyval is well-established
- Architecture: HIGH - Backend abstraction pattern is straightforward; WXT browser targeting is well-documented
- Pitfalls: HIGH - Chrome-only API usage is clearly identifiable in codebase; WASM path issues are well-known
- Firefox sidebar: LOW - unclear if WXT handles sidePanel/sidebarAction mapping

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (30 days -- libraries are stable)
