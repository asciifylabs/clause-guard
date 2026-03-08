import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Use vi.hoisted so mocks are available when vi.mock factory runs (hoisted above imports)
const { mockUnload, mockCreate } = vi.hoisted(() => ({
  mockUnload: vi.fn().mockResolvedValue(undefined),
  mockCreate: vi.fn(),
}));

vi.mock('@mlc-ai/web-llm', () => ({
  CreateMLCEngine: mockCreate,
}));

import {
  initEngine,
  runChunkAnalysis,
  unloadEngine,
  isEngineReady,
} from '@/utils/llm-engine';

function makeValidResponse() {
  return {
    issues: [
      {
        category: 'dataCollection',
        severity: 'high',
        title: 'Broad data sharing',
        description: 'The service shares data with third parties.',
        sourceQuote: 'We may share your data with partners.',
      },
    ],
  };
}

function makeMockEngine(response: unknown = makeValidResponse()) {
  return {
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{ message: { content: JSON.stringify(response) } }],
        }),
      },
    },
    unload: mockUnload,
  };
}

describe('llm-engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const engine = makeMockEngine();
    mockCreate.mockResolvedValue(engine);
  });

  afterEach(async () => {
    await unloadEngine();
  });

  describe('initEngine', () => {
    it('calls CreateMLCEngine with correct model ID and progress callback', async () => {
      const onProgress = vi.fn();
      await initEngine(onProgress);

      expect(mockCreate).toHaveBeenCalledOnce();
      const [modelId, opts] = mockCreate.mock.calls[0];
      expect(modelId).toBe('Phi-3.5-mini-instruct-q4f16_1-MLC');
      expect(opts.initProgressCallback).toBe(onProgress);
      expect(opts.appConfig.useIndexedDBCache).toBe(true);
    });

    it('returns cached engine on second call (does not create again)', async () => {
      const onProgress = vi.fn();
      const engine1 = await initEngine(onProgress);
      const engine2 = await initEngine(onProgress);

      expect(engine1).toBe(engine2);
      expect(mockCreate).toHaveBeenCalledOnce();
    });
  });

  describe('runChunkAnalysis', () => {
    it('sends system prompt + user text to engine with JSON mode', async () => {
      await initEngine(vi.fn());
      const result = await runChunkAnalysis('Some ToS text here');

      const engine = await mockCreate.mock.results[0].value;
      const createCall = engine.chat.completions.create.mock.calls[0][0];

      expect(createCall.messages).toHaveLength(2);
      expect(createCall.messages[0].role).toBe('system');
      expect(createCall.messages[1].role).toBe('user');
      expect(createCall.messages[1].content).toBe('Some ToS text here');
      expect(createCall.response_format.type).toBe('json_object');
      expect(createCall.temperature).toBe(0.1);
      expect(createCall.max_tokens).toBe(2048);
    });

    it('validates response with ChunkAnalysisResult.parse and returns typed result', async () => {
      await initEngine(vi.fn());
      const result = await runChunkAnalysis('Some text');

      expect(result.issues).toHaveLength(1);
      expect(result.issues[0].category).toBe('dataCollection');
      expect(result.issues[0].severity).toBe('high');
    });

    it('throws on invalid LLM output that fails Zod validation', async () => {
      const badEngine = makeMockEngine({ notIssues: true });
      mockCreate.mockReset();
      mockCreate.mockResolvedValue(badEngine);

      await initEngine(vi.fn());
      await expect(runChunkAnalysis('Some text')).rejects.toThrow();
    });

    it('throws if engine not initialized', async () => {
      // Don't call initEngine
      await expect(runChunkAnalysis('Some text')).rejects.toThrow(
        /engine not initialized/i
      );
    });
  });

  describe('unloadEngine', () => {
    it('calls engine.unload() and clears cached reference', async () => {
      await initEngine(vi.fn());
      await unloadEngine();

      expect(mockUnload).toHaveBeenCalledOnce();
      expect(isEngineReady()).toBe(false);
    });
  });

  describe('isEngineReady', () => {
    it('returns false before init', () => {
      expect(isEngineReady()).toBe(false);
    });

    it('returns true after init', async () => {
      await initEngine(vi.fn());
      expect(isEngineReady()).toBe(true);
    });

    it('returns false after unload', async () => {
      await initEngine(vi.fn());
      await unloadEngine();
      expect(isEngineReady()).toBe(false);
    });
  });
});
