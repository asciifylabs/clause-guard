import React, { useEffect, useRef, useState } from 'react';
import type { AnalysisResult } from '@/types/analysis';
import { sendMessage, onMessage } from '@/utils/messaging';
import { calculateGrade } from '@/utils/grading';
import { EmptyState } from './components/EmptyState';
import { ProgressStages } from './components/ProgressStages';
import { GradeBadge } from './components/GradeBadge';
import { IssueList } from './components/IssueList';
import { BackendIndicator } from './components/BackendIndicator';

type PanelState =
  | { status: 'idle' }
  | {
      status: 'progress';
      phase: string;
      chunksComplete: number;
      chunksTotal: number;
    }
  | { status: 'complete'; result: AnalysisResult }
  | { status: 'error'; message: string };

export default function App() {
  const [state, setState] = useState<PanelState>({ status: 'idle' });
  const activeTabId = useRef<number | null>(null);

  // 1. Message listeners
  useEffect(() => {
    const removeProgress = onMessage('analysisProgress', ({ data }) => {
      // analysisProgress has no tabId -- always update since only one analysis runs
      setState({
        status: 'progress',
        phase: data.phase,
        chunksComplete: data.chunksComplete,
        chunksTotal: data.chunksTotal,
      });
    });

    const removeComplete = onMessage('analysisComplete', ({ data }) => {
      if (data.tabId === activeTabId.current) {
        setState({ status: 'complete', result: data.result });
      }
    });

    return () => {
      removeProgress();
      removeComplete();
    };
  }, []);

  // 2. Initial load -- query active tab and fetch existing result
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (!tab?.id) return;
      activeTabId.current = tab.id;

      sendMessage('getAnalysisResult', { tabId: tab.id })
        .then((result) => {
          if (result) {
            setState({ status: 'complete', result });
          }
        })
        .catch(() => {
          // Background may not be ready yet -- stay idle
        });
    });
  }, []);

  // 3. Tab switch listener
  useEffect(() => {
    const listener = (activeInfo: chrome.tabs.TabActiveInfo) => {
      activeTabId.current = activeInfo.tabId;
      setState({ status: 'idle' });

      sendMessage('getAnalysisResult', { tabId: activeInfo.tabId })
        .then((result) => {
          if (result) {
            setState({ status: 'complete', result });
          }
        })
        .catch(() => {
          // Stay idle on error
        });
    };

    chrome.tabs.onActivated.addListener(listener);
    return () => {
      chrome.tabs.onActivated.removeListener(listener);
    };
  }, []);

  // Render based on status
  if (state.status === 'idle') {
    return <EmptyState />;
  }

  if (state.status === 'progress') {
    return (
      <>
        <ProgressStages
          phase={state.phase}
          chunksComplete={state.chunksComplete}
          chunksTotal={state.chunksTotal}
        />
        <BackendIndicator />
      </>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="error-state">
        <h2>Analysis Error</h2>
        <p>{state.message}</p>
      </div>
    );
  }

  // status === 'complete'
  const { result } = state;
  const grade = calculateGrade(result.issues);

  return (
    <div className="results-container">
      <h1 className="document-title">{result.documentTitle}</h1>
      <GradeBadge grade={grade} />
      <BackendIndicator />
      <p className="summary-text">{result.summary}</p>
      <IssueList issues={result.issues} />
    </div>
  );
}
