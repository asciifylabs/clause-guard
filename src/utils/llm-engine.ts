/**
 * WebLLM engine wrapper for running Phi-3.5-mini inference in the
 * offscreen document. Handles engine lifecycle (init, inference,
 * unload) with JSON-mode structured output and Zod validation.
 */
import { CreateMLCEngine, type MLCEngine, type InitProgressReport } from '@mlc-ai/web-llm';
import { ChunkAnalysisResult } from '@/types/analysis';
import { ANALYSIS_SYSTEM_PROMPT, getChunkAnalysisSchemaStr } from '@/utils/prompt';

const MODEL_ID = 'Phi-3.5-mini-instruct-q4f16_1-MLC';

let engine: MLCEngine | null = null;

export type ProgressCallback = (progress: InitProgressReport) => void;

/**
 * Initialize the WebLLM engine with the Phi-3.5-mini model.
 * Returns cached engine if already initialized.
 */
export async function initEngine(onProgress: ProgressCallback): Promise<MLCEngine> {
  if (engine) return engine;

  engine = await CreateMLCEngine(MODEL_ID, {
    initProgressCallback: onProgress,
    appConfig: { useIndexedDBCache: true },
  });

  return engine;
}

/**
 * Run chunk analysis on the provided text using the loaded model.
 * Returns Zod-validated ChunkAnalysisResult.
 * Throws if engine not initialized or if LLM output fails validation.
 */
export async function runChunkAnalysis(chunkText: string): Promise<ChunkAnalysisResult> {
  if (!engine) {
    throw new Error('Engine not initialized. Call initEngine() first.');
  }

  const response = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: ANALYSIS_SYSTEM_PROMPT },
      { role: 'user', content: chunkText },
    ],
    response_format: {
      type: 'json_object',
      schema: getChunkAnalysisSchemaStr(),
    },
    temperature: 0.1,
    max_tokens: 2048,
  });

  const content = response.choices[0].message.content!;
  return ChunkAnalysisResult.parse(JSON.parse(content));
}

/**
 * Unload the engine and free resources.
 */
export async function unloadEngine(): Promise<void> {
  await engine?.unload();
  engine = null;
}

/**
 * Check if the engine is initialized and ready for inference.
 */
export function isEngineReady(): boolean {
  return engine !== null;
}
