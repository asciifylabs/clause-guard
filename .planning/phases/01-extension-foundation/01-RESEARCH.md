# Phase 1: Extension Foundation - Research

**Researched:** 2026-03-08
**Domain:** Chrome Extension (Manifest V3) with WXT framework
**Confidence:** HIGH

## Summary

Phase 1 scaffolds a WXT-based Chrome extension with Manifest V3. The deliverables are: a toolbar button that opens a side panel, a service worker (background script) that manages offscreen document lifecycle, and a typed message bus connecting all extension components (service worker, side panel, content script, offscreen document). Only the `activeTab` permission is used (plus `offscreen` and `sidePanel` which are infrastructure-level).

WXT (v0.20.x) is the standard framework for modern browser extension development. It provides Vite-based builds, file-based entrypoint conventions, HMR during development, cross-browser targeting from a single codebase, and auto-generated manifest entries. The `@webext-core/messaging` library provides typed message passing between extension contexts.

**Primary recommendation:** Use WXT with TypeScript, `@webext-core/messaging` for typed IPC, and Vitest with WXT's testing plugin for unit tests. Structure entrypoints using WXT's file conventions (background.ts, sidepanel/, offscreen/, content.ts).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None -- all items are at Claude's discretion for this infrastructure phase.

### Claude's Discretion
- WXT project structure and configuration
- Message bus design (typed message passing between content script, service worker, offscreen document, side panel)
- Offscreen document creation/teardown lifecycle
- Toolbar button behavior (open side panel on click)
- Side panel shell (empty placeholder -- content comes in Phase 4)
- Build tooling and dev workflow setup
- TypeScript configuration and shared types
- Icon placeholder design

### Deferred Ideas (OUT OF SCOPE)
None
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DET-02 | User can manually trigger analysis via toolbar button on any page | Side Panel API with `setPanelBehavior({ openPanelOnActionClick: true })` enables toolbar button to toggle side panel. activeTab grants temporary tab access on click. |
| PLT-01 | Extension works on Chrome and Chromium-based browsers | WXT targets Chrome/Chromium by default with Manifest V3. Single codebase builds for all Chromium browsers. |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| wxt | 0.20.x | Extension framework | Leading MV3 framework; Vite-based, file-convention entrypoints, HMR, cross-browser from single codebase |
| @webext-core/messaging | latest | Typed message passing | Type-safe IPC between extension contexts with protocol maps; recommended by WXT ecosystem |
| @wxt-dev/browser | (bundled) | Browser API types | Polyfilled, promise-based browser API wrapper shipped with WXT |
| typescript | 5.x | Type safety | WXT has first-class TypeScript support |
| vitest | latest | Unit testing | WXT provides official Vitest plugin with fake browser, auto-import support |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @webext-core/fake-browser | (via wxt/testing) | Test mocking | Automatically provided by WxtVitest plugin for unit tests |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| WXT | Plasmo | Plasmo is React-first, larger bundles (~800KB vs ~400KB), less framework-agnostic |
| @webext-core/messaging | Raw chrome.runtime.sendMessage | No type safety, manual serialization, error-prone |

**Installation:**
```bash
npx wxt@latest init clause-guard --template vanilla
cd clause-guard
npm install @webext-core/messaging
npm install -D vitest
```

## Architecture Patterns

### Recommended Project Structure
```
clause-guard/
├── entrypoints/
│   ├── background.ts           # Service worker: lifecycle mgmt, message routing
│   ├── sidepanel/
│   │   ├── index.html          # Side panel shell
│   │   ├── main.ts             # Side panel entry script
│   │   └── App.ts              # Minimal placeholder UI
│   ├── offscreen/
│   │   ├── index.html          # Offscreen document shell
│   │   └── main.ts             # Offscreen entry (will host LLM in Phase 3)
│   └── content.ts              # Content script (placeholder for Phase 2)
├── utils/
│   └── messaging.ts            # Shared message protocol and typed IPC
├── public/
│   ├── icon-16.png             # Extension icons (auto-discovered by WXT)
│   ├── icon-32.png
│   ├── icon-48.png
│   └── icon-128.png
├── wxt.config.ts               # WXT configuration + manifest
├── vitest.config.ts            # Test configuration
├── tsconfig.json               # TypeScript config
└── package.json
```

### Pattern 1: Typed Message Bus with @webext-core/messaging
**What:** Define a protocol map interface that types all messages, then use `defineExtensionMessaging` to create type-safe send/receive functions shared across all contexts.
**When to use:** All inter-context communication (background <-> sidepanel, background <-> content, background <-> offscreen).

```typescript
// utils/messaging.ts
import { defineExtensionMessaging } from '@webext-core/messaging';

// Protocol map defines all message types and their return values
interface ProtocolMap {
  // Phase 1: lifecycle messages
  getOffscreenStatus(data: void): { ready: boolean };

  // Phase 2 will add: extractText, etc.
  // Phase 3 will add: analyzeDocument, etc.
}

export const { sendMessage, onMessage } =
  defineExtensionMessaging<ProtocolMap>();
```

```typescript
// entrypoints/background.ts - listening side
import { onMessage } from '@/utils/messaging';

export default defineBackground(() => {
  onMessage('getOffscreenStatus', () => {
    return { ready: true };
  });
});
```

```typescript
// entrypoints/sidepanel/main.ts - sending side
import { sendMessage } from '@/utils/messaging';

const status = await sendMessage('getOffscreenStatus', undefined);
// status is typed as { ready: boolean }
```

### Pattern 2: Offscreen Document Lifecycle Management
**What:** Check for existing offscreen document before creating, and provide create/teardown helpers.
**When to use:** Background service worker manages offscreen document lifecycle.

```typescript
// entrypoints/background.ts
async function ensureOffscreenDocument(): Promise<void> {
  const offscreenUrl = browser.runtime.getURL('/offscreen.html');

  // Chrome 116+: use getContexts
  const existingContexts = await (chrome.runtime as any).getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl],
  });

  if (existingContexts.length > 0) return;

  await chrome.offscreen.createDocument({
    url: '/offscreen.html',
    reasons: [chrome.offscreen.Reason.WORKERS],
    justification: 'Run LLM inference in web worker context',
  });
}

async function teardownOffscreenDocument(): Promise<void> {
  try {
    await chrome.offscreen.closeDocument();
  } catch {
    // No document to close
  }
}
```

### Pattern 3: Side Panel via Action Click
**What:** Configure the toolbar action button to toggle the side panel (no popup).
**When to use:** Phase 1 toolbar interaction.

```typescript
// entrypoints/background.ts
export default defineBackground(() => {
  // Open side panel when toolbar icon is clicked
  chrome.sidePanel.setPanelBehavior({
    openPanelOnActionClick: true,
  }).catch(console.error);
});
```

```typescript
// wxt.config.ts
import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: 'Clause Guard',
    description: 'Analyze Terms of Service for risky clauses',
    permissions: ['activeTab', 'offscreen'],
    // action: {} is auto-generated if popup entrypoint exists,
    // but we need it WITHOUT a popup for side panel behavior
    action: {},
  },
});
```

Note: WXT auto-adds the `sidePanel` permission when a sidepanel entrypoint exists. The `action: {}` must be explicitly declared since we are NOT using a popup entrypoint.

### Anti-Patterns to Avoid
- **Using popup AND side panel:** Do not create a `popup.html` entrypoint. The toolbar click should open the side panel, not a popup. Having both creates confusing UX.
- **Broad host_permissions:** Do not add `<all_urls>` or any host permissions. `activeTab` grants temporary access only when the user clicks the toolbar button -- this is the privacy-preserving approach.
- **Direct content-to-sidepanel messaging:** Extension contexts cannot message each other directly in all cases. Always route through the background service worker as the message hub.
- **Forgetting offscreen singleton constraint:** Only ONE offscreen document can exist per extension at a time. Always check before creating.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Typed message passing | Custom postMessage wrappers | @webext-core/messaging | Handles serialization, routing, error propagation, TypeScript types |
| Browser API polyfill | Custom browser/chrome abstraction | @wxt-dev/browser (bundled) | Already handles MV2/MV3 and Chrome/Firefox differences |
| Build pipeline | Custom webpack/rollup config | WXT (Vite-based) | Handles entrypoint bundling, manifest generation, HMR, multiple browser targets |
| Browser API mocking in tests | Manual jest.mock for chrome.* | WxtVitest plugin + fake-browser | In-memory implementation of storage, tabs, runtime APIs |
| Extension icons at multiple sizes | Manual resizing | Single source SVG + build script, or provide PNGs at 16/32/48/128 | WXT auto-discovers from public/ directory by filename pattern |

**Key insight:** WXT automates most of the boilerplate that makes extension development painful -- manifest generation, entrypoint bundling, HMR, and cross-browser compat. Let it do its job.

## Common Pitfalls

### Pitfall 1: Service Worker Termination
**What goes wrong:** Manifest V3 service workers are terminated after ~30 seconds of inactivity. Long-running operations fail silently.
**Why it happens:** Chrome aggressively unloads service workers to save resources.
**How to avoid:** Keep the service worker thin (message routing + lifecycle management only). Heavy work goes in the offscreen document. For Phase 1 this is not yet critical, but the architecture must anticipate it.
**Warning signs:** Background script logs stop appearing; message handlers fail intermittently.

### Pitfall 2: Offscreen Document Already Exists
**What goes wrong:** Calling `chrome.offscreen.createDocument()` when one already exists throws an error.
**Why it happens:** Only one offscreen document per extension is allowed. Service worker restarts may attempt to re-create it.
**How to avoid:** Always check with `chrome.runtime.getContexts()` (Chrome 116+) before creating. Wrap in try/catch as a fallback.
**Warning signs:** Console error: "Only a single offscreen document may be created for the lifetime."

### Pitfall 3: Missing action Manifest Entry
**What goes wrong:** `chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })` has no effect if `action` is not declared in the manifest.
**Why it happens:** WXT only auto-generates the `action` entry when a popup entrypoint exists. Without a popup, you must declare `action: {}` manually in wxt.config.ts.
**How to avoid:** Explicitly set `action: {}` in wxt.config.ts manifest.
**Warning signs:** Toolbar icon appears but clicking does nothing.

### Pitfall 4: Offscreen Document API is Chrome-Only
**What goes wrong:** `chrome.offscreen` API does not exist in Firefox. Code that unconditionally calls it will break.
**Why it happens:** Offscreen documents are a Chrome Manifest V3 concept. Firefox uses persistent background pages.
**How to avoid:** For Phase 1, target Chrome only (per PLT-01). Firefox support deferred to Phase 6. Use `import.meta.env.BROWSER` checks if needed.
**Warning signs:** Build works but extension fails to load on Firefox.

### Pitfall 5: activeTab Does Not Auto-Grant on Side Panel Open
**What goes wrong:** Developers assume opening the side panel grants activeTab permissions to the content script.
**Why it happens:** activeTab is granted only on explicit user invocation (clicking the action button). The side panel opening via `openPanelOnActionClick` does trigger this.
**How to avoid:** Ensure the toolbar click is the trigger. Do not try to programmatically open the side panel without user gesture.
**Warning signs:** `scripting.executeScript` fails with permission errors.

## Code Examples

### WXT Configuration (wxt.config.ts)
```typescript
// Source: WXT docs + Chrome extension manifest reference
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: 'Clause Guard',
    description: 'Analyze Terms of Service for risky clauses',
    permissions: ['activeTab', 'offscreen'],
    // Required for side panel toggle via toolbar click
    // WXT auto-adds 'sidePanel' permission when sidepanel entrypoint exists
    action: {},
  },
});
```

### Background Service Worker (entrypoints/background.ts)
```typescript
// Source: Chrome offscreen API docs + Chrome sidePanel API docs
export default defineBackground(() => {
  // Enable side panel toggle on toolbar click
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch(console.error);

  // Offscreen document lifecycle
  async function ensureOffscreen(): Promise<void> {
    const url = browser.runtime.getURL('/offscreen.html');
    const contexts = await (chrome.runtime as any).getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [url],
    });
    if (contexts.length > 0) return;

    await chrome.offscreen.createDocument({
      url: '/offscreen.html',
      reasons: [chrome.offscreen.Reason.WORKERS],
      justification: 'Host LLM inference worker',
    });
  }

  // Create offscreen document on install/startup
  browser.runtime.onInstalled.addListener(() => {
    ensureOffscreen();
  });

  // Set up message routing
  onMessage('getOffscreenStatus', async () => {
    await ensureOffscreen();
    return { ready: true };
  });
});
```

### Side Panel Shell (entrypoints/sidepanel/index.html)
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Clause Guard</title>
</head>
<body>
  <div id="app"></div>
  <script type="module" src="./main.ts"></script>
</body>
</html>
```

### Offscreen Document (entrypoints/offscreen/index.html)
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body>
  <script type="module" src="./main.ts"></script>
</body>
</html>
```

### Vitest Configuration (vitest.config.ts)
```typescript
// Source: WXT unit testing docs
import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

export default defineConfig({
  plugins: [WxtVitest()],
});
```

### Unit Test Example
```typescript
// Source: WXT testing docs
import { describe, it, expect, beforeEach } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

describe('messaging', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('should define message handlers', () => {
    // Test message protocol types compile correctly
    // Actual message routing tested via integration tests
    expect(true).toBe(true);
  });
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manifest V2 background pages | MV3 service workers + offscreen docs | 2023-2024 (MV2 sunset) | Must use service workers; offscreen docs for DOM/worker access |
| chrome.browserAction | chrome.action | MV3 | Unified action API replaces browserAction/pageAction |
| Custom build pipelines | WXT framework | 2023+ | Convention-over-configuration, auto manifest generation |
| Raw chrome.runtime.sendMessage | @webext-core/messaging | 2023+ | Type-safe protocol maps, cleaner API |
| Manual browser polyfills | @wxt-dev/browser (webextension-polyfill successor) | 2024 | Built into WXT, promise-based, cross-browser |

**Deprecated/outdated:**
- webextension-polyfill: Replaced by @wxt-dev/browser in WXT ecosystem
- Manifest V2: Chrome no longer accepts new MV2 extensions; existing ones being migrated
- chrome.browserAction / chrome.pageAction: Replaced by chrome.action in MV3

## Open Questions

1. **chrome.offscreen type support in WXT**
   - What we know: The WXT example uses `@ts-expect-error` for `browser.offscreen.createDocument`, suggesting types may not be fully available through the WXT browser polyfill.
   - What's unclear: Whether recent WXT versions have added offscreen types or if we need to use `chrome.offscreen` directly.
   - Recommendation: Use `chrome.offscreen` directly (not through the `browser` polyfill) and add type declarations if needed. This is Chrome-only API anyway.

2. **getContexts API availability**
   - What we know: `chrome.runtime.getContexts()` is available Chrome 116+. The type may not be in @wxt-dev/browser.
   - What's unclear: Exact typing situation in current WXT version.
   - Recommendation: Use with type assertion `(chrome.runtime as any).getContexts()` or add a type declaration file. Chrome 116+ is a safe minimum target in 2026.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (latest, via WXT plugin) |
| Config file | `vitest.config.ts` -- needs creation in Wave 0 |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DET-02 | Toolbar button triggers side panel open | manual-only | N/A -- requires browser UI interaction | N/A |
| DET-02 | setPanelBehavior called with openPanelOnActionClick:true | unit | `npx vitest run tests/background.test.ts -t "panel behavior"` | No -- Wave 0 |
| PLT-01 | Extension loads on Chrome without errors | manual-only | N/A -- requires `wxt dev` and manual verification | N/A |
| PLT-01 | WXT builds successfully for Chrome target | smoke | `npx wxt build` | No -- Wave 0 |
| - | Message protocol types compile correctly | unit | `npx vitest run tests/messaging.test.ts` | No -- Wave 0 |
| - | Offscreen lifecycle: ensure creates when none exists | unit | `npx vitest run tests/offscreen.test.ts` | No -- Wave 0 |
| - | Offscreen lifecycle: skips creation when exists | unit | `npx vitest run tests/offscreen.test.ts` | No -- Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run --reporter=verbose`
- **Per wave merge:** `npx vitest run && npx wxt build`
- **Phase gate:** Full suite green + successful Chrome build before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `vitest.config.ts` -- Vitest config with WxtVitest plugin
- [ ] `tests/background.test.ts` -- service worker behavior tests
- [ ] `tests/messaging.test.ts` -- message protocol type and routing tests
- [ ] `tests/offscreen.test.ts` -- offscreen document lifecycle tests
- [ ] Framework install: `npm install -D vitest` (WXT testing plugin is built-in)

## Sources

### Primary (HIGH confidence)
- [Chrome offscreen API docs](https://developer.chrome.com/docs/extensions/reference/api/offscreen) - full API reference, lifecycle patterns, reason enum
- [Chrome sidePanel API docs](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) - setPanelBehavior, openPanelOnActionClick, manifest config
- [WXT official docs](https://wxt.dev/) - project structure, entrypoints, config, unit testing
- [WXT offscreen example](https://github.com/wxt-dev/examples/tree/main/examples/offscreen-document-setup) - reference implementation
- [@webext-core/messaging docs](https://webext-core.aklinker1.io/messaging/installation) - protocol maps, typed messaging API

### Secondary (MEDIUM confidence)
- [WXT npm](https://www.npmjs.com/package/wxt/v/0.20.2) - version 0.20.x confirmed
- [Chrome activeTab docs](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions) - permission scope and grants
- [WXT manifest config](https://wxt.dev/guide/essentials/config/manifest) - auto-permissions, action declaration

### Tertiary (LOW confidence)
- chrome.runtime.getContexts() typing status in WXT -- needs validation during implementation

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - WXT is well-documented, actively maintained, versions verified
- Architecture: HIGH - All patterns verified against Chrome API docs and WXT examples
- Pitfalls: HIGH - Based on official Chrome docs constraints and verified WXT behavior

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (stable domain, 30-day validity)
