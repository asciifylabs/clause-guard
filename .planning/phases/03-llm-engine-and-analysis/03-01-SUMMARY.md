---
phase: 03-llm-engine-and-analysis
plan: 01
subsystem: analysis
tags: [zod, llm, chunking, prompt-engineering, aggregation]

# Dependency graph
requires:
  - phase: 02-text-extraction-pipeline
    provides: TextSection and ExtractedContent types for chunker input
provides:
  - Zod schemas for Issue, ChunkAnalysisResult, AnalysisResult with four ISS categories
  - Section-based document chunker (TextSection[] -> DocumentChunk[])
  - System prompt template for ToS analysis with all four categories
  - JSON schema string derived from Zod for WebLLM response_format
  - Chunk result aggregator with deduplication and summary generation
affects: [03-02, 03-03, 04-side-panel-ui]

# Tech tracking
tech-stack:
  added: [zod@4.3.6]
  patterns: [zod-schema-first-types, chunk-analyze-aggregate-pipeline, z.toJSONSchema-for-llm]

key-files:
  created:
    - src/types/analysis.ts
    - src/utils/chunker.ts
    - src/utils/prompt.ts
    - src/utils/aggregator.ts
    - tests/chunker.test.ts
    - tests/aggregator.test.ts
  modified: []

key-decisions:
  - "No chunk overlap -- simpler than overlap, avoids duplicate detection complexity"
  - "12000 char limit (~3000 tokens) for chunks, leaving room for system prompt + output in 4096 context"
  - "Deduplication by category + first 80 chars of sourceQuote (lowercase), keeping highest severity"
  - "z.toJSONSchema() derives JSON schema string from Zod for single source of truth"

patterns-established:
  - "Zod-first type definitions: define Zod schema, export both schema and z.infer<> type"
  - "Chunk-analyze-aggregate pipeline: split sections -> analyze each -> merge + dedup results"

requirements-completed: [LLM-02, ISS-01, ISS-02, ISS-03, ISS-04]

# Metrics
duration: 2min
completed: 2026-03-08
---

# Phase 3 Plan 01: Analysis Contracts Summary

**Zod schemas for four ISS categories, section-based document chunker, system prompt template, and chunk result aggregator with deduplication**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-08T09:50:00Z
- **Completed:** 2026-03-08T09:52:19Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Zod v4 schemas defining Issue, ChunkAnalysisResult, AnalysisResult with all four ISS categories and five severity levels
- Section-based chunker splitting TextSection arrays into DocumentChunks respecting the 12000 char budget
- System prompt with category-specific instructions and JSON schema string derived from Zod via z.toJSONSchema()
- Aggregator merging chunk results with deduplication by category + source quote prefix, keeping highest severity

## Task Commits

Each task was committed atomically:

1. **Task 1: Analysis types, Zod schemas, and chunker** - `746441a` (feat)
2. **Task 2: Prompt template, aggregator, and aggregator tests** - `8711077` (feat)

_Both tasks followed TDD: RED (failing tests) -> GREEN (implementation) -> tests pass_

## Files Created/Modified
- `src/types/analysis.ts` - Zod schemas and inferred types for Issue, ChunkAnalysisResult, AnalysisResult
- `src/utils/chunker.ts` - Section-based document chunking with 12000 char limit
- `src/utils/prompt.ts` - System prompt and JSON schema string for WebLLM
- `src/utils/aggregator.ts` - Chunk result merging, deduplication, summary generation
- `tests/chunker.test.ts` - 9 tests for chunking and schema validation
- `tests/aggregator.test.ts` - 7 tests for aggregation, dedup, prompt exports

## Decisions Made
- No chunk overlap: simpler than overlap, avoids duplicate detection complexity at boundaries
- 12000 char limit (~3000 tokens) for chunks, leaving room for system prompt + output in 4096 context
- Deduplication key = `${category}:${sourceQuote.slice(0, 80).toLowerCase()}`, keeping highest severity
- z.toJSONSchema() derives JSON schema string from Zod for single source of truth between validation and LLM

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Analysis type contracts are ready for LLM engine (plan 03-02) and orchestration (plan 03-03)
- Chunker, prompt, and aggregator are pure functions with no service dependencies, fully unit tested
- 73 tests pass across entire project (16 new + 57 existing)

---
*Phase: 03-llm-engine-and-analysis*
*Completed: 2026-03-08*
