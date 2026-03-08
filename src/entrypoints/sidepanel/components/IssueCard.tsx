import React from 'react';
import type { Issue } from '@/types/analysis';

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#84cc16',
  info: '#6b7280',
};

interface IssueCardProps {
  issue: Issue;
}

export function IssueCard({ issue }: IssueCardProps) {
  return (
    <div className="issue-card">
      <div className="issue-card-header">
        <span className="issue-title">{issue.title}</span>
        <span
          className="severity-pill"
          style={{ backgroundColor: SEVERITY_COLORS[issue.severity] }}
        >
          {issue.severity}
        </span>
      </div>
      <p className="issue-description">{issue.description}</p>
      {issue.sourceQuote && (
        <blockquote className="issue-quote">{issue.sourceQuote}</blockquote>
      )}
    </div>
  );
}
