# Phase 3: LLM Engine and Analysis - Research

**Researched:** 2026-03-08
**Domain:** In-browser LLM inference (WebLLM), structured output validation (Zod), document chunking
**Confidence:** MEDIUM-HIGH

## Summary

Phase 3 integrates WebLLM with Phi-3.5-mini into the existing offscreen document architecture to analyze Terms of Service text. The extension already has a working offscreen document lifecycle (`src/utils/offscreen.ts`), typed messaging bus (`src/utils/messaging.ts`), and extracted content storage in the background script keyed by tab ID. This phase adds LLM initialization, document chunking, prompt-driven analysis, and Zod-validated structured output.

WebLLM (v0.2.81) provides an OpenAI-compatible API with built-in JSON mode structured generation, model download progress callbacks, and IndexedDB caching. Phi-3.5-mini is available in four quantization variants; the q4f16_1 variant (3.7 GB VRAM, 4096 context) is the recommended balance of quality and resource usage. The architecture must use `CreateMLCEngine` directly in the offscreen document (not the service worker extension pattern) since the project already has offscreen document infrastructure, and the offscreen document has full WebGPU access.

Zod v4 (4.3.x) validates LLM output into a typed schema covering issue categories, severity levels, and source quotes. The chunking strategy should be section-based first (using the existing `TextSection[]` from Phase 2), falling back to token-based splitting for oversized sections, with 10-15% overlap to preserve context at boundaries.

**Primary recommendation:** Use `CreateMLCEngine` in offscreen/main.ts with JSON mode (`response_format: { type: "json_object", schema: zodSchemaStr }`), chunk by existing sections, aggregate results with deduplication, and validate all output through Zod before returning to background.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None -- all items are at Claude's discretion.

### Claude's Discretion
- WebLLM initialization and model loading in offscreen document
- Prompt engineering for ToS analysis (system prompt, few-shot examples)
- Document chunking strategy (token-based, section-based, or hybrid)
- Chunk result aggregation and deduplication approach
- Zod schema design for structured analysis output
- Severity scoring algorithm per issue
- Model download progress reporting mechanism
- IndexedDB caching strategy for model weights
- Error handling for inference failures and timeouts
- Memory management for loaded model in offscreen document

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| LLM-01 | Extension runs in-browser LLM inference via WebLLM + Phi-3.5-mini | WebLLM CreateMLCEngine in offscreen doc, Phi-3.5-mini-instruct-q4f16_1-MLC model ID, JSON mode for structured output |
| LLM-02 | Extension chunks long documents into processable sections for analysis | Hybrid section-based + token-based chunking using existing TextSection[], 4096 token context window constraint |
| ISS-01 | Extension flags data collection risks | Prompt engineering with category-specific instructions, Zod schema with `dataCollection` category |
| ISS-02 | Extension flags rights users give up | Prompt engineering for rights/IP detection, Zod schema with `rightsAndIP` category |
| ISS-03 | Extension flags unusual clauses | Prompt engineering for unusual clause detection, Zod schema with `unusualClauses` category |
| ISS-04 | Extension flags vague/ambiguous language | Prompt engineering for vague language detection, Zod schema with `vagueLanguage` category |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @mlc-ai/web-llm | ^0.2.81 | In-browser LLM inference via WebGPU | Only production-ready WebGPU LLM engine; OpenAI-compatible API; built-in JSON mode |
| zod | ^4.3.0 | Schema validation for LLM output | TypeScript-first; z.infer for type extraction; standard for structured LLM output validation |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (none needed) | - | - | WebLLM handles tokenization internally; no external tokenizer needed |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| WebLLM | Transformers.js + ONNX Runtime | WebLLM has native WebGPU; Transformers.js is WASM-first (slower). Phase 6 adds WASM fallback separately |
| Zod v4 | Zod v3 (3.24.x) | v4 is stable, faster, slimmer; no reason to use v3 for a new project |
| Manual JSON parsing | zod-stream | Over-engineering; non-streaming validation is simpler for batch analysis |

**Installation:**
```bash
npm install @mlc-ai/web-llm zod
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── entrypoints/
│   ├── offscreen/
│   │   └── main.ts          # WebLLM engine init + message handlers
│   └── background.ts        # Orchestration: content -> offscreen -> results
├── types/
│   ├── extraction.ts         # (existing) ExtractedContent, TextSection
│   └── analysis.ts           # (new) AnalysisResult, Issue, ChunkResult schemas
├── utils/
│   ├── messaging.ts          # (extend) Add analysis message types
│   ├── offscreen.ts          # (existing) Lifecycle management
│   ├── llm-engine.ts         # (new) WebLLM init, inference, progress
│   ├── chunker.ts            # (new) Document chunking logic
│   ├── prompt.ts             # (new) System prompt + few-shot templates
│   └── aggregator.ts         # (new) Merge + deduplicate chunk results
```

### Pattern 1: Offscreen Document as LLM Host
**What:** The offscreen document creates and holds the MLCEngine instance. The background script sends analysis requests via the message bus; the offscreen document runs inference and returns results.
**When to use:** Always -- the offscreen document is the only extension context with WebGPU access.
**Example:**
```typescript
// src/utils/llm-engine.ts
import { CreateMLCEngine, type MLCEngine, type InitProgressReport } from '@mlc-ai/web-llm';

const MODEL_ID = 'Phi-3.5-mini-instruct-q4f16_1-MLC';

let engine: MLCEngine | null = null;

export type ProgressCallback = (progress: InitProgressReport) => void;

export async function initEngine(onProgress: ProgressCallback): Promise<MLCEngine> {
  if (engine) return engine;
  engine = await CreateMLCEngine(MODEL_ID, {
    initProgressCallback: onProgress,
    appConfig: { useIndexedDBCache: true },
  });
  return engine;
}

export async function runInference(
  engine: MLCEngine,
  systemPrompt: string,
  userContent: string,
  schemaStr: string,
): Promise<string> {
  const response = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
    response_format: { type: 'json_object', schema: schemaStr },
    temperature: 0.1, // Low temperature for deterministic analysis
    max_tokens: 2048,
  });
  return response.choices[0].message.content ?? '{}';
}
```

### Pattern 2: Message-Based Orchestration
**What:** Background script orchestrates the full pipeline: receives extracted content -> sends chunks to offscreen -> collects results -> validates with Zod -> stores final report.
**When to use:** For all analysis flows.
**Example:**
```typescript
// In messaging.ts ProtocolMap, add:
interface ProtocolMap {
  // ... existing messages ...

  // Phase 3: LLM analysis messages
  analyzeDocument(data: { tabId: number; content: ExtractedContent }): AnalysisResult;
  modelDownloadProgress(data: { progress: number; text: string }): void;
  analysisProgress(data: { phase: string; chunksComplete: number; chunksTotal: number }): void;
}
```

### Pattern 3: Chunk-Analyze-Aggregate Pipeline
**What:** Split document into chunks, analyze each independently, merge results.
**When to use:** All documents (even short ones go through single-chunk path for consistency).
**Example:**
```typescript
// src/utils/chunker.ts
import type { TextSection } from '@/types/extraction';

const MAX_CHUNK_TOKENS = 3000; // Leave room for system prompt + output in 4096 context
const CHARS_PER_TOKEN = 4; // Conservative estimate

export interface DocumentChunk {
  index: number;
  text: string;
  sectionIndices: number[];
}

export function chunkSections(sections: TextSection[]): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let currentText = '';
  let currentSections: number[] = [];
  let chunkIndex = 0;

  for (const section of sections) {
    const sectionText = `## ${section.heading}\n${section.content}\n\n`;
    const combinedLength = (currentText + sectionText).length;

    if (combinedLength > MAX_CHUNK_TOKENS * CHARS_PER_TOKEN && currentText.length > 0) {
      chunks.push({ index: chunkIndex++, text: currentText, sectionIndices: [...currentSections] });
      // Overlap: keep last section for context continuity
      currentText = sectionText;
      currentSections = [section.index];
    } else {
      currentText += sectionText;
      currentSections.push(section.index);
    }
  }

  if (currentText.length > 0) {
    chunks.push({ index: chunkIndex, text: currentText, sectionIndices: currentSections });
  }

  return chunks;
}
```

### Anti-Patterns to Avoid
- **Running WebLLM in background service worker:** Service workers do NOT have WebGPU access in Chrome extensions. Must use offscreen document.
- **Loading model on every analysis:** Cache the engine instance in the offscreen document. Only reload if the offscreen document was torn down.
- **Sending raw HTML to the LLM:** Always send clean extracted text (from Phase 2's `textContent` / `sections`), not HTML.
- **Using high temperature for analysis:** ToS analysis needs deterministic, factual output. Use temperature 0.0-0.2.
- **Ignoring model context window:** Phi-3.5-mini has 4096 tokens context. System prompt + user content + output must fit. Chunk accordingly.
- **Trusting LLM JSON output without validation:** Always validate with Zod. The model may produce valid JSON that doesn't match the schema.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| WebGPU inference | Custom WASM/WebGPU bindings | @mlc-ai/web-llm | Handles GPU kernel compilation, memory management, model loading |
| JSON mode enforcement | Regex parsing of LLM text output | WebLLM's `response_format: { type: "json_object" }` | Grammar-constrained generation in WASM ensures valid JSON |
| Schema validation | Manual if/else type checking | Zod | Type inference, composable schemas, clear error messages |
| Tokenization | Character-based approximation | WebLLM internal tokenizer | Accurate token counting matters for context window management |
| Model weight caching | Manual IndexedDB management | WebLLM's `useIndexedDBCache: true` | Handles cache eviction, versioning, corruption recovery |

**Key insight:** WebLLM handles the entire inference stack (model downloading, caching, tokenization, GPU kernel compilation, structured output enforcement). Custom solutions for any of these would be fragile and unmaintainable.

## Common Pitfalls

### Pitfall 1: Context Window Overflow
**What goes wrong:** Sending too much text to Phi-3.5-mini (4096 token context) causes truncation or garbage output.
**Why it happens:** ToS documents are typically 5,000-20,000 words. System prompt + document chunk + output tokens must all fit in 4096.
**How to avoid:** Budget tokens explicitly: ~500 for system prompt, ~2500 for document chunk, ~1000 for output. Chunk documents to fit the ~2500 token input budget.
**Warning signs:** Model output cuts off mid-sentence, returns empty JSON arrays, or produces nonsensical categories.

### Pitfall 2: Offscreen Document Teardown During Inference
**What goes wrong:** Chrome may tear down the offscreen document if it appears idle, killing the loaded model.
**Why it happens:** Chrome manages offscreen document lifecycle. Long inference (10-30s per chunk) may trigger idle detection.
**How to avoid:** Keep the offscreen document alive by sending periodic keepalive messages during inference. The existing `ensureOffscreenDocument()` should be called before each analysis.
**Warning signs:** "Receiving end does not exist" errors in message passing.

### Pitfall 3: Model Download Size Surprise
**What goes wrong:** Users don't expect a 2-4 GB download on first use.
**Why it happens:** Phi-3.5-mini q4f16_1 requires ~2.5 GB download for model weights.
**How to avoid:** Show clear download progress with size estimate before starting. Use `initProgressCallback` to report progress through message bus to UI.
**Warning signs:** Users abandon during first load, extension appears frozen.

### Pitfall 4: JSON Schema Mismatch Between Zod and WebLLM
**What goes wrong:** The JSON schema string passed to WebLLM's `response_format` doesn't match the Zod schema used for validation.
**Why it happens:** Maintaining two separate schema definitions (Zod for validation, JSON Schema string for WebLLM) that must stay in sync.
**How to avoid:** Derive the JSON Schema string from the Zod schema programmatically. Zod v4 has `z.toJSONSchema()` built-in.
**Warning signs:** WebLLM produces valid JSON that fails Zod validation.

### Pitfall 5: Memory Pressure with Loaded Model
**What goes wrong:** Model consumes ~3.7 GB VRAM + system memory, causing tab crashes on low-end hardware.
**Why it happens:** Phi-3.5-mini stays loaded in the offscreen document GPU memory.
**How to avoid:** Provide `engine.unload()` after analysis completes if memory is a concern. Detect available VRAM with `engine.getMaxStorageBufferBindingSize()` before loading.
**Warning signs:** Chrome tab crash, "GPU process lost" errors, system slowdown.

### Pitfall 6: Chunk Result Deduplication
**What goes wrong:** Same issue gets flagged in multiple chunks (e.g., a data sharing clause mentioned in sections 3 and 7).
**Why it happens:** Section overlap and repeated concepts across ToS document.
**How to avoid:** Deduplicate by comparing source quotes (fuzzy match) and issue category. Merge severity to the highest found.
**Warning signs:** Report shows near-identical issues from different chunks.

## Code Examples

### Zod Schema for Analysis Output
```typescript
// src/types/analysis.ts
import { z } from 'zod';

export const IssueSeverity = z.enum(['critical', 'high', 'medium', 'low', 'info']);
export type IssueSeverity = z.infer<typeof IssueSeverity>;

export const IssueCategory = z.enum([
  'dataCollection',
  'rightsAndIP',
  'unusualClauses',
  'vagueLanguage',
]);
export type IssueCategory = z.infer<typeof IssueCategory>;

export const Issue = z.object({
  category: IssueCategory,
  severity: IssueSeverity,
  title: z.string(),
  description: z.string(),
  sourceQuote: z.string(),
  sectionIndex: z.number().optional(),
});
export type Issue = z.infer<typeof Issue>;

export const ChunkAnalysisResult = z.object({
  issues: z.array(Issue),
});
export type ChunkAnalysisResult = z.infer<typeof ChunkAnalysisResult>;

export const AnalysisResult = z.object({
  issues: z.array(Issue),
  summary: z.string(),
  analyzedAt: z.number(),
  modelId: z.string(),
  documentTitle: z.string(),
  sourceUrl: z.string(),
});
export type AnalysisResult = z.infer<typeof AnalysisResult>;
```

### Deriving JSON Schema from Zod (v4)
```typescript
// Zod v4 has built-in JSON Schema conversion
import { z } from 'zod';
import { ChunkAnalysisResult } from '@/types/analysis';

// Convert Zod schema to JSON Schema string for WebLLM
const jsonSchemaStr = JSON.stringify(z.toJSONSchema(ChunkAnalysisResult));
```

### System Prompt Template
```typescript
// src/utils/prompt.ts
export const ANALYSIS_SYSTEM_PROMPT = `You are a Terms of Service analyzer. Analyze the provided text and identify concerning clauses.

For each issue found, provide:
- category: one of "dataCollection", "rightsAndIP", "unusualClauses", "vagueLanguage"
- severity: one of "critical", "high", "medium", "low", "info"
- title: brief issue title (under 10 words)
- description: 1-2 sentence explanation of why this is concerning
- sourceQuote: exact quote from the text (verbatim, under 200 chars)

Categories:
- dataCollection: Broad data harvesting, third-party sharing, data selling, tracking
- rightsAndIP: Content licensing, IP transfers, liability waivers, indemnification
- unusualClauses: Arbitration, class action waivers, auto-renewal traps, unilateral changes
- vagueLanguage: Ambiguous terms interpretable against users, undefined "reasonable" standards

Respond with a JSON object containing an "issues" array. If no issues found, return {"issues": []}.`;
```

### Progress Reporting Through Message Bus
```typescript
// In offscreen/main.ts
import { sendMessage } from '@/utils/messaging';
import { initEngine } from '@/utils/llm-engine';

const engine = await initEngine((progress) => {
  // Forward download progress to background -> UI
  sendMessage('modelDownloadProgress', {
    progress: progress.progress,
    text: progress.text,
  });
});
```

### Aggregating Chunk Results
```typescript
// src/utils/aggregator.ts
import type { Issue, AnalysisResult, ChunkAnalysisResult } from '@/types/analysis';

export function aggregateChunkResults(
  chunkResults: ChunkAnalysisResult[],
  metadata: { documentTitle: string; sourceUrl: string; modelId: string },
): AnalysisResult {
  const allIssues = chunkResults.flatMap((r) => r.issues);
  const deduped = deduplicateIssues(allIssues);

  return {
    issues: deduped,
    summary: generateSummary(deduped),
    analyzedAt: Date.now(),
    modelId: metadata.modelId,
    documentTitle: metadata.documentTitle,
    sourceUrl: metadata.sourceUrl,
  };
}

function deduplicateIssues(issues: Issue[]): Issue[] {
  const seen = new Map<string, Issue>();
  for (const issue of issues) {
    const key = `${issue.category}:${issue.sourceQuote.slice(0, 80).toLowerCase()}`;
    const existing = seen.get(key);
    if (!existing || severityRank(issue.severity) > severityRank(existing.severity)) {
      seen.set(key, issue);
    }
  }
  return Array.from(seen.values());
}

const SEVERITY_RANK = { critical: 4, high: 3, medium: 2, low: 1, info: 0 };
function severityRank(s: string): number {
  return SEVERITY_RANK[s as keyof typeof SEVERITY_RANK] ?? 0;
}

function generateSummary(issues: Issue[]): string {
  const counts = { dataCollection: 0, rightsAndIP: 0, unusualClauses: 0, vagueLanguage: 0 };
  for (const issue of issues) counts[issue.category]++;
  const parts: string[] = [];
  if (counts.dataCollection) parts.push(`${counts.dataCollection} data collection concern(s)`);
  if (counts.rightsAndIP) parts.push(`${counts.rightsAndIP} rights/IP issue(s)`);
  if (counts.unusualClauses) parts.push(`${counts.unusualClauses} unusual clause(s)`);
  if (counts.vagueLanguage) parts.push(`${counts.vagueLanguage} vague language instance(s)`);
  return parts.length ? `Found ${parts.join(', ')}.` : 'No significant issues found.';
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Regex/keyword ToS scanners | LLM-powered semantic analysis | 2024-2025 | Can understand context and nuance, not just pattern matching |
| Server-side LLM inference | In-browser WebGPU inference | 2024 (WebLLM 0.2.x) | Full privacy, no server needed |
| Manual JSON parsing of LLM output | Grammar-constrained generation (JSON mode) | WebLLM 0.2.x | Guarantees valid JSON structure at generation time |
| Zod v3 manual JSON Schema | Zod v4 built-in `z.toJSONSchema()` | 2025 (Zod v4) | Single source of truth for validation and LLM schema |

**Deprecated/outdated:**
- WebLLM `CreateWebWorkerEngine`: Replaced by `CreateServiceWorkerMLCEngine` for extensions
- WebLLM response_format schema reuse bug: Fixed in v0.2.66 (PR #571) -- safe to reuse engine with different schemas now
- `initProgressCallback` only fires on network download, NOT cache loads -- known limitation, show "Loading from cache..." as default state

## Open Questions

1. **Phi-3.5-mini quality on real ToS text**
   - What we know: Model supports JSON mode, has 4096 context, is good at instruction following
   - What's unclear: Actual quality of issue detection on legal language (MEDIUM confidence from project research)
   - Recommendation: Build with Phi-3.5-mini, but design the model ID as a configurable constant so it can be swapped to Qwen2.5-3B or similar if quality is insufficient

2. **Offscreen document keepalive during long inference**
   - What we know: Chrome can tear down offscreen documents that appear idle
   - What's unclear: Exact idle timeout, whether active WebGPU computation counts as "activity"
   - Recommendation: Send periodic keepalive messages (every 5s) from offscreen during inference. Call `ensureOffscreenDocument()` before starting analysis.

3. **Token counting accuracy**
   - What we know: WebLLM handles tokenization internally but doesn't expose a public token-count API
   - What's unclear: How to accurately count tokens for chunking without loading the model first
   - Recommendation: Use conservative character-based estimate (4 chars/token) for chunking. The 4096 context with ~2500 token budget gives comfortable margin.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest 3.x |
| Config file | vitest.config.ts (uses WxtVitest plugin) |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run --reporter=verbose` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| LLM-01 | WebLLM engine init + inference in offscreen | unit (mocked engine) | `npx vitest run tests/llm-engine.test.ts -t "engine"` | No -- Wave 0 |
| LLM-02 | Document chunking respects token limits | unit | `npx vitest run tests/chunker.test.ts -t "chunk"` | No -- Wave 0 |
| ISS-01 | Data collection issues detected | unit (mocked inference) | `npx vitest run tests/analysis.test.ts -t "dataCollection"` | No -- Wave 0 |
| ISS-02 | Rights/IP issues detected | unit (mocked inference) | `npx vitest run tests/analysis.test.ts -t "rightsAndIP"` | No -- Wave 0 |
| ISS-03 | Unusual clauses detected | unit (mocked inference) | `npx vitest run tests/analysis.test.ts -t "unusualClauses"` | No -- Wave 0 |
| ISS-04 | Vague language detected | unit (mocked inference) | `npx vitest run tests/analysis.test.ts -t "vagueLanguage"` | No -- Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run --reporter=verbose`
- **Per wave merge:** `npx vitest run --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/llm-engine.test.ts` -- covers LLM-01 (mocked WebLLM engine, init, inference, progress)
- [ ] `tests/chunker.test.ts` -- covers LLM-02 (section-based chunking, oversized sections, overlap)
- [ ] `tests/analysis.test.ts` -- covers ISS-01 through ISS-04 (Zod validation, category detection with mocked LLM output)
- [ ] `tests/aggregator.test.ts` -- covers result merging, deduplication, summary generation
- [ ] `tests/prompt.test.ts` -- covers prompt template construction (optional, low priority)

Note: LLM inference itself cannot be tested in vitest (requires WebGPU). All LLM-dependent tests must mock the engine. Integration testing requires a real browser.

## Sources

### Primary (HIGH confidence)
- [WebLLM official docs v0.2.81](https://webllm.mlc.ai/docs/) -- engine creation, API reference, basic usage
- [WebLLM GitHub](https://github.com/mlc-ai/web-llm) -- model config, Phi-3.5-mini model IDs, extension examples
- [WebLLM config.ts](https://github.com/mlc-ai/web-llm/blob/main/src/config.ts) -- exact Phi-3.5-mini variants and VRAM requirements
- [Zod v4 release](https://zod.dev/v4) -- z.toJSONSchema(), schema validation

### Secondary (MEDIUM confidence)
- [ZeroTrust extension article](https://dev.to/sattyamjjain/i-built-a-chrome-extension-that-scans-websites-for-threats-using-ai-entirely-on-device-23kp) -- real-world WebLLM + offscreen document architecture
- [WebLLM issue #560](https://github.com/mlc-ai/web-llm/issues/560) -- JSON schema reuse fix confirmed in v0.2.66
- [WebLLM issue #710](https://github.com/mlc-ai/web-llm/issues/710) -- initProgressCallback limitation (no progress on cache loads)
- [DeepWiki WebLLM Chrome Extension Integration](https://deepwiki.com/mlc-ai/web-llm/3.3-chrome-extension-integration) -- extension architecture patterns

### Tertiary (LOW confidence)
- Phi-3.5-mini quality on legal text analysis -- no direct benchmarks found; recommendation based on model size and general instruction-following capability

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- WebLLM is the only viable WebGPU LLM engine; Zod is standard for TS validation
- Architecture: HIGH -- offscreen document pattern is well-established; existing project infrastructure aligns perfectly
- Pitfalls: MEDIUM -- offscreen teardown and memory management are known risks but exact behavior under load is unverified
- Prompt quality: LOW -- no benchmarks for Phi-3.5-mini on ToS analysis specifically; prompt will need iteration

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (WebLLM releases frequently; check for model updates)
