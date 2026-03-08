/**
 * Cloud API backend for LLM analysis via OpenAI-compatible endpoints.
 * Reads API key and endpoint from browser.storage.local, sends
 * chat completion requests with JSON mode, validates with Zod.
 */
import { ChunkAnalysisResult } from '@/types/analysis';
import { ANALYSIS_SYSTEM_PROMPT } from '@/utils/prompt';
import type { LlmBackend } from '@/utils/llm-backend';

const DEFAULT_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

export class CloudApiBackend implements LlmBackend {
  readonly name = 'cloud';
  private apiKey = '';
  private endpoint = '';

  async init(): Promise<void> {
    const stored = await browser.storage.local.get([
      'cloudApiKey',
      'cloudEndpoint',
    ]);
    this.endpoint =
      (stored.cloudEndpoint as string) || DEFAULT_ENDPOINT;
    this.apiKey = (stored.cloudApiKey as string) || '';

    if (!this.apiKey) {
      throw new Error(
        'No cloud API key configured. Set one in extension options.'
      );
    }
  }

  async analyzeChunk(text: string): Promise<ChunkAnalysisResult> {
    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: ANALYSIS_SYSTEM_PROMPT },
          { role: 'user', content: text },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
        max_tokens: 2048,
      }),
    });

    if (!res.ok) {
      throw new Error(`Cloud API error: ${res.status} ${res.statusText}`);
    }

    const data = await res.json();
    const content = data.choices[0].message.content;
    return ChunkAnalysisResult.parse(JSON.parse(content));
  }

  async dispose(): Promise<void> {
    // No-op: no persistent resources to clean up
  }
}
