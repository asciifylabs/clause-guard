/**
 * Grading utility for ToS analysis results.
 *
 * Calculates a letter grade (A-F) from issue severity weights
 * and provides helpers for grouping and display.
 */
import type { Issue, IssueCategory, IssueSeverity } from '@/types/analysis';

export type LetterGrade = 'A' | 'B' | 'C' | 'D' | 'F';

/** Weight assigned to each severity level when computing the overall score. */
export const SEVERITY_WEIGHT: Record<IssueSeverity, number> = {
  critical: 10,
  high: 5,
  medium: 2,
  low: 1,
  info: 0,
};

/**
 * Score thresholds for grade boundaries (upper-inclusive).
 * A score <= threshold earns that grade; first match wins.
 */
const GRADE_THRESHOLDS: { grade: LetterGrade; maxScore: number }[] = [
  { grade: 'A', maxScore: 1 },
  { grade: 'B', maxScore: 5 },
  { grade: 'C', maxScore: 15 },
  { grade: 'D', maxScore: 30 },
];

/** Tailwind-compatible hex colours for each letter grade. */
export const GRADE_COLORS: Record<LetterGrade, string> = {
  A: '#22c55e',
  B: '#84cc16',
  C: '#eab308',
  D: '#f97316',
  F: '#ef4444',
};

/** Human-readable labels for issue categories. */
export const CATEGORY_LABELS: Record<IssueCategory, string> = {
  dataCollection: 'Data Collection',
  rightsAndIP: 'Rights & IP',
  unusualClauses: 'Unusual Clauses',
  vagueLanguage: 'Vague Language',
};

const ALL_CATEGORIES: IssueCategory[] = [
  'dataCollection',
  'rightsAndIP',
  'unusualClauses',
  'vagueLanguage',
];

/**
 * Calculate a letter grade from a list of issues.
 * Sums the severity weight of every issue, then maps to A-F.
 */
export function calculateGrade(issues: Issue[]): LetterGrade {
  const score = issues.reduce(
    (sum, issue) => sum + SEVERITY_WEIGHT[issue.severity],
    0,
  );

  for (const { grade, maxScore } of GRADE_THRESHOLDS) {
    if (score <= maxScore) return grade;
  }
  return 'F';
}

/**
 * Group issues by category, returning empty arrays for categories
 * with no matching issues.
 */
export function groupIssuesByCategory(
  issues: Issue[],
): Record<IssueCategory, Issue[]> {
  const grouped = Object.fromEntries(
    ALL_CATEGORIES.map((cat) => [cat, [] as Issue[]]),
  ) as Record<IssueCategory, Issue[]>;

  for (const issue of issues) {
    grouped[issue.category].push(issue);
  }
  return grouped;
}
