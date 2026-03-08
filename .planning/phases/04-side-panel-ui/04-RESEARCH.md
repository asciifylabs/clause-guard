# Phase 4: Side Panel UI - Research

**Researched:** 2026-03-08
**Domain:** React UI in WXT browser extension side panel
**Confidence:** HIGH

## Summary

Phase 4 replaces the existing placeholder side panel (`src/entrypoints/sidepanel/main.ts`) with a React-based UI that displays analysis results. The project already has a WXT scaffold with a working side panel entrypoint, message bus (`@webext-core/messaging`), and typed `AnalysisResult` data flowing from the background script. The main work is: (1) add React to the WXT project via `@wxt-dev/module-react`, (2) build components for letter grade, categorized issue lists, and progress stages, (3) wire the panel to listen for `analysisProgress`/`analysisComplete` messages and query `getAnalysisResult` on tab switch.

The side panel in Chrome is a single long-lived page per window -- it persists across tab switches by default. The panel needs to detect tab switches via `chrome.tabs.onActivated` and re-fetch results for the active tab. The message protocol already supports `getAnalysisResult({ tabId })` which returns stored results or null.

**Primary recommendation:** Use `@wxt-dev/module-react` for React integration, plain CSS (single stylesheet) for styling given the ~400px constrained width, and a simple weighted-severity algorithm for letter grade calculation.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None -- all decisions are at Claude's discretion.

### Claude's Discretion
- React component architecture for the side panel
- Letter grade calculation algorithm (A-F based on issue count, severity, categories)
- Visual design of the grade display (color-coded, prominent)
- Issue category grouping and presentation (expandable sections, cards, list)
- Progress stage indicators (stepper, progress bar, status text)
- Loading and empty states
- Panel persistence strategy across tab navigation
- CSS approach (Tailwind, CSS modules, or styled-components)
- Color palette and typography choices
- Responsive layout within side panel constraints (~400px width)

### Deferred Ideas (OUT OF SCOPE)
None
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| RES-01 | Extension shows side panel summary with categorized issues | React components consuming AnalysisResult type, grouping issues by IssueCategory, listening to analysisComplete messages |
| RES-02 | Extension displays A-F letter grade risk score | Grade calculation algorithm based on issue count and severity weights, color-coded grade badge component |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react | ^19.0.0 | UI component framework | WXT officially supports React via module; project CONTEXT specifies React |
| react-dom | ^19.0.0 | React DOM renderer | Required peer for React web apps |
| @wxt-dev/module-react | latest | WXT React integration | Adds @vitejs/plugin-react to Vite and React auto-imports; official WXT module |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @webext-core/messaging | ^1.4.0 (already installed) | Typed IPC | Listening for analysisProgress, analysisComplete, calling getAnalysisResult |
| zod | ^4.3.6 (already installed) | Schema validation | AnalysisResult type already defined, reuse for runtime validation |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Plain CSS | Tailwind CSS | Tailwind adds build complexity and bundle size for a ~400px panel with < 10 components; not worth it |
| Plain CSS | CSS Modules | Viable but unnecessary -- the side panel is an isolated document with no style collision risk |
| External grade library | Custom component | Letter grade is too simple (6 values + colors) to warrant a dependency |

**Installation:**
```bash
npm install react react-dom
npm install -D @wxt-dev/module-react
```

**Configuration change in `wxt.config.ts`:**
```typescript
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Clause Guard',
    description: 'Analyze Terms of Service for risky clauses',
    permissions: ['activeTab', 'offscreen'],
    action: {},
  },
});
```

## Architecture Patterns

### Recommended Project Structure
```
src/entrypoints/sidepanel/
  index.html          # Root HTML (update existing)
  main.tsx            # React DOM mount point (replaces main.ts)
  App.tsx             # Root component with state management
  style.css           # Single stylesheet for all panel styles
  components/
    GradeBadge.tsx    # A-F letter grade display
    ProgressStages.tsx # Analysis progress indicator
    IssueList.tsx     # Categorized issue groups
    IssueCard.tsx     # Single issue display
    EmptyState.tsx    # No analysis / waiting state
src/utils/
  grading.ts          # Letter grade calculation (pure function, testable)
```

### Pattern 1: Message-Driven State Updates
**What:** Side panel subscribes to background messages and updates React state via `onMessage` listeners registered in a `useEffect`.
**When to use:** Whenever the panel needs real-time updates from the analysis pipeline.
**Example:**
```typescript
// In App.tsx
import { onMessage, sendMessage } from '@/utils/messaging';
import type { AnalysisResult } from '@/types/analysis';

type PanelState =
  | { status: 'idle' }
  | { status: 'progress'; phase: string; chunksComplete: number; chunksTotal: number }
  | { status: 'complete'; result: AnalysisResult }
  | { status: 'error'; message: string };

function App() {
  const [state, setState] = useState<PanelState>({ status: 'idle' });

  useEffect(() => {
    // Listen for progress updates
    const removeProgress = onMessage('analysisProgress', ({ data }) => {
      setState({
        status: 'progress',
        phase: data.phase,
        chunksComplete: data.chunksComplete,
        chunksTotal: data.chunksTotal,
      });
    });

    // Listen for completion
    const removeComplete = onMessage('analysisComplete', ({ data }) => {
      setState({ status: 'complete', result: data.result });
    });

    // On mount, check if there's already a result for the active tab
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const tabId = tabs[0]?.id;
      if (tabId) {
        const result = await sendMessage('getAnalysisResult', { tabId });
        if (result) {
          setState({ status: 'complete', result });
        }
      }
    });

    return () => {
      removeProgress();
      removeComplete();
    };
  }, []);

  // ...render based on state.status
}
```

### Pattern 2: Tab-Aware State Refresh
**What:** Listen for `chrome.tabs.onActivated` to re-fetch results when the user switches tabs.
**When to use:** Panel persistence across tab navigation (Success Criteria #4).
**Example:**
```typescript
useEffect(() => {
  const handleTabActivated = async (activeInfo: chrome.tabs.TabActiveInfo) => {
    const result = await sendMessage('getAnalysisResult', { tabId: activeInfo.tabId });
    if (result) {
      setState({ status: 'complete', result });
    } else {
      setState({ status: 'idle' });
    }
  };

  chrome.tabs.onActivated.addListener(handleTabActivated);
  return () => chrome.tabs.onActivated.removeListener(handleTabActivated);
}, []);
```

**Note:** The `tabs` permission is NOT needed for `chrome.tabs.onActivated` -- it works with `activeTab`.

### Pattern 3: Letter Grade Calculation (Pure Function)
**What:** Deterministic grade from issue list using severity weights.
**When to use:** Calculating the A-F grade from an `AnalysisResult`.
**Example:**
```typescript
// src/utils/grading.ts
import type { Issue, IssueSeverity } from '@/types/analysis';

const SEVERITY_WEIGHT: Record<IssueSeverity, number> = {
  critical: 10,
  high: 5,
  medium: 2,
  low: 1,
  info: 0,
};

type LetterGrade = 'A' | 'B' | 'C' | 'D' | 'F';

export function calculateGrade(issues: Issue[]): LetterGrade {
  const score = issues.reduce((sum, issue) => sum + SEVERITY_WEIGHT[issue.severity], 0);

  if (score === 0) return 'A';
  if (score <= 5) return 'B';
  if (score <= 15) return 'C';
  if (score <= 30) return 'D';
  return 'F';
}
```

### Anti-Patterns to Avoid
- **Storing state in background for UI concerns:** Keep UI state (collapsed sections, scroll position) in React state only. Background stores analysis data, panel owns display state.
- **Polling for results:** Use message listeners, not `setInterval`. The message bus already pushes updates.
- **Direct DOM manipulation:** All rendering through React -- no `document.getElementById` in components.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| React in WXT | Manual Vite plugin config | `@wxt-dev/module-react` | Handles JSX transform, auto-imports, HMR correctly |
| Message typing | Untyped `chrome.runtime.sendMessage` | `@webext-core/messaging` (already in project) | Type-safe protocol map already defined |
| Issue categories | Hardcoded category strings | `IssueCategory` enum from `@/types/analysis` | Single source of truth, already defined with Zod |

**Key insight:** The heavy lifting (message bus, types, analysis pipeline) is already done in Phases 1-3. This phase is purely UI consumption of existing data contracts.

## Common Pitfalls

### Pitfall 1: Side Panel Not Receiving Messages
**What goes wrong:** `onMessage` listeners in the side panel never fire.
**Why it happens:** The side panel may not be open when the background sends messages. Background already wraps `sendMessage` in try/catch for this reason.
**How to avoid:** Always query `getAnalysisResult` on panel mount AND on tab activation. Treat messages as optimistic real-time updates, not the sole data source.
**Warning signs:** Panel shows "idle" even after analysis completes.

### Pitfall 2: Stale State After Tab Switch
**What goes wrong:** Panel shows results from the previous tab after switching.
**Why it happens:** No `chrome.tabs.onActivated` listener, or listener doesn't reset state before fetching.
**How to avoid:** Reset to `idle` state immediately on tab switch, then fetch. Show loading briefly if needed.
**Warning signs:** Panel displays wrong document title after tab switch.

### Pitfall 3: File Extension Must Change to .tsx
**What goes wrong:** WXT doesn't process JSX in `.ts` files.
**Why it happens:** Vite's React plugin only transforms `.tsx`/`.jsx` files.
**How to avoid:** Rename `main.ts` to `main.tsx` and update `index.html` script src accordingly.
**Warning signs:** Build errors about unexpected `<` token.

### Pitfall 4: chrome.tabs.onActivated Requires tabs Permission?
**What goes wrong:** Assumption that `tabs` permission is needed.
**Why it happens:** Confusion between `chrome.tabs.query` (needs tabs for full URL) and `chrome.tabs.onActivated` (no extra permission needed -- it only provides tabId and windowId).
**How to avoid:** `chrome.tabs.onActivated` works without `tabs` permission. `chrome.tabs.query` for active tab also works without extra permissions when querying `{active: true, currentWindow: true}` but only returns id, not URL.
**Warning signs:** Unnecessary permission warnings on install.

### Pitfall 5: analysisComplete Message Contains tabId
**What goes wrong:** Panel doesn't know which tab the result is for.
**Why it happens:** Ignoring the `tabId` field in `analysisComplete` data.
**How to avoid:** Check `data.tabId` matches the currently active tab before updating state. If different tab, ignore (or store for later).
**Warning signs:** Results from background tab analysis overwrite current view.

## Code Examples

### Side Panel HTML (Updated)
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
  <script type="module" src="./main.tsx"></script>
</body>
</html>
```

### React Mount Point
```typescript
// src/entrypoints/sidepanel/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './style.css';

ReactDOM.createRoot(document.getElementById('app')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

### Category Display Labels
```typescript
// Human-readable labels for issue categories
const CATEGORY_LABELS: Record<IssueCategory, string> = {
  dataCollection: 'Data Collection',
  rightsAndIP: 'Rights & IP',
  unusualClauses: 'Unusual Clauses',
  vagueLanguage: 'Vague Language',
};

const CATEGORY_ICONS: Record<IssueCategory, string> = {
  dataCollection: 'database',
  rightsAndIP: 'shield',
  unusualClauses: 'alert-triangle',
  vagueLanguage: 'help-circle',
};
```

### Progress Stage Mapping
```typescript
// Map analysis pipeline phases to user-facing labels
const PROGRESS_LABELS: Record<string, string> = {
  extracting: 'Extracting text...',
  loading: 'Loading AI model...',
  analyzing: 'Analyzing clauses...',
  complete: 'Analysis complete',
};
```

### Grade Color Mapping
```typescript
const GRADE_COLORS: Record<LetterGrade, string> = {
  A: '#22c55e', // green
  B: '#84cc16', // lime
  C: '#eab308', // yellow
  D: '#f97316', // orange
  F: '#ef4444', // red
};
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual Vite plugin setup for React | `@wxt-dev/module-react` | WXT 0.18+ | Single line module config instead of manual Vite plugin |
| `chrome.sidePanel.open()` manual calls | `setPanelBehavior({ openPanelOnActionClick: true })` | Chrome 116+ | Already configured in background.ts |
| Class components | Function components + hooks | React 16.8+ (2019) | All new code should use hooks |

**Deprecated/outdated:**
- React class components: Use function components exclusively
- `browser.sidebarAction` (Firefox): Not relevant until Phase 6

## Open Questions

1. **analysisProgress phase values**
   - What we know: Background sends `{ phase: 'analyzing', chunksComplete, chunksTotal }`. Only `'analyzing'` phase is currently sent.
   - What's unclear: Are there `'extracting'` or `'loading'` phases sent? Looking at background.ts, only `'analyzing'` is sent after initModel returns.
   - Recommendation: For now, the progress component should handle `'analyzing'` with chunk progress. The `'extracting'` and `'loading'` stages can be inferred from timing or added as future background messages. Display a generic "Starting analysis..." before the first `analysisProgress` message arrives.

2. **Grade threshold tuning**
   - What we know: Severity weights and grade thresholds are arbitrary initial values.
   - What's unclear: Real-world distribution of issue counts/severities across typical ToS documents.
   - Recommendation: Ship with reasonable defaults, keep the grading function pure and easily adjustable. Constants at top of file.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 3.x with WxtVitest plugin |
| Config file | `vitest.config.ts` |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run --reporter=verbose` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RES-01 | Issues grouped by category in panel | unit | `npx vitest run tests/grading.test.ts -t "group" -x` | No - Wave 0 |
| RES-02 | A-F letter grade from analysis results | unit | `npx vitest run tests/grading.test.ts -t "grade" -x` | No - Wave 0 |
| RES-01 | Panel fetches result on mount/tab switch | unit | `npx vitest run tests/sidepanel-app.test.ts -x` | No - Wave 0 |

### Sampling Rate
- **Per task commit:** `npx vitest run --reporter=verbose`
- **Per wave merge:** `npx vitest run --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/grading.test.ts` -- covers RES-02 (grade calculation) and RES-01 (issue grouping helper)
- [ ] `tests/sidepanel-app.test.ts` -- covers RES-01 (component renders categorized issues, handles tab switch)
- [ ] React testing setup: may need `@testing-library/react` and `jsdom` environment config in vitest

**Note:** Component integration tests (rendering React in jsdom with mocked chrome APIs) are valuable but may require additional test utilities. The grading logic is a pure function and is the highest-priority test target.

## Sources

### Primary (HIGH confidence)
- WXT entrypoints documentation: https://wxt.dev/guide/essentials/entrypoints.html - sidepanel setup, file conventions
- @wxt-dev/module-react npm: https://www.npmjs.com/package/@wxt-dev/module-react - installation and config
- Existing project code: `src/utils/messaging.ts`, `src/types/analysis.ts`, `src/entrypoints/background.ts` - message protocol and data types

### Secondary (MEDIUM confidence)
- Chrome sidePanel API: https://developer.chrome.com/docs/extensions/reference/api/sidePanel - persistence behavior, tab-specific panels
- Chrome tabs API: https://developer.chrome.com/docs/extensions/reference/api/tabs - onActivated listener, permission requirements

### Tertiary (LOW confidence)
- Grade threshold values: Based on general heuristics, no ToS-specific data available. Will need tuning.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - WXT + React is officially supported, module-react is first-party
- Architecture: HIGH - Message bus and data types already exist, pattern is straightforward consumption
- Pitfalls: HIGH - Based on direct code review of existing background.ts and messaging.ts
- Grade algorithm: MEDIUM - Thresholds are reasonable defaults but untested against real data

**Research date:** 2026-03-08
**Valid until:** 2026-04-08 (stable domain, no fast-moving dependencies)
