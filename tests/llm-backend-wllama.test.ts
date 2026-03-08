import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock browser.runtime.getURL
vi.stubGlobal('browser', {
  runtime: {
    getURL: vi.fn((path: string) => `chrome-extension://fake-id/${path}`),
  },
});

// Mock @wllama/wllama
const mockLoadModelFromUrl = vi.fn().mockResolvedValue(undefined);
const mockCreateChatCompletion = vi.fn();
vi.mock('@wllama/wllama', () => ({
  Wllama: vi.fn().mockImplementation(() => ({
    loadModelFromUrl: mockLoadModelFromUrl,
    createChatCompletion: mockCreateChatCompletion,
  })),
}));

// Mock prompt module
vi.mock('@/utils/prompt', () => ({
  ANALYSIS_SYSTEM_PROMPT: 'Test system prompt',
}));

import { WllamaBackend } from '@/utils/llm-backend-wllama';
import { Wllama } from '@wllama/wllama';

describe('WllamaBackend', () => {
  let backend: WllamaBackend;

  beforeEach(() => {
    vi.clearAllMocks();
    backend = new WllamaBackend();
  });

  describe('init', () => {
    it('creates Wllama instance with WASM paths from browser.runtime.getURL', async () => {
      await backend.init();

      expect(Wllama).toHaveBeenCalledWith(
        expect.objectContaining({
          'single-thread/wllama.wasm': expect.stringContaining(
            'wllama/single-thread/wllama.wasm'
          ),
          'multi-thread/wllama.wasm': expect.stringContaining(
            'wllama/multi-thread/wllama.wasm'
          ),
        })
      );
    });

    it('calls loadModelFromUrl with model URL and useCache: true', async () => {
      await backend.init();

      expect(mockLoadModelFromUrl).toHaveBeenCalledWith(
        expect.stringContaining('Phi-3.5-mini-instruct-Q4_K_M.gguf'),
        expect.objectContaining({ useCache: true })
      );
    });

    it('reports progress via onProgress callback', async () => {
      mockLoadModelFromUrl.mockImplementation(
        async (
          _url: string,
          opts: {
            progressCallback: (opts: {
              loaded: number;
              total: number;
            }) => void;
          }
        ) => {
          opts.progressCallback({ loaded: 50, total: 100 });
          opts.progressCallback({ loaded: 100, total: 100 });
        }
      );

      const onProgress = vi.fn();
      await backend.init(onProgress);

      expect(onProgress).toHaveBeenCalledWith(50, 'Downloading model: 50%');
      expect(onProgress).toHaveBeenCalledWith(100, 'Downloading model: 100%');
    });
  });

  describe('analyzeChunk', () => {
    it('throws if not initialized', async () => {
      await expect(backend.analyzeChunk('test')).rejects.toThrow(
        'not initialized'
      );
    });

    it('parses valid JSON response into ChunkAnalysisResult', async () => {
      const validResponse = JSON.stringify({
        issues: [
          {
            category: 'dataCollection',
            severity: 'high',
            title: 'Data sharing',
            description: 'Shares data with third parties',
            sourceQuote: 'we share your data',
          },
        ],
      });
      mockCreateChatCompletion.mockResolvedValue(validResponse);

      await backend.init();
      const result = await backend.analyzeChunk('some tos text');

      expect(result.issues).toHaveLength(1);
      expect(result.issues[0].category).toBe('dataCollection');
    });

    it('retries once on invalid JSON, then returns empty issues on second failure', async () => {
      mockCreateChatCompletion
        .mockResolvedValueOnce('not valid json')
        .mockResolvedValueOnce('still not valid');

      await backend.init();
      const result = await backend.analyzeChunk('some tos text');

      expect(result).toEqual({ issues: [] });
      expect(mockCreateChatCompletion).toHaveBeenCalledTimes(2);
    });

    it('retries with assistant prefill on first parse failure', async () => {
      // First call returns invalid JSON, second returns valid continuation
      mockCreateChatCompletion
        .mockResolvedValueOnce('not json')
        .mockResolvedValueOnce(
          '{"category":"dataCollection","severity":"low","title":"Test","description":"Test desc","sourceQuote":"quote"}]}'
        );

      await backend.init();
      const result = await backend.analyzeChunk('some tos text');

      // Second call should include assistant prefill message
      const secondCallMessages =
        mockCreateChatCompletion.mock.calls[1][0];
      expect(secondCallMessages).toContainEqual({
        role: 'assistant',
        content: '{"issues": [',
      });
      expect(result.issues).toHaveLength(1);
    });
  });

  describe('dispose', () => {
    it('sets internal state to null (analyzeChunk throws after dispose)', async () => {
      await backend.init();
      await backend.dispose();

      await expect(backend.analyzeChunk('test')).rejects.toThrow(
        'not initialized'
      );
    });
  });
});
