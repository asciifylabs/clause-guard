/**
 * Wllama backend for running GGUF models via WebAssembly.
 * Uses @wllama/wllama to load and run Phi-3.5-mini-instruct
 * inference entirely in the browser without WebGPU.
 */
import { Wllama } from '@wllama/wllama';
import { ChunkAnalysisResult } from '@/types/analysis';
import { ANALYSIS_SYSTEM_PROMPT } from '@/utils/prompt';
import type { LlmBackend } from '@/utils/llm-backend';

const MODEL_URL =
  'https://huggingface.co/microsoft/Phi-3.5-mini-instruct-GGUF/resolve/main/Phi-3.5-mini-instruct-Q4_K_M.gguf';

export class WllamaBackend implements LlmBackend {
  readonly name = 'wllama';
  private wllama: Wllama | null = null;

  async init(onProgress?: (pct: number, msg: string) => void): Promise<void> {
    const wllama = new Wllama({
      'single-thread/wllama.wasm': browser.runtime.getURL(
        'wllama/single-thread/wllama.wasm'
      ),
      'multi-thread/wllama.wasm': browser.runtime.getURL(
        'wllama/multi-thread/wllama.wasm'
      ),
    });

    await wllama.loadModelFromUrl(MODEL_URL, {
      useCache: true,
      progressCallback: ({ loaded, total }) => {
        if (onProgress && total > 0) {
          const pct = Math.round((loaded / total) * 100);
          onProgress(pct, `Downloading model: ${pct}%`);
        }
      },
    });

    this.wllama = wllama;
  }

  async analyzeChunk(text: string): Promise<ChunkAnalysisResult> {
    if (!this.wllama) {
      throw new Error('WllamaBackend not initialized. Call init() first.');
    }

    const systemContent =
      ANALYSIS_SYSTEM_PROMPT + '\n\nYou MUST respond with valid JSON only.';
    const messages = [
      { role: 'system' as const, content: systemContent },
      { role: 'user' as const, content: text },
    ];

    // First attempt
    const response = await this.wllama.createChatCompletion(messages, {
      nPredict: 2048,
      sampling: { temp: 0.1 },
    });

    try {
      return ChunkAnalysisResult.parse(JSON.parse(response));
    } catch {
      // Retry with assistant prefill and lower temperature
      const retryMessages = [
        ...messages,
        { role: 'assistant' as const, content: '{"issues": [' },
      ];

      const retryResponse = await this.wllama.createChatCompletion(
        retryMessages,
        {
          nPredict: 2048,
          sampling: { temp: 0 },
        }
      );

      try {
        const fullJson = '{"issues": [' + retryResponse;
        return ChunkAnalysisResult.parse(JSON.parse(fullJson));
      } catch {
        return { issues: [] };
      }
    }
  }

  async dispose(): Promise<void> {
    this.wllama = null;
  }
}
