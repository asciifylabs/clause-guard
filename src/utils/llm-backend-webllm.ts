/**
 * WebLLM backend adapter that delegates to the offscreen document
 * via extension messaging. Does NOT import llm-engine directly --
 * all LLM logic runs in the offscreen document context.
 */
import type { LlmBackend } from '@/utils/llm-backend';
import type { ChunkAnalysisResult } from '@/types/analysis';
import { sendMessage, onMessage } from '@/utils/messaging';

export class WebLlmBackend implements LlmBackend {
  readonly name = 'webllm';
  private removeProgressListener: (() => void) | null = null;

  async init(onProgress?: (pct: number, msg: string) => void): Promise<void> {
    if (onProgress) {
      this.removeProgressListener = onMessage(
        'modelDownloadProgress',
        ({ data }) => {
          onProgress(data.progress, data.text);
        }
      );
    }

    try {
      await sendMessage('initModel', undefined);
    } finally {
      if (this.removeProgressListener) {
        this.removeProgressListener();
        this.removeProgressListener = null;
      }
    }
  }

  async analyzeChunk(text: string): Promise<ChunkAnalysisResult> {
    return await sendMessage('analyzeChunk', {
      chunkText: text,
      chunkIndex: 0,
      totalChunks: 1,
    });
  }

  async dispose(): Promise<void> {
    if (this.removeProgressListener) {
      this.removeProgressListener();
      this.removeProgressListener = null;
    }
  }
}
