import React, { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';

type PreferredBackend = '' | 'webllm' | 'wllama' | 'cloud';

export default function App() {
  const [apiKey, setApiKey] = useState('');
  const [endpoint, setEndpoint] = useState(
    'https://api.openai.com/v1/chat/completions',
  );
  const [preferredBackend, setPreferredBackend] = useState<PreferredBackend>(
    '',
  );
  const [saved, setSaved] = useState(false);

  // Load stored values on mount
  useEffect(() => {
    browser.storage.local
      .get(['cloudApiKey', 'cloudEndpoint', 'preferredBackend'])
      .then((result) => {
        if (result.cloudApiKey) setApiKey(result.cloudApiKey as string);
        if (result.cloudEndpoint) setEndpoint(result.cloudEndpoint as string);
        if (result.preferredBackend)
          setPreferredBackend(result.preferredBackend as PreferredBackend);
      });
  }, []);

  const handleSave = async () => {
    await browser.storage.local.set({
      cloudApiKey: apiKey,
      cloudEndpoint: endpoint,
      preferredBackend,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="options-container">
      <h1>Clause Guard Options</h1>

      <section className="options-section">
        <h2>Inference Backend</h2>
        <p className="section-description">
          Choose how Clause Guard analyzes Terms of Service documents.
        </p>

        <label className="radio-option">
          <input
            type="radio"
            name="backend"
            value=""
            checked={preferredBackend === ''}
            onChange={() => setPreferredBackend('')}
          />
          <span className="radio-label">
            <strong>Auto-detect</strong> (recommended)
            <span className="radio-help">
              Uses WebGPU when available, falls back to WASM otherwise
            </span>
          </span>
        </label>

        <label className="radio-option">
          <input
            type="radio"
            name="backend"
            value="webllm"
            checked={preferredBackend === 'webllm'}
            onChange={() => setPreferredBackend('webllm')}
          />
          <span className="radio-label">
            <strong>WebGPU (WebLLM)</strong>
            <span className="radio-help">
              Fast GPU-accelerated inference. Requires a WebGPU-capable browser.
            </span>
          </span>
        </label>

        <label className="radio-option">
          <input
            type="radio"
            name="backend"
            value="wllama"
            checked={preferredBackend === 'wllama'}
            onChange={() => setPreferredBackend('wllama')}
          />
          <span className="radio-label">
            <strong>WASM (Wllama)</strong>
            <span className="radio-help">
              Slower than WebGPU but works on all browsers
            </span>
          </span>
        </label>

        <label className="radio-option">
          <input
            type="radio"
            name="backend"
            value="cloud"
            checked={preferredBackend === 'cloud'}
            onChange={() => setPreferredBackend('cloud')}
          />
          <span className="radio-label">
            <strong>Cloud API</strong>
            <span className="radio-help">
              Requires an API key. Your ToS text is sent to the API endpoint.
            </span>
          </span>
        </label>
      </section>

      <section className="options-section">
        <h2>Cloud API Configuration</h2>
        <p className="section-description">
          Required when using the Cloud API backend. Optional otherwise.
        </p>

        <div className="form-field">
          <label htmlFor="api-key">API Key</label>
          <input
            id="api-key"
            type="password"
            placeholder="sk-..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
        </div>

        <div className="form-field">
          <label htmlFor="endpoint">Endpoint</label>
          <input
            id="endpoint"
            type="text"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
          />
          <p className="field-help">
            Any OpenAI-compatible API endpoint works (OpenAI, OpenRouter, local
            Ollama, etc.)
          </p>
        </div>
      </section>

      <div className="save-row">
        <button className="save-button" onClick={handleSave}>
          Save
        </button>
        {saved && <span className="saved-flash">Saved!</span>}
      </div>
    </div>
  );
}
