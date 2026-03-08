import React, { useEffect, useState } from 'react';
import { sendMessage } from '@/utils/messaging';
import { browser } from 'wxt/browser';
import type { BackendType } from '@/utils/llm-backend';

const BACKEND_LABELS: Record<BackendType, string> = {
  webllm: 'WebGPU',
  wllama: 'WASM',
  cloud: 'Cloud API',
};

const BACKEND_DOT_CLASS: Record<BackendType, string> = {
  webllm: 'backend-dot backend-dot--webgpu',
  wllama: 'backend-dot backend-dot--wasm',
  cloud: 'backend-dot backend-dot--cloud',
};

export function BackendIndicator() {
  const [backendType, setBackendType] = useState<BackendType | null>(null);

  useEffect(() => {
    sendMessage('getBackendType', undefined)
      .then((type) => setBackendType(type))
      .catch(() => {
        // Background not ready yet -- render nothing
      });
  }, []);

  if (!backendType) return null;

  return (
    <div className="backend-indicator">
      <span className={BACKEND_DOT_CLASS[backendType]} />
      <span className="backend-label">{BACKEND_LABELS[backendType]}</span>
      <button
        className="backend-settings-link"
        onClick={() => browser.runtime.openOptionsPage()}
        title="Open settings"
      >
        Settings
      </button>
      {backendType === 'wllama' && (
        <div className="backend-warning">
          WASM inference is slower than WebGPU. Analysis may take a few minutes.
        </div>
      )}
    </div>
  );
}
