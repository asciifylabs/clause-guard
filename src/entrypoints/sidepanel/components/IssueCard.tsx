import React from 'react';
import type { Issue } from '@/types/analysis';
import { sendMessage } from '@/utils/messaging';

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#84cc16',
  info: '#6b7280',
};

interface IssueCardProps {
  issue: Issue;
  issueIndex: number;
}

export function IssueCard({ issue, issueIndex }: IssueCardProps) {
  const handleClick = () => {
    sendMessage('scrollToHighlight', { issueIndex }).catch(() => {
      // Background may not be ready
    });
  };

  return (
    <div
      className="issue-card"
      onClick={handleClick}
      style={{ cursor: 'pointer' }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleClick();
      }}
    >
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
