# Phase 4: Side Panel UI - Context

**Gathered:** 2026-03-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Build the React-based side panel that displays analysis results with a letter grade (A-F) risk score and categorized issues. Show analysis progress stages while the LLM runs (extracting text, loading model, analyzing, complete). Panel persists across tab navigation within the same analysis session.

</domain>

<decisions>
## Implementation Decisions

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

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches. User opted for full autopilot across all phases.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/utils/messaging.ts`: Message bus with analysisProgress, analysisComplete, getAnalysisResult types
- `src/types/analysis.ts`: AnalysisResult Zod schema with Issue type (category, severity, sourceQuote, explanation)
- `src/entrypoints/sidepanel/`: Existing side panel shell (index.html + main.ts)

### Established Patterns
- WXT entrypoints with file conventions
- @webext-core/messaging for typed IPC
- Zod schemas for type validation

### Integration Points
- Side panel listens for analysisProgress and analysisComplete messages from background
- Side panel calls getAnalysisResult to fetch stored results for current tab
- Background tracks analysis state per tab — panel queries on open/tab switch

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 04-side-panel-ui*
*Context gathered: 2026-03-08*
