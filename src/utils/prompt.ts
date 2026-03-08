/**
 * System prompt and JSON schema string for WebLLM structured output.
 *
 * The system prompt instructs the LLM to detect all four issue
 * categories with source quotes. The schema string is derived from
 * the ChunkAnalysisResult Zod schema using z.toJSONSchema().
 */
import { z } from 'zod';
import { ChunkAnalysisResult } from '@/types/analysis';

/**
 * System prompt for ToS analysis. Instructs the LLM to identify
 * concerning clauses across four categories with severity and quotes.
 */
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

/**
 * Returns the JSON Schema string for ChunkAnalysisResult, derived
 * from the Zod schema. Used as the `schema` field in WebLLM's
 * `response_format: { type: "json_object", schema: schemaStr }`.
 */
export function getChunkAnalysisSchemaStr(): string {
  return JSON.stringify(z.toJSONSchema(ChunkAnalysisResult));
}
