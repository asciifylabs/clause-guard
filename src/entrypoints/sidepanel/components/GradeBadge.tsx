import React from 'react';
import { GRADE_COLORS, type LetterGrade } from '@/utils/grading';

const RISK_LABELS: Record<LetterGrade, string> = {
  A: 'Low Risk',
  B: 'Low Risk',
  C: 'Moderate Risk',
  D: 'High Risk',
  F: 'High Risk',
};

interface GradeBadgeProps {
  grade: LetterGrade;
}

export function GradeBadge({ grade }: GradeBadgeProps) {
  return (
    <div className="grade-badge-container">
      <div
        className="grade-badge"
        style={{ backgroundColor: GRADE_COLORS[grade] }}
      >
        {grade}
      </div>
      <span className="grade-risk-label">{RISK_LABELS[grade]}</span>
    </div>
  );
}
