/**
 * Chunk result merging, deduplication, and summary generation.
 *
 * Aggregates analysis results from multiple document chunks into a
 * single AnalysisResult, deduplicating issues by category and source
 * quote prefix, keeping the highest severity when duplicates are found.
 */
import type { Issue, ChunkAnalysisResult, AnalysisResult } from '@/types/analysis';

/** Severity ranking for deduplication: higher rank wins. */
const SEVERITY_RANK: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  info: 0,
};

function severityRank(severity: string): number {
  return SEVERITY_RANK[severity] ?? 0;
}

/**
 * Deduplicate issues by key = `${category}:${sourceQuote first 80 chars lowercase}`.
 * When a duplicate is found, the issue with the higher severity is kept.
 */
function deduplicateIssues(issues: Issue[]): Issue[] {
  const seen = new Map<string, Issue>();

  for (const issue of issues) {
    const key = `${issue.category}:${issue.sourceQuote.slice(0, 80).toLowerCase()}`;
    const existing = seen.get(key);

    if (!existing || severityRank(issue.severity) > severityRank(existing.severity)) {
      seen.set(key, issue);
    }
  }

  return Array.from(seen.values());
}

/**
 * Generate a human-readable summary counting issues per category.
 */
function generateSummary(issues: Issue[]): string {
  const counts: Record<string, number> = {
    dataCollection: 0,
    rightsAndIP: 0,
    unusualClauses: 0,
    vagueLanguage: 0,
  };

  for (const issue of issues) {
    if (issue.category in counts) {
      counts[issue.category]++;
    }
  }

  const parts: string[] = [];
  if (counts.dataCollection) parts.push(`${counts.dataCollection} data collection concern(s)`);
  if (counts.rightsAndIP) parts.push(`${counts.rightsAndIP} rights/IP issue(s)`);
  if (counts.unusualClauses) parts.push(`${counts.unusualClauses} unusual clause(s)`);
  if (counts.vagueLanguage) parts.push(`${counts.vagueLanguage} vague language instance(s)`);

  return parts.length ? `Found ${parts.join(', ')}.` : 'No significant issues found.';
}

/**
 * Merge chunk analysis results into a single AnalysisResult.
 *
 * Flattens all issues, deduplicates by category + quote prefix,
 * generates a summary, and attaches metadata.
 */
export function aggregateChunkResults(
  chunkResults: ChunkAnalysisResult[],
  metadata: { documentTitle: string; sourceUrl: string; modelId: string },
): AnalysisResult {
  const allIssues = chunkResults.flatMap((r) => r.issues);
  const deduped = deduplicateIssues(allIssues);

  return {
    issues: deduped,
    summary: generateSummary(deduped),
    analyzedAt: Date.now(),
    modelId: metadata.modelId,
    documentTitle: metadata.documentTitle,
    sourceUrl: metadata.sourceUrl,
  };
}
