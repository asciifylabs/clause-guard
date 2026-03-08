/**
 * Abstract LLM backend interface and factory for dynamic backend loading.
 *
 * Defines the contract that WebLLM, Wllama, and Cloud backends must
 * implement. The createBackend factory uses dynamic imports to avoid
 * bundling all backends together.
 */
import type { ChunkAnalysisResult } from '@/types/analysis';

export interface LlmBackend {
  readonly name: string;
  init(onProgress?: (pct: number, msg: string) => void): Promise<void>;
  analyzeChunk(text: string): Promise<ChunkAnalysisResult>;
  dispose(): Promise<void>;
}

export type BackendType = 'webllm' | 'wllama' | 'cloud';

/**
 * Create an LLM backend instance by type.
 * Uses dynamic imports so only the selected backend is bundled/loaded.
 */
export async function createBackend(type: BackendType): Promise<LlmBackend> {
  switch (type) {
    case 'webllm': {
      const m = await import('./llm-backend-webllm');
      return new m.WebLlmBackend();
    }
    case 'wllama': {
      const m = await import('./llm-backend-wllama');
      return new m.WllamaBackend();
    }
    case 'cloud': {
      const m = await import('./llm-backend-cloud');
      return new m.CloudApiBackend();
    }
    default:
      throw new Error(`Unknown backend type: ${type}`);
  }
}
