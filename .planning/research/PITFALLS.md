# Pitfalls Research

**Domain:** Browser extension with in-browser LLM for Terms of Service analysis
**Researched:** 2026-03-08
**Confidence:** HIGH (multiple verified sources across all major pitfall areas)

## Critical Pitfalls

### Pitfall 1: Service Worker Kills Your LLM Mid-Inference

**What goes wrong:**
Manifest V3 service workers terminate after 30 seconds of inactivity or 5 minutes of continuous execution. An LLM inference running in the service worker gets killed mid-generation, producing incomplete or no output. Users see broken results with no explanation.

**Why it happens:**
Developers build background processing assuming persistent execution (like MV2 background pages), but MV3 service workers are ephemeral by design. LLM inference on a full ToS document can easily exceed 5 minutes on consumer hardware.

**How to avoid:**
- Run the LLM engine via WebLLM's `ServiceWorkerMLCEngineHandler` which is designed for this context, but use an offscreen document for the actual heavy computation
- Use the offscreen document to periodically ping the service worker (every 25 seconds) to reset the idle timer
- Design inference to be resumable: if the worker dies, the offscreen document can signal for restart
- Consider running WebLLM in a Web Worker spawned from the offscreen document, keeping the service worker as a thin message router

**Warning signs:**
- Inference works in development (short documents) but fails in production (long ToS)
- Intermittent "incomplete response" bugs that are hard to reproduce
- Users report the extension "stops working" after a few minutes

**Phase to address:**
Phase 1 (Foundation) -- the extension architecture must account for this from day one. Retrofitting is extremely painful.

---

### Pitfall 2: Context Window Overflow on Real ToS Documents

**What goes wrong:**
Small in-browser models (Phi-3-mini, Llama-3.2-1B/3B, Gemini Nano) have context windows of 2K-4K tokens. Real Terms of Service documents are routinely 5,000-15,000 words (7K-20K tokens). Feeding the full document produces truncated analysis that misses critical clauses, or the model simply errors out.

**Why it happens:**
Developers test with short sample ToS text and assume it generalizes. They underestimate how long real ToS documents are (Apple's is 7,500+ words, Meta's is 12,000+ words). The "lost-in-the-middle" problem compounds this: even models with larger windows attend poorly to information in the middle of long inputs.

**How to avoid:**
- Implement section-by-section chunking from the start, not as an afterthought. Research on ToS parsing (the Terminators paper, arXiv 2505.11672) confirmed that breaking ToS into smaller sections "markedly improves term coverage" vs. single-prompt approaches
- Use semantic chunking that respects document structure (headings, numbered sections) rather than fixed-size splits
- Aggregate per-section findings into a unified summary in a final pass
- Track which sections have been analyzed to ensure full coverage
- Design the scoring/grading system to work incrementally across chunks

**Warning signs:**
- Demo works on a hand-crafted 500-word ToS but fails on real sites
- Missing clauses that are clearly present in the document
- Inconsistent scores when re-running on the same document

**Phase to address:**
Phase 2 (LLM Integration) -- chunking strategy must be designed alongside the LLM pipeline, not bolted on later.

---

### Pitfall 3: WebGPU Compatibility Excludes 35% of Users

**What goes wrong:**
WebGPU is required for WebLLM but is not universally available. Approximately 35% of browser users lack WebGPU support. Firefox's WebGPU is at ~90% spec compliance with significant gaps. Safari support is limited. Integrated GPUs (common in laptops) may have insufficient VRAM. The extension silently fails or shows cryptic WebGPU errors.

**Why it happens:**
Developers test on their own machines (typically high-spec dev machines with discrete GPUs) and assume WebGPU "just works." They forget that many users have older hardware, integrated graphics, or browsers without WebGPU flags enabled.

**How to avoid:**
- Detect WebGPU availability and GPU capabilities at install time, before attempting model download
- Provide clear, user-friendly messaging when hardware is insufficient ("Your browser/GPU doesn't support local AI analysis. Would you like to use cloud analysis instead?")
- Make the cloud API fallback a first-class feature path, not an afterthought
- Consider supporting Chrome's Prompt API (Gemini Nano) as a middle-ground: no WebGPU needed, but Chrome-only and requires 22GB free disk space plus 4GB+ VRAM or 16GB+ RAM
- Test on integrated GPUs (Intel UHD, AMD APUs) early and often

**Warning signs:**
- Extension works perfectly on your dev machine but 1-star reviews mention "nothing happens"
- Bug reports with GPU driver crash logs
- High install-to-uninstall ratio

**Phase to address:**
Phase 1 (Foundation) -- hardware detection and graceful degradation must be part of the initial architecture. The cloud fallback path needs to be planned even if implemented later.

---

### Pitfall 4: LLM Hallucinations in Legal Analysis Create Liability Risk

**What goes wrong:**
The LLM fabricates clauses that don't exist, misattributes risks to wrong sections, or invents legal implications. Users make decisions based on hallucinated analysis. A user might skip reading a ToS because the extension said it was "A-grade safe" when it contained serious data-sharing clauses the model missed.

**Why it happens:**
Small models (necessary for in-browser) hallucinate more than large models. Legal language is domain-specific and underrepresented in training data for small models. The Terminators research confirmed that "the parser agent often hallucinates incorrect source line numbers" and vanilla QA approaches show "limited effectiveness" on ToS documents.

**How to avoid:**
- Always link highlighted text back to the exact source clause -- users must be able to verify claims against the original text
- Use extractive analysis (highlighting existing text) rather than generative summarization where possible
- Include a prominent disclaimer: "This is not legal advice. Always read the full terms."
- Implement a confidence threshold: if the model's output doesn't match patterns of known clause types, flag it as uncertain rather than asserting
- Design prompts that ask the model to quote the relevant text, then verify the quote exists in the source
- Consider a verification pass: after extraction, check that each flagged clause actually exists in the document

**Warning signs:**
- The extension flags "data selling" clauses in a document that doesn't mention data selling
- Risk scores differ dramatically between runs on the same document
- Highlighted text doesn't match the annotation describing it

**Phase to address:**
Phase 2 (LLM Integration) for prompt engineering and verification; Phase 3 (UI) for source-linking and disclaimers.

---

### Pitfall 5: 1-2GB Model Download as First-Run Experience

**What goes wrong:**
The user installs a 2MB extension, clicks "analyze," and is told to wait for a 1-2GB model download. Most users abandon immediately. Those who wait face re-download if the browser cache is cleared. The extension appears broken during download with no progress indication.

**Why it happens:**
Developers treat model download as a technical detail rather than a critical UX moment. They underestimate how jarring a multi-GB download is for a browser extension (most extensions are <5MB total).

**How to avoid:**
- Show model download size and estimated time before starting, with explicit user consent
- Implement chunked download with progress bar, pause/resume capability, and estimated time remaining
- Cache the model in IndexedDB (not just browser cache) so it persists across cache clears
- Consider starting with Chrome's Prompt API (Gemini Nano) which is pre-downloaded, then offering WebLLM as an "enhanced" option
- Offer the cloud API fallback as the default first experience, with local LLM as an opt-in upgrade
- Use the smallest viable model (Phi-3-mini at ~1.2GB quantized, or SmolLM2 at ~500MB) rather than defaulting to larger models

**Warning signs:**
- High bounce rate after install
- Users report extension "doesn't work" (they closed the tab during download)
- Support requests about disk space

**Phase to address:**
Phase 2 (LLM Integration) for download management; Phase 3 (UI) for onboarding flow.

---

### Pitfall 6: Content Script CSS Destroys Page Layout

**What goes wrong:**
Inline highlighting injected via content scripts conflicts with the host page's CSS. The extension's styles leak into the page (breaking the ToS page layout) or the page's styles leak into the extension UI (breaking highlight visibility). On some sites, the extension's injected elements cause layout shifts, broken scrolling, or invisible highlights.

**Why it happens:**
Content scripts share the DOM with the host page. While JavaScript runs in an isolated world, CSS does not. ToS pages vary wildly in their styling -- some use CSS frameworks, some use aggressive resets, some use Shadow DOM. Developers test on a few sites and miss the diversity.

**How to avoid:**
- Use Shadow DOM for all injected UI elements (side panel, annotation popovers) to completely isolate styles
- For inline highlights, use unique, namespaced class names (e.g., `cg-highlight-warning`) with all properties explicitly set and `!important` where necessary
- Use Chrome's Side Panel API for the summary view rather than injecting a custom panel into the page DOM
- Test on at least 20 diverse ToS pages (corporate sites, SaaS apps, social media, government sites, PDFs-rendered-as-HTML)
- Avoid injecting any `<style>` tags into the page -- use `chrome.scripting.insertCSS` or Shadow DOM scoped styles

**Warning signs:**
- Highlights work on some sites but are invisible or break layout on others
- Users report "the page looks broken after analysis"
- Extension UI elements appear unstyled or pick up the page's font/color scheme

**Phase to address:**
Phase 3 (UI/Highlighting) -- this is the core risk when building inline annotations.

---

### Pitfall 7: ToS Page Structure is Wildly Inconsistent

**What goes wrong:**
The extension assumes ToS pages are clean HTML text, but real ToS pages come as: PDFs embedded in iframes, dynamically loaded content (React/Angular SPAs), content behind "click to expand" accordions, pages split across multiple sub-pages with "Next" buttons, images of text, content loaded in iframes from different domains. The text extraction pipeline fails silently on half of real-world ToS pages.

**Why it happens:**
Developers build and test against well-structured ToS pages (like GitHub's or Stripe's). They don't account for the full diversity of how companies publish legal text.

**How to avoid:**
- Build text extraction as a dedicated module with multiple strategies: direct DOM text, iframe traversal, dynamic content waiting, PDF.js for embedded PDFs
- Implement a "readability" extraction layer (similar to Mozilla's Readability.js) that strips boilerplate and extracts the main content
- Add a manual text selection fallback: let users select/paste the ToS text if auto-extraction fails
- Detect and communicate extraction confidence: "We extracted 3,200 words. Does this look complete?"
- Handle SPA routing: watch for DOM mutations after initial page load

**Warning signs:**
- Extension works on simple HTML pages but shows "no content found" on real corporate sites
- Extracted text contains navigation menus, footers, and cookie banners mixed with ToS content
- Analysis results are nonsensical because the input text was corrupted or incomplete

**Phase to address:**
Phase 1 (Foundation) -- text extraction is the input pipeline and must be robust before any LLM work begins.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Hardcoding a single LLM model | Faster initial development | Locked into one model as better options emerge; can't adapt to user hardware | MVP only; abstract the model interface from day one |
| Using `innerText` for extraction | Simple, works on basic pages | Misses dynamically loaded content, iframe content, formatted structure | Never for production; use a proper extraction pipeline |
| Skipping the cloud fallback | Less code, simpler architecture | Excludes 35%+ of users who can't run local LLM | MVP if targeting only WebGPU users; plan the interface early |
| Fixed-size text chunking | Easy to implement | Splits clauses mid-sentence, loses context across chunks, misses multi-paragraph clauses | Acceptable for prototype; replace with semantic chunking before release |
| Single manifest for Chrome+Firefox | One codebase | Firefox and Chrome diverge on WebGPU, side panel API, offscreen documents; bugs pile up | Never; use a build step to generate platform-specific manifests from a shared base |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| WebLLM in extension | Importing WebLLM directly in service worker | Use `ServiceWorkerMLCEngineHandler` in the service worker, `CreateServiceWorkerMLCEngine` as the client proxy. Run heavy computation in offscreen document or Web Worker |
| Chrome Side Panel API | Treating it like a regular popup | Side panel has its own lifecycle, can be open while navigating pages, must handle page context changes. Use `chrome.sidePanel.setOptions()` per-tab |
| Chrome Prompt API (Gemini Nano) | Assuming universal availability | Requires Chrome 127+, 4GB+ VRAM (or 16GB RAM for CPU mode in Chrome 140+), 22GB free disk space, and explicit model download. Must feature-detect with `self.ai?.languageModel?.capabilities()` |
| Cross-browser messaging | Using Chrome-specific `chrome.runtime` everywhere | Use the WebExtensions `browser.runtime` polyfill or abstract messaging behind a compatibility layer |
| IndexedDB for model cache | Storing model as single blob | Chunk the model into smaller pieces for IndexedDB storage; browsers may reject very large single writes. Handle quota exceeded errors |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Loading model on every analysis | 40-60 second delay each time | Keep model loaded in service worker/offscreen document; use `ServiceWorkerMLCEngine` for persistence | Every single use after first |
| Running inference on main thread | Page freezes, browser "not responding" dialog | Always run inference in Web Worker or offscreen document; never in content script | Documents longer than ~500 words |
| Synchronous DOM manipulation for highlights | Page jank, scroll stutter, layout thrashing | Batch DOM changes, use `requestAnimationFrame`, consider virtual highlighting with CSS-only approach | Pages with 50+ clauses to highlight |
| Not streaming LLM output | User sees nothing for 30+ seconds, assumes crash | Use WebLLM's streaming API to show results incrementally as they generate | Any document taking >5 seconds |
| Eager model download at install | Bandwidth spike, storage warning, user panic | Download model only when user first triggers analysis, with explicit consent and progress UI | Always; this is the default bad path |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Requesting `<all_urls>` permission | Chrome Web Store rejection; users alarmed by broad permissions | Use `activeTab` permission with manual trigger, or narrow `matches` patterns for known ToS URL patterns. Request optional permissions dynamically |
| Sending page content to cloud API without consent | Violates the core privacy promise; ToS pages may contain user-specific information | Default to local-only; require explicit opt-in for cloud with clear disclosure of what data leaves the browser |
| Storing analysis results with PII | ToS pages on account settings may contain usernames, emails | Strip or never store raw page content; only store analysis results (scores, flagged clause types, not clause text) |
| Loading model weights from untrusted CDN | Supply chain attack; malicious model weights | Pin model checksums, verify integrity after download, use official MLC-AI model registry |
| Extension permissions creep | Each new feature requests more permissions; users lose trust | Plan final permission set upfront; avoid adding permissions in updates (triggers re-consent flow that causes uninstalls) |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Showing raw LLM output as analysis | Confusing, inconsistent formatting, legal jargon rephrased into more jargon | Parse LLM output into structured categories (data risks, rights given up, unusual clauses) with consistent UI |
| Letter grade without explanation | Users don't trust an opaque score; "Why is this a C?" | Show grade breakdown by category with the specific clauses that contributed to each sub-score |
| Auto-triggering on every page load | Performance hit on every navigation; false positive ToS detection on non-ToS pages | Use lightweight heuristic for auto-detect (URL patterns, page title keywords) but always allow manual trigger; never run full LLM inference without user intent |
| No progress indication during analysis | Users click button, nothing happens for 60 seconds, assume it's broken | Show multi-stage progress: "Extracting text... Analyzing section 3 of 7... Generating summary..." |
| Overwhelming users with every finding | Wall of highlighted text; information overload | Prioritize by severity; show top 3-5 critical findings first, let users expand for full details |

## "Looks Done But Isn't" Checklist

- [ ] **Text extraction:** Often missing dynamically-loaded content -- verify by testing on React/Angular SPA ToS pages (e.g., Netflix, Airbnb)
- [ ] **Highlight positioning:** Often breaks on page resize or scroll -- verify highlights stay anchored to correct text after window resize and scroll
- [ ] **Model persistence:** Often re-downloads model after browser restart -- verify model loads from IndexedDB cache after full browser restart
- [ ] **Cross-browser support:** Often tested only on Chrome -- verify Firefox extension loads, runs, and renders identically (especially WebGPU path)
- [ ] **Long document handling:** Often tested on short samples only -- verify analysis completes on a 10,000+ word ToS (Apple, Meta, Google)
- [ ] **Offline analysis:** Often assumes network for model -- verify cached model works in airplane mode
- [ ] **Multiple tabs:** Often breaks when user analyzes ToS in two tabs simultaneously -- verify concurrent analysis doesn't crash or cross-contaminate results
- [ ] **Extension update:** Often loses cached model on extension update -- verify model cache survives extension version bump

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Service worker architecture wrong | HIGH | Requires rewrite of background processing; move to offscreen document pattern; re-test all message passing |
| Context window overflow | MEDIUM | Add chunking layer between extraction and inference; adjust prompt templates; re-validate accuracy |
| CSS conflicts on pages | LOW | Switch to Shadow DOM encapsulation; refactor CSS classes; incremental fix per-site |
| Hallucinated analysis results | MEDIUM | Add verification pass; implement source-linking; adjust prompts; re-evaluate model choice |
| Model download UX | LOW | Add progress UI, consent flow, and fallback path; mostly UI work |
| Broad permissions causing store rejection | MEDIUM | Refactor to use `activeTab` and optional permissions; may require architecture changes to content script injection |
| Text extraction failures | MEDIUM | Add Readability.js layer; implement manual fallback; handle edge cases incrementally |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Service worker lifecycle kills LLM | Phase 1: Foundation | LLM inference completes on a 10,000-word document without service worker termination |
| Context window overflow | Phase 2: LLM Integration | All 10 test ToS documents analyzed with full coverage (no missed sections) |
| WebGPU compatibility gaps | Phase 1: Foundation | Hardware detection works; graceful fallback message shown on non-WebGPU browser |
| LLM hallucinations | Phase 2: LLM Integration | Each flagged clause links to source text; verification pass catches >90% of hallucinated claims |
| Model download UX | Phase 2: LLM Integration | First-run experience shows size, progress, ETA; user can cancel and use cloud fallback |
| CSS conflicts with host pages | Phase 3: UI/Highlighting | Inline highlights render correctly on 20+ diverse ToS pages without breaking layout |
| Inconsistent ToS page structure | Phase 1: Foundation | Text extraction succeeds on SPA pages, iframe-embedded content, and accordion-hidden sections |
| Permission over-requesting | Phase 1: Foundation | Extension uses `activeTab` + optional permissions; passes Chrome Web Store review |
| No progress indication | Phase 3: UI | Multi-stage progress shown during analysis; user never sees a blank screen for >3 seconds |
| Hallucinated risk scores | Phase 2: LLM Integration | Score breakdown shows contributing clauses; re-runs produce consistent (+/- 1 grade) results |

## Sources

- [WebGPU bugs holding back browser AI](https://medium.com/@marcelo.emmerich/webgpu-bugs-are-holding-back-the-browser-ai-revolution-27d5f8c1dfca) -- MEDIUM confidence, single source but detailed technical analysis
- [Chrome Manifest V3 service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) -- HIGH confidence, official Chrome documentation
- [Chrome offscreen documents API](https://developer.chrome.com/docs/extensions/reference/api/offscreen) -- HIGH confidence, official Chrome documentation
- [WebLLM Chrome extension integration](https://deepwiki.com/mlc-ai/web-llm/3.3-chrome-extension-integration) -- MEDIUM confidence, community documentation of official API
- [WebextLLM GitHub](https://github.com/idosal/WebextLLM) -- MEDIUM confidence, proof-of-concept project with real deployment learnings
- [Terminators: ToS Parsing and Auditing Agents (arXiv 2505.11672)](https://arxiv.org/html/2505.11672v1) -- HIGH confidence, peer-reviewed research on LLM-based ToS analysis
- [Chrome Prompt API documentation](https://developer.chrome.com/docs/ai/prompt-api) -- HIGH confidence, official Chrome documentation
- [Content scripts documentation](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) -- HIGH confidence, official Chrome documentation
- [Chrome extension CSS isolation techniques](https://medium.com/@liviazhang/chrome-extension-how-to-completely-separate-your-content-scripts-css-from-websites-css-f379482be91a) -- MEDIUM confidence, practitioner experience
- [LLM chunking strategies](https://www.pinecone.io/learn/chunking-strategies/) -- HIGH confidence, established ML engineering practice
- [Context window overflow management](https://redis.io/blog/context-window-overflow/) -- MEDIUM confidence, general LLM engineering guidance

---
*Pitfalls research for: Browser extension with in-browser LLM for ToS analysis*
*Researched: 2026-03-08*
