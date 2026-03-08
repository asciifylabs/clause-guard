import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock prompt module
vi.mock('@/utils/prompt', () => ({
  ANALYSIS_SYSTEM_PROMPT: 'Test system prompt',
}));

// Mock fetch
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

import { CloudApiBackend } from '@/utils/llm-backend-cloud';

describe('CloudApiBackend', () => {
  let backend: CloudApiBackend;
  let storageSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    backend = new CloudApiBackend();
    // Spy on the WXT-provided browser.storage.local.get
    storageSpy = vi
      .spyOn(browser.storage.local, 'get')
      .mockResolvedValue({});
  });

  describe('init', () => {
    it('reads API key from storage', async () => {
      storageSpy.mockResolvedValueOnce({
        cloudApiKey: 'sk-test-key',
      });
      await backend.init();

      expect(browser.storage.local.get).toHaveBeenCalledWith([
        'cloudApiKey',
        'cloudEndpoint',
      ]);
    });

    it('throws when no API key configured', async () => {
      storageSpy.mockResolvedValueOnce({});
      await expect(backend.init()).rejects.toThrow(
        'No cloud API key configured'
      );
    });

    it('uses default endpoint when none configured', async () => {
      storageSpy.mockResolvedValueOnce({
        cloudApiKey: 'sk-test-key',
      });
      await backend.init();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [
              { message: { content: '{"issues": []}' } },
            ],
          }),
      });
      await backend.analyzeChunk('test');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.openai.com/v1/chat/completions',
        expect.any(Object)
      );
    });
  });

  describe('analyzeChunk', () => {
    beforeEach(async () => {
      storageSpy.mockResolvedValueOnce({
        cloudApiKey: 'sk-test-key',
      });
      await backend.init();
    });

    it('sends correct request format', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [
              { message: { content: '{"issues": []}' } },
            ],
          }),
      });

      await backend.analyzeChunk('test tos text');

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer sk-test-key',
          }),
        })
      );

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.model).toBe('gpt-4o-mini');
      expect(body.response_format).toEqual({ type: 'json_object' });
      expect(body.temperature).toBe(0.1);
      expect(body.max_tokens).toBe(2048);
      expect(body.messages).toHaveLength(2);
      expect(body.messages[0].role).toBe('system');
      expect(body.messages[1].content).toBe('test tos text');
    });

    it('parses valid response into ChunkAnalysisResult', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    issues: [
                      {
                        category: 'dataCollection',
                        severity: 'high',
                        title: 'Data sharing',
                        description: 'Shares data',
                        sourceQuote: 'we share',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
      });

      const result = await backend.analyzeChunk('test');
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0].category).toBe('dataCollection');
    });

    it('throws on non-200 response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
      });

      await expect(backend.analyzeChunk('test')).rejects.toThrow(
        'Cloud API error: 401 Unauthorized'
      );
    });
  });
});
