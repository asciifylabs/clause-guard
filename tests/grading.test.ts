import { describe, expect, it } from 'vitest';
import type { Issue, IssueCategory, IssueSeverity } from '@/types/analysis';
import {
  calculateGrade,
  groupIssuesByCategory,
  GRADE_COLORS,
  CATEGORY_LABELS,
} from '@/utils/grading';

/** Factory helper to create a test Issue with minimal boilerplate. */
function makeIssue(
  severity: IssueSeverity,
  category: IssueCategory = 'dataCollection',
): Issue {
  return {
    category,
    severity,
    title: `Test ${severity} issue`,
    description: `A ${severity} severity issue for testing`,
    sourceQuote: 'Some quoted text from the document',
  };
}

describe('calculateGrade', () => {
  it('returns A for no issues', () => {
    expect(calculateGrade([])).toBe('A');
  });

  it('returns A for one low issue (weight 1, score <= 0 threshold)', () => {
    expect(calculateGrade([makeIssue('low')])).toBe('A');
  });

  it('returns A for info-only issues (weight 0)', () => {
    expect(
      calculateGrade([makeIssue('info'), makeIssue('info'), makeIssue('info')]),
    ).toBe('A');
  });

  it('returns B for issues scoring exactly 5', () => {
    // high=5
    expect(calculateGrade([makeIssue('high')])).toBe('B');
  });

  it('returns B for issues scoring 2-5', () => {
    // medium=2
    expect(calculateGrade([makeIssue('medium')])).toBe('B');
  });

  it('returns C for issues scoring 6-15', () => {
    // critical=10
    expect(calculateGrade([makeIssue('critical')])).toBe('C');
  });

  it('returns D for issues scoring 16-30', () => {
    // critical=10 + critical=10 = 20
    expect(
      calculateGrade([makeIssue('critical'), makeIssue('critical')]),
    ).toBe('D');
  });

  it('returns F for issues scoring 31+', () => {
    // 4 criticals = 40
    expect(
      calculateGrade([
        makeIssue('critical'),
        makeIssue('critical'),
        makeIssue('critical'),
        makeIssue('critical'),
      ]),
    ).toBe('F');
  });

  it('sums mixed severities correctly', () => {
    // critical=10 + high=5 + medium=2 + low=1 + info=0 = 18 -> D
    expect(
      calculateGrade([
        makeIssue('critical'),
        makeIssue('high'),
        makeIssue('medium'),
        makeIssue('low'),
        makeIssue('info'),
      ]),
    ).toBe('D');
  });
});

describe('groupIssuesByCategory', () => {
  it('groups issues into a Record keyed by IssueCategory', () => {
    const issues = [
      makeIssue('high', 'dataCollection'),
      makeIssue('medium', 'rightsAndIP'),
      makeIssue('low', 'dataCollection'),
    ];
    const grouped = groupIssuesByCategory(issues);
    expect(grouped.dataCollection).toHaveLength(2);
    expect(grouped.rightsAndIP).toHaveLength(1);
  });

  it('returns empty arrays for categories with no issues', () => {
    const grouped = groupIssuesByCategory([]);
    expect(grouped.dataCollection).toEqual([]);
    expect(grouped.rightsAndIP).toEqual([]);
    expect(grouped.unusualClauses).toEqual([]);
    expect(grouped.vagueLanguage).toEqual([]);
  });

  it('includes all four categories even when only one has issues', () => {
    const issues = [makeIssue('high', 'vagueLanguage')];
    const grouped = groupIssuesByCategory(issues);
    expect(Object.keys(grouped)).toHaveLength(4);
    expect(grouped.vagueLanguage).toHaveLength(1);
    expect(grouped.dataCollection).toEqual([]);
  });
});

describe('GRADE_COLORS', () => {
  it('has color entries for all grades', () => {
    expect(GRADE_COLORS.A).toBe('#22c55e');
    expect(GRADE_COLORS.B).toBe('#84cc16');
    expect(GRADE_COLORS.C).toBe('#eab308');
    expect(GRADE_COLORS.D).toBe('#f97316');
    expect(GRADE_COLORS.F).toBe('#ef4444');
  });
});

describe('CATEGORY_LABELS', () => {
  it('has human-readable labels for all categories', () => {
    expect(CATEGORY_LABELS.dataCollection).toBeTruthy();
    expect(CATEGORY_LABELS.rightsAndIP).toBeTruthy();
    expect(CATEGORY_LABELS.unusualClauses).toBeTruthy();
    expect(CATEGORY_LABELS.vagueLanguage).toBeTruthy();
  });
});
