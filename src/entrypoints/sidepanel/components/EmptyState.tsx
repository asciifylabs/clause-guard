import React from 'react';

export function EmptyState() {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">🔍</div>
      <h2>No analysis available</h2>
      <p>
        Navigate to a Terms of Service page and click the toolbar icon to
        analyze.
      </p>
    </div>
  );
}
