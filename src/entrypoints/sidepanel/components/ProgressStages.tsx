import React from 'react';

const PROGRESS_LABELS: Record<string, string> = {
  extracting: 'Extracting text...',
  loading: 'Loading AI model...',
  analyzing: 'Analyzing clauses...',
  complete: 'Analysis complete',
};

interface ProgressStagesProps {
  phase: string;
  chunksComplete: number;
  chunksTotal: number;
}

export function ProgressStages({
  phase,
  chunksComplete,
  chunksTotal,
}: ProgressStagesProps) {
  const label = PROGRESS_LABELS[phase] ?? 'Starting analysis...';
  const percent =
    chunksTotal > 0 ? Math.round((chunksComplete / chunksTotal) * 100) : 0;

  return (
    <div className="progress-stages">
      <p className="progress-label">{label}</p>
      {phase === 'analyzing' && chunksTotal > 0 && (
        <p className="progress-detail">
          {chunksComplete} / {chunksTotal} chunks
        </p>
      )}
      <div className="progress-bar-track">
        <div
          className="progress-bar-fill"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
