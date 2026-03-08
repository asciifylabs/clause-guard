/**
 * Zod schemas and inferred types for ToS analysis results.
 *
 * Defines the four issue categories (dataCollection, rightsAndIP,
 * unusualClauses, vagueLanguage) and severity levels used throughout
 * the LLM analysis pipeline.
 */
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
