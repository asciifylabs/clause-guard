import React, { useState } from 'react';
import type { Issue, IssueCategory } from '@/types/analysis';
import { groupIssuesByCategory, CATEGORY_LABELS } from '@/utils/grading';
import { IssueCard } from './IssueCard';

interface IssueListProps {
  issues: Issue[];
}

const CATEGORY_ORDER: IssueCategory[] = [
  'dataCollection',
  'rightsAndIP',
  'unusualClauses',
  'vagueLanguage',
];

export function IssueList({ issues }: IssueListProps) {
  const grouped = groupIssuesByCategory(issues);

  // Build a map from issue object reference to its global index in the original array
  const issueIndexMap = new Map<Issue, number>();
  issues.forEach((issue, idx) => issueIndexMap.set(issue, idx));

  // Default all categories to expanded
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggle = (cat: string) =>
    setCollapsed((prev) => ({ ...prev, [cat]: !prev[cat] }));

  return (
    <div className="issue-list">
      {CATEGORY_ORDER.map((cat) => {
        const catIssues = grouped[cat];
        if (catIssues.length === 0) return null;

        const isCollapsed = collapsed[cat] ?? false;

        return (
          <div key={cat} className="issue-category">
            <button
              type="button"
              className="category-heading"
              onClick={() => toggle(cat)}
            >
              <span className={`chevron ${isCollapsed ? '' : 'expanded'}`}>
                &#9654;
              </span>
              <span className="category-label">{CATEGORY_LABELS[cat]}</span>
              <span className="category-count">{catIssues.length}</span>
            </button>
            {!isCollapsed && (
              <div className="category-issues">
                {catIssues.map((issue, i) => (
                  <IssueCard
                    key={i}
                    issue={issue}
                    issueIndex={issueIndexMap.get(issue) ?? i}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
