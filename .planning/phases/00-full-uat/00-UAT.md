---
status: complete
phase: full-e2e
source: 01-01-SUMMARY.md, 01-02-SUMMARY.md, 02-01-SUMMARY.md, 02-02-SUMMARY.md, 03-01-SUMMARY.md, 03-02-SUMMARY.md, 03-03-SUMMARY.md, 04-01-SUMMARY.md, 04-02-SUMMARY.md, 05-01-SUMMARY.md, 05-02-SUMMARY.md, 06-01-SUMMARY.md, 06-02-SUMMARY.md, 06-03-SUMMARY.md, 06-04-SUMMARY.md
started: 2026-03-09T12:45:00Z
updated: 2026-03-09T12:50:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Extension Builds for Chrome
expected: `npx wxt build` produces valid output in `.output/chrome-mv3/` with correct manifest containing permissions (activeTab, storage, offscreen, sidePanel), content_scripts, background service_worker, side_panel, and options_ui entries.
result: pass
notes: Build succeeds in 1.5s. Manifest has all required permissions, service_worker background, side_panel, options_ui, content_scripts, web_accessible_resources for wasm/*

### 2. Extension Builds for Firefox
expected: `npx wxt build --browser firefox` produces valid output in `.output/firefox-mv2/` with Firefox-compatible MV2 manifest (browser_action, sidebar_action, no offscreen permission).
result: pass
notes: Build succeeds. MV2 manifest with browser_action, sidebar_action, no offscreen permission (Chrome-only). Permissions: activeTab, storage only.

### 3. All Unit Tests Pass
expected: `npx vitest run` passes all test files and all individual tests with zero failures.
result: pass
notes: 19/19 test files pass, 152/152 tests pass. Previous jsdom TextEncoder issue in highlight-navigation.test.ts is resolved.

### 4. Chrome Extension Loads Unpacked
expected: Load the `.output/chrome-mv3/` directory as an unpacked extension in Chrome. Extension appears in toolbar with Clause Guard icon. No errors in chrome://extensions.
result: skipped
reason: Manual in-browser verification deferred

### 5. Side Panel Opens on Icon Click
expected: Clicking the Clause Guard toolbar icon opens the side panel. Side panel shows an empty/idle state with instructions when no ToS page is detected.
result: skipped
reason: Manual in-browser verification deferred

### 6. ToS Page Detection
expected: Navigate to a real Terms of Service page (e.g. GitHub ToS, Google ToS). The extension badge shows a red "!" indicator on the tab, signaling that a ToS/legal page was detected.
result: skipped
reason: Manual in-browser verification deferred

### 7. Automatic Content Extraction
expected: On a high-confidence ToS page, content is automatically extracted (collapsed sections expanded, hidden content revealed). The background console logs show "Received extracted content for tab X" with section count.
result: skipped
reason: Manual in-browser verification deferred

### 8. Analysis Pipeline Triggers Automatically
expected: After content extraction on a ToS page, the analysis pipeline starts automatically. The side panel shows analysis progress with stage labels and chunk progress (e.g., "Analyzing chunk 1/3").
result: skipped
reason: Manual in-browser verification deferred

### 9. Analysis Completes with Results
expected: Analysis completes and the side panel switches from progress view to results view showing: a letter grade badge (A-F), risk label, and a list of issues grouped by category (data collection, terms changes, liability, dark patterns).
result: skipped
reason: Manual in-browser verification deferred

### 10. Issue Cards Display Details
expected: Each issue card in the side panel shows: category tag, severity indicator (color-coded), title, description, and the source quote from the document.
result: skipped
reason: Manual in-browser verification deferred

### 11. Inline Highlighting Applied
expected: After analysis completes, problematic text passages in the actual page are highlighted with colored mark elements. Different severity levels show different background colors.
result: skipped
reason: Manual in-browser verification deferred

### 12. Click Issue Scrolls to Highlight
expected: Clicking an issue card in the side panel smooth-scrolls the page to the corresponding highlighted text. The mark flashes blue for ~1.5 seconds to draw attention.
result: skipped
reason: Manual in-browser verification deferred

### 13. Analysis Caching
expected: Navigate away from a ToS page and return to it. The analysis results load instantly from cache without re-running the LLM. The side panel shows results immediately.
result: skipped
reason: Manual in-browser verification deferred

### 14. Options Page
expected: Clicking the settings/gear icon in the side panel opens the options page. It shows: backend selector radio buttons (auto/webllm/wllama/cloud), cloud API key field, and cloud API endpoint field with OpenAI default.
result: skipped
reason: Manual in-browser verification deferred

### 15. Backend Indicator in Side Panel
expected: The side panel footer shows a BackendIndicator displaying which backend is active, with a color-coded dot (green=WebGPU, amber=WASM, blue=Cloud).
result: skipped
reason: Manual in-browser verification deferred

### 16. Tab Switching Updates Results
expected: Open two tabs with different ToS pages. Switching between tabs updates the side panel to show the correct analysis results (or idle state) for the active tab.
result: skipped
reason: Manual in-browser verification deferred

## Summary

total: 16
passed: 3
issues: 0
pending: 0
skipped: 13

## Gaps

[none yet]
