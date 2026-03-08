import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock browser globals needed by backends
vi.stubGlobal('browser', {
  runtime: {
    getURL: vi.fn((path: string) => `chrome-extension://test/${path}`),
  },
  storage: {
    local: {
      get: vi.fn(() =>
        Promise.resolve({ cloudApiKey: 'sk-test' })
      ),
    },
  },
});

// Mock backend modules
vi.mock('@/utils/llm-backend-webllm', () => ({
  WebLlmBackend: class {
    readonly name = 'webllm';
    async init() {}
    async analyzeChunk() {
      return { issues: [] };
    }
    async dispose() {}
  },
}));

vi.mock('@/utils/llm-backend-wllama', () => ({
  WllamaBackend: class {
    readonly name = 'wllama';
    async init() {}
    async analyzeChunk() {
      return { issues: [] };
    }
    async dispose() {}
  },
}));

vi.mock('@/utils/llm-backend-cloud', () => ({
  CloudApiBackend: class {
    readonly name = 'cloud';
    async init() {}
    async analyzeChunk() {
      return { issues: [] };
    }
    async dispose() {}
  },
}));

import { createBackend } from '@/utils/llm-backend';

describe('createBackend factory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates WebLlmBackend for type "webllm"', async () => {
    const backend = await createBackend('webllm');
    expect(backend.name).toBe('webllm');
  });

  it('creates WllamaBackend for type "wllama"', async () => {
    const backend = await createBackend('wllama');
    expect(backend.name).toBe('wllama');
  });

  it('creates CloudApiBackend for type "cloud"', async () => {
    const backend = await createBackend('cloud');
    expect(backend.name).toBe('cloud');
  });

  it('throws on unknown backend type', async () => {
    await expect(
      createBackend('unknown' as never)
    ).rejects.toThrow('Unknown backend type');
  });
});
