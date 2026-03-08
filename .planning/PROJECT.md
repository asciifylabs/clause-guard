# Clause Guard

## What This Is

A cross-browser extension (Chrome, Chromium-based, Firefox) that analyzes Terms of Service and Privacy Policy pages using an in-browser LLM. It highlights problematic clauses inline and provides a summary panel with a letter-grade risk score, helping users understand what they're actually agreeing to before they click "Accept."

## Core Value

Users can instantly see what's risky or unusual in any Terms of Service — without their data ever leaving the browser by default.

## Requirements

### Validated

<!-- Shipped and confirmed valuable. -->

(None yet — ship to validate)

### Active

<!-- Current scope. Building toward these. -->

- [ ] Auto-detect ToS/Privacy Policy pages and trigger analysis
- [ ] Manual trigger via toolbar button for any page
- [ ] In-browser LLM analysis of ToS text (specific model TBD via research)
- [ ] Inline highlighting of problematic clauses with annotations
- [ ] Side panel summary with categorized issues
- [ ] A-F letter grade risk scoring
- [ ] Flag data collection risks (broad harvesting, third-party sharing, data selling)
- [ ] Flag rights users give up (content licensing, IP transfers, liability waivers)
- [ ] Flag unusual clauses (arbitration, class action waivers, auto-renewal traps)
- [ ] Flag vague/ambiguous language that could be interpreted against users
- [ ] Fully local processing by default (privacy-first)
- [ ] Optional cloud API fallback for enhanced analysis (opt-in)
- [ ] Support Chrome, Chromium-based browsers, and Firefox

### Out of Scope

- Mobile browser support — focus on desktop browsers first
- Real-time monitoring of ToS changes — analyze current page only
- Legal advice or recommendations — informational highlighting only
- ToS comparison across services — analyze one page at a time

## Context

- Browser extensions require Manifest V3 for Chrome/Chromium and a compatible manifest for Firefox
- In-browser LLM options include WebLLM (Llama/Phi via WebGPU), Chrome's built-in Prompt API (Gemini Nano), and other emerging approaches — research will determine best fit
- Similar tools exist (ToS;DR) but none use local LLM analysis
- ToS pages vary wildly in structure — some are clean HTML, others are PDFs or embedded iframes
- Privacy is a key differentiator — users installing a privacy tool expect the tool itself to be private

## Constraints

- **Browser APIs**: Must work within extension sandbox and content script limitations
- **Model size**: In-browser LLM must be small enough for reasonable download/memory usage
- **Cross-browser**: Must maintain a single codebase that targets both Manifest V3 (Chrome) and Firefox extension APIs
- **Performance**: Analysis should not noticeably slow down page load or browsing

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Local-first with optional cloud | Privacy is core value; cloud opt-in for users wanting better results | — Pending |
| Letter grade scoring (A-F) | Quick glanceable assessment, familiar format | — Pending |
| Both inline + panel UI | Inline for context while reading, panel for overview | — Pending |
| Auto-detect + manual trigger | Convenience of auto-detect, flexibility of manual | — Pending |

---
*Last updated: 2026-03-08 after initialization*
