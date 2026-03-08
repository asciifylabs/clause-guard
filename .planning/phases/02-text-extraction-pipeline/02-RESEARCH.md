# Phase 2: Text Extraction Pipeline - Research

**Researched:** 2026-03-08
**Domain:** Content script page detection, HTML text extraction, extension messaging
**Confidence:** HIGH

## Summary

Phase 2 requires three capabilities: (1) detecting when the user visits a ToS or Privacy Policy page, (2) extracting clean text from varied HTML structures, and (3) passing the result to the background service worker. Mozilla's `@mozilla/readability` is the standard library for article text extraction -- it is the same algorithm behind Firefox Reader View and handles the vast majority of real-world HTML structures. Detection is best done with a layered heuristic approach: URL pattern matching first (cheapest), then page title and heading checks, then content-body keyword density as a final signal. Multi-page/tabbed ToS handling requires detecting internal navigation links and aggregating text from tab panels or linked sub-pages.

The existing project already has a typed message bus (`@webext-core/messaging` with a `ProtocolMap`) and a content script shell ready to be extended. The content script runs on all URLs (`*://*/*`), performs lightweight detection, and only performs full extraction when a ToS/PP page is identified.

**Primary recommendation:** Use `@mozilla/readability` for text extraction, implement a three-tier detection heuristic (URL > title/headings > content signals), and extend the existing typed message bus with new message types for detection results and extracted text.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None -- all decisions are at Claude's discretion.

### Claude's Discretion
- ToS/Privacy Policy detection heuristics (URL patterns, title keywords, content signals)
- How to surface the "offer to analyze" prompt to the user (badge, notification, auto-open panel)
- Readability integration approach and text cleaning pipeline
- Multi-page/tabbed document handling strategy
- Text chunking and section boundary detection
- Message format for passing extracted text to service worker
- Content script injection timing and lifecycle

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DET-01 | Extension auto-detects ToS/Privacy Policy pages and offers to analyze | Three-tier detection heuristic (URL patterns, title/heading keywords, content signals) + badge icon notification |
| DET-03 | Extension extracts readable text from varied HTML structures | @mozilla/readability with document.cloneNode(true) pattern, producing clean textContent and structured sections |
| DET-04 | Extension handles multi-page/tabbed ToS documents | Tab panel detection via DOM queries + linked sub-page discovery via anchor analysis |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @mozilla/readability | ^0.5.0 | Extract clean article text from HTML | Powers Firefox Reader View; battle-tested on millions of pages; handles varied HTML structures |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @webext-core/messaging | ^1.4.0 (existing) | Typed message passing between content script and background | Already installed; extend ProtocolMap with new message types |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| @mozilla/readability | Custom DOM traversal | Readability handles edge cases (ads, navigation, footers) that custom code would miss |
| @mozilla/readability | Turndown (HTML-to-Markdown) | Turndown preserves formatting but doesn't identify the main content body; Readability does both extraction and cleaning |
| URL pattern detection | ML classifier | Overkill for v1; URL + title + content heuristics cover 95%+ of real ToS pages |

**Installation:**
```bash
pnpm add @mozilla/readability
```

Note: `@mozilla/readability` ships with TypeScript declarations (`index.d.ts`).

## Architecture Patterns

### Recommended Project Structure
```
src/
  entrypoints/
    content.ts            # Detection logic + extraction orchestration
  utils/
    messaging.ts          # Extended ProtocolMap (existing file)
    detection.ts          # ToS/PP page detection heuristics
    extractor.ts          # Readability wrapper + text cleaning
    multi-page.ts         # Multi-page/tabbed document handling
  types/
    extraction.ts         # Shared types for extracted content
```

### Pattern 1: Three-Tier Detection Heuristic
**What:** Detect ToS/Privacy Policy pages using layered signals, cheapest first.
**When to use:** On every page load in the content script.
**Example:**
```typescript
// Tier 1: URL pattern matching (cheapest, runs first)
const URL_PATTERNS = [
  /\/terms[-_]?(of[-_]?(service|use))?/i,
  /\/tos\b/i,
  /\/privacy[-_]?(policy)?/i,
  /\/legal[-_]?(notice|terms)?/i,
  /\/terms[-_]?and[-_]?conditions/i,
  /\/data[-_]?protection/i,
  /\/cookie[-_]?policy/i,
  /\/eula\b/i,
  /\/acceptable[-_]?use/i,
  /\/user[-_]?agreement/i,
];

// Tier 2: Page title / heading keywords
const TITLE_KEYWORDS = [
  'terms of service', 'terms of use', 'terms and conditions',
  'privacy policy', 'data protection', 'cookie policy',
  'user agreement', 'end user license', 'acceptable use',
  'legal notice',
];

// Tier 3: Content body keyword density (most expensive, last resort)
// Check if body text contains legal boilerplate phrases
const CONTENT_SIGNALS = [
  'hereby agree', 'by using this', 'we may collect',
  'personal data', 'third party', 'intellectual property',
  'indemnify', 'limitation of liability', 'governing law',
  'arbitration', 'class action waiver',
];

interface DetectionResult {
  isToSPage: boolean;
  confidence: 'high' | 'medium' | 'low';
  pageType: 'tos' | 'privacy' | 'legal' | 'unknown';
  signals: string[];  // Which signals triggered
}
```

### Pattern 2: Readability Extraction in Content Script
**What:** Clone the document and run Readability to extract clean text.
**When to use:** After detection confirms a ToS/PP page (or user manually triggers).
**Example:**
```typescript
// Source: https://github.com/mozilla/readability
import { Readability } from '@mozilla/readability';

interface ExtractedContent {
  title: string;
  textContent: string;       // Clean text, no HTML
  htmlContent: string;        // Cleaned HTML (for highlighting later)
  excerpt: string;
  byline: string | null;
  length: number;             // Character count
  sections: TextSection[];    // Structured sections
  sourceUrl: string;
  extractedAt: number;        // Timestamp
}

interface TextSection {
  heading: string;
  content: string;
  index: number;
}

function extractContent(doc: Document, url: string): ExtractedContent | null {
  // CRITICAL: Clone before parsing -- Readability mutates the DOM
  const clone = doc.cloneNode(true) as Document;

  const reader = new Readability(clone, {
    charThreshold: 200,  // Lower than default 500 for shorter ToS pages
  });

  const article = reader.parse();
  if (!article) return null;

  return {
    title: article.title,
    textContent: article.textContent,
    htmlContent: article.content,
    excerpt: article.excerpt ?? '',
    byline: article.byline,
    length: article.length,
    sections: splitIntoSections(article.content),
    sourceUrl: url,
    extractedAt: Date.now(),
  };
}
```

### Pattern 3: Section Splitting from Extracted HTML
**What:** Parse the cleaned HTML into heading-based sections for LLM consumption.
**When to use:** After Readability produces cleaned content.
**Example:**
```typescript
function splitIntoSections(htmlContent: string): TextSection[] {
  const container = document.createElement('div');
  container.innerHTML = htmlContent;

  const sections: TextSection[] = [];
  let currentHeading = 'Introduction';
  let currentContent = '';
  let index = 0;

  for (const node of container.childNodes) {
    if (node instanceof HTMLElement && /^H[1-6]$/.test(node.tagName)) {
      // Save previous section
      if (currentContent.trim()) {
        sections.push({ heading: currentHeading, content: currentContent.trim(), index: index++ });
      }
      currentHeading = node.textContent?.trim() ?? 'Untitled';
      currentContent = '';
    } else {
      currentContent += (node as HTMLElement).textContent ?? node.textContent ?? '';
      currentContent += '\n';
    }
  }

  // Final section
  if (currentContent.trim()) {
    sections.push({ heading: currentHeading, content: currentContent.trim(), index: index });
  }

  return sections;
}
```

### Pattern 4: Badge-Based User Notification
**What:** Signal detection to the user via the extension badge icon, rather than intrusive popups.
**When to use:** When a ToS/PP page is detected.
**Why badge:** Non-intrusive, standard extension UX pattern, doesn't require extra permissions.
```typescript
// Content script sends detection result to background
await sendMessage('tosDetected', {
  pageType: 'tos',
  confidence: 'high',
  url: window.location.href,
});

// Background sets badge on the tab
onMessage('tosDetected', async ({ data, sender }) => {
  if (!sender.tab?.id) return;
  await chrome.action.setBadgeText({ text: '!', tabId: sender.tab.id });
  await chrome.action.setBadgeBackgroundColor({ color: '#e53e3e', tabId: sender.tab.id });
  // Could also auto-open side panel in later phases
});
```

### Pattern 5: Extended Message Protocol
**What:** Add new message types to the existing ProtocolMap.
**When to use:** Phase 2 implementation.
```typescript
interface ProtocolMap {
  // Phase 1 (existing)
  getOffscreenStatus(data: void): { ready: boolean };

  // Phase 2: Detection
  tosDetected(data: DetectionNotification): void;

  // Phase 2: Extraction
  extractPageContent(data: void): ExtractedContent | null;
  pageContentExtracted(data: ExtractedContent): void;
}

interface DetectionNotification {
  pageType: 'tos' | 'privacy' | 'legal';
  confidence: 'high' | 'medium' | 'low';
  url: string;
  signals: string[];
}
```

### Anti-Patterns to Avoid
- **Running Readability without cloning:** Readability mutates the DOM. Always `document.cloneNode(true)` first.
- **Over-broad content script matching with heavy logic:** The content script runs on every page. Keep detection Tier 1 (URL check) very cheap; only run expensive checks if Tier 1 is inconclusive.
- **Sending entire HTML to background:** Background service workers have limited memory. Extract text in the content script, send only clean text and metadata.
- **Blocking page load with detection:** Use `runAt: 'document_idle'` to ensure detection runs after the page has finished loading, avoiding user-visible delays.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Article text extraction | Custom DOM walker that strips nav/footer/ads | @mozilla/readability | Handles thousands of edge cases (ad containers, social widgets, navigation bars, cookie banners); maintained by Mozilla |
| Typed extension messaging | Raw chrome.runtime.sendMessage with manual serialization | @webext-core/messaging (already installed) | Type-safe, handles response promises, works cross-browser |
| HTML sanitization | Manual tag stripping | Readability's built-in cleaning + DOMPurify if needed for display | Script injection risk with untrusted page content |

**Key insight:** Text extraction from arbitrary HTML is a deceptively hard problem. Readability has years of heuristic tuning across millions of web pages. Any custom solution will fail on edge cases that Readability handles (lazy-loaded content, nested article containers, pagination markers, etc.).

## Common Pitfalls

### Pitfall 1: Readability Mutates the DOM
**What goes wrong:** Page layout breaks because Readability removes elements from the live document.
**Why it happens:** Readability's algorithm strips non-content nodes to identify the article body.
**How to avoid:** Always pass `document.cloneNode(true)` to the Readability constructor.
**Warning signs:** Page visually changes after extraction runs.

### Pitfall 2: charThreshold Too High for Legal Pages
**What goes wrong:** Readability returns `null` for shorter ToS pages or single-section policies.
**Why it happens:** Default `charThreshold` is 500; some ToS pages have content distributed across tabs or are legitimately short.
**How to avoid:** Set `charThreshold: 200` or lower. Always handle the `null` return case.
**Warning signs:** Extraction works on long pages but silently fails on shorter ones.

### Pitfall 3: Content Script Running Before DOM Ready
**What goes wrong:** Detection finds no content because the page hasn't rendered yet.
**Why it happens:** Content script runs at `document_start` or `document_end` before dynamic content loads.
**How to avoid:** Use `runAt: 'document_idle'` in WXT's `defineContentScript`. This guarantees DOM is complete.
**Warning signs:** Detection works on simple static pages but fails on SPAs or dynamically-loaded content.

### Pitfall 4: Missing Tab ID in Badge API
**What goes wrong:** Badge shows on all tabs instead of just the detected ToS tab.
**Why it happens:** `chrome.action.setBadgeText()` without `tabId` sets badge globally.
**How to avoid:** Always pass `tabId` from `sender.tab.id` in the message handler.
**Warning signs:** Badge appears even when navigating to non-ToS pages.

### Pitfall 5: Multi-Page ToS Detection Missing Content
**What goes wrong:** Only the first page/tab of a multi-section ToS is extracted.
**Why it happens:** Many ToS pages use JavaScript tabs, accordions, or linked sub-pages that Readability doesn't traverse.
**How to avoid:** Before running Readability, expand collapsed sections (click hidden tabs/accordions) and detect internal navigation links pointing to sub-pages of the same document.
**Warning signs:** Extracted text is suspiciously short compared to what's visible on the page.

### Pitfall 6: Message Size Limits
**What goes wrong:** Large ToS documents fail to pass through the message bus.
**Why it happens:** Chrome's `runtime.sendMessage` has a soft limit around 64MB, but large payloads cause performance issues well before that.
**How to avoid:** For very large documents, consider chunking the message or storing in `chrome.storage.session` and passing a reference key.
**Warning signs:** Message callbacks timeout or extension becomes sluggish after extraction.

## Code Examples

### WXT Content Script with Detection and Extraction
```typescript
// src/entrypoints/content.ts
import { sendMessage } from '@/utils/messaging';
import { detectToSPage } from '@/utils/detection';
import { extractContent } from '@/utils/extractor';

export default defineContentScript({
  matches: ['*://*/*'],
  runAt: 'document_idle',

  async main() {
    // Step 1: Run detection
    const detection = detectToSPage(window.location.href, document);
    if (!detection.isToSPage) return;

    // Step 2: Notify background (sets badge)
    await sendMessage('tosDetected', {
      pageType: detection.pageType,
      confidence: detection.confidence,
      url: window.location.href,
      signals: detection.signals,
    });

    // Step 3: Listen for extraction request (user clicks badge/panel)
    // Or auto-extract if confidence is high
    if (detection.confidence === 'high') {
      const content = extractContent(document, window.location.href);
      if (content) {
        await sendMessage('pageContentExtracted', content);
      }
    }
  },
});
```

### Handling Tabbed/Accordion ToS Content
```typescript
// src/utils/multi-page.ts

/**
 * Expand collapsed sections before extraction.
 * Many ToS pages hide content behind tabs/accordions.
 */
function expandCollapsedSections(doc: Document): void {
  // Expand <details> elements
  doc.querySelectorAll('details:not([open])').forEach(el => {
    el.setAttribute('open', '');
  });

  // Click common tab selectors to reveal content
  // (content will be in the DOM but hidden via CSS)
  const hiddenPanels = doc.querySelectorAll(
    '[role="tabpanel"][hidden], .tab-pane:not(.active), [aria-hidden="true"]'
  );
  hiddenPanels.forEach(panel => {
    if (panel instanceof HTMLElement) {
      panel.removeAttribute('hidden');
      panel.removeAttribute('aria-hidden');
      panel.style.display = '';
      panel.classList.add('active');
    }
  });
}

/**
 * Detect linked sub-pages that are part of the same ToS.
 * Returns URLs of related pages to extract from.
 */
function findLinkedSubPages(doc: Document, currentUrl: string): string[] {
  const currentOrigin = new URL(currentUrl).origin;
  const currentPath = new URL(currentUrl).pathname;
  const links = doc.querySelectorAll('a[href]');
  const subPages: string[] = [];

  for (const link of links) {
    const href = (link as HTMLAnchorElement).href;
    try {
      const url = new URL(href);
      // Same origin, similar path structure, looks like a ToS sub-page
      if (
        url.origin === currentOrigin &&
        url.pathname !== currentPath &&
        url.pathname.startsWith(currentPath.replace(/\/[^/]*$/, '/'))
      ) {
        subPages.push(href);
      }
    } catch {
      // Invalid URL, skip
    }
  }

  return [...new Set(subPages)];
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| innerText / textContent on body | Readability.js article extraction | Stable since 2015+ | Dramatically cleaner output, strips nav/ads/footers |
| Manifest V2 background pages | Manifest V3 service workers + content scripts | 2023+ | Content scripts do more local work; send results to background |
| Synchronous content script injection | WXT defineContentScript with runAt control | WXT 0.x | Cleaner lifecycle management; guaranteed DOM ready with document_idle |

**Deprecated/outdated:**
- `innerText` scraping: Produces noisy output including navigation, ads, cookie banners
- Background page processing of raw HTML: Manifest V3 service workers have no DOM access; extraction must happen in content script

## Open Questions

1. **How aggressive should auto-extraction be?**
   - What we know: High-confidence detections (URL match) are reliable enough to auto-extract.
   - What's unclear: Whether to auto-extract on medium/low confidence or wait for user confirmation.
   - Recommendation: Auto-extract on high confidence; for medium/low, set badge only and wait for user click.

2. **Sub-page extraction across navigation**
   - What we know: Some ToS span multiple linked pages. Content scripts can detect links.
   - What's unclear: How to extract from linked pages without navigating the user away.
   - Recommendation: For v1, detect linked sub-pages and note them in the extraction result. Fetching sub-page content via `fetch()` from the content script is possible (same-origin) but adds complexity. Defer cross-page aggregation if it proves too complex for v1.

3. **SPA / dynamically loaded ToS pages**
   - What we know: Some sites load ToS content via client-side routing or AJAX.
   - What's unclear: Whether `document_idle` is sufficient or if we need MutationObserver fallback.
   - Recommendation: Start with `document_idle`. If SPA detection proves problematic, add a lightweight MutationObserver that re-checks detection when significant DOM changes occur.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 3.x with WxtVitest plugin |
| Config file | vitest.config.ts |
| Quick run command | `pnpm test` |
| Full suite command | `pnpm test` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DET-01 | URL pattern detection matches known ToS URLs | unit | `pnpm vitest run tests/detection.test.ts -t "URL patterns"` | No -- Wave 0 |
| DET-01 | Title/heading keyword detection | unit | `pnpm vitest run tests/detection.test.ts -t "title keywords"` | No -- Wave 0 |
| DET-01 | Content signal detection | unit | `pnpm vitest run tests/detection.test.ts -t "content signals"` | No -- Wave 0 |
| DET-01 | Badge notification on detection | unit | `pnpm vitest run tests/detection.test.ts -t "badge"` | No -- Wave 0 |
| DET-03 | Readability extraction produces clean textContent | unit | `pnpm vitest run tests/extractor.test.ts -t "extraction"` | No -- Wave 0 |
| DET-03 | Section splitting from extracted HTML | unit | `pnpm vitest run tests/extractor.test.ts -t "sections"` | No -- Wave 0 |
| DET-03 | Handles null return from Readability | unit | `pnpm vitest run tests/extractor.test.ts -t "null"` | No -- Wave 0 |
| DET-04 | Expands collapsed details/accordion elements | unit | `pnpm vitest run tests/multi-page.test.ts -t "expand"` | No -- Wave 0 |
| DET-04 | Detects linked sub-pages | unit | `pnpm vitest run tests/multi-page.test.ts -t "sub-pages"` | No -- Wave 0 |

### Sampling Rate
- **Per task commit:** `pnpm test`
- **Per wave merge:** `pnpm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/detection.test.ts` -- covers DET-01 (URL pattern, title, content detection)
- [ ] `tests/extractor.test.ts` -- covers DET-03 (Readability extraction, section splitting)
- [ ] `tests/multi-page.test.ts` -- covers DET-04 (collapsed sections, linked sub-pages)
- [ ] Install: `pnpm add @mozilla/readability` -- dependency needed for extraction

Note: Tests will need to mock the DOM (Readability expects a Document object). Vitest runs in Node by default; use `jsdom` or `happy-dom` environment for DOM-dependent tests. The WxtVitest plugin may handle this, but verify by checking if `document` is available in test context. If not, set `environment: 'jsdom'` in vitest config or per-file with `// @vitest-environment jsdom`.

## Sources

### Primary (HIGH confidence)
- [mozilla/readability GitHub](https://github.com/mozilla/readability) - API, constructor options, parse() return values, document cloning requirement
- [@webext-core/messaging docs](https://webext-core.aklinker1.io/messaging/installation) - Protocol map pattern, sendMessage/onMessage API
- [WXT Content Scripts guide](https://wxt.dev/guide/essentials/content-scripts.html) - defineContentScript options, runAt, matches, registration modes

### Secondary (MEDIUM confidence)
- [ai-privacy-policy-analyzer (GitHub)](https://github.com/zahidaz/ai-privacy-policy-analyzer) - URL pattern regex for privacy/ToS page detection, verified against real-world testing
- [Chrome content scripts docs](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) - document_idle behavior guarantees

### Tertiary (LOW confidence)
- Multi-page/tabbed ToS handling strategy is based on general web scraping patterns and DOM API knowledge; no authoritative source specific to ToS multi-page extraction was found. The approach is sound but may need refinement based on real-world ToS page structures.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - @mozilla/readability is the de facto standard, well documented, TypeScript support included
- Architecture: HIGH - Pattern follows established WXT content script conventions and existing project patterns
- Detection heuristics: MEDIUM - URL patterns are well-established; content signal approach is common but thresholds will need tuning
- Multi-page handling: MEDIUM - Approach is logical but untested against real-world multi-page ToS structures
- Pitfalls: HIGH - Based on documented Readability behavior (DOM mutation, charThreshold) and known extension development patterns

**Research date:** 2026-03-08
**Valid until:** 2026-04-07 (stable libraries, 30-day validity)
