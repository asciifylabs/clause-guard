/**
 * Hardware capability detection for LLM backend selection.
 *
 * Probes WebGPU availability via navigator.gpu and recommends
 * the best backend (webllm for WebGPU, wllama as fallback).
 */
import type { BackendType } from '@/utils/llm-backend';

export interface Capabilities {
  hasWebGpu: boolean;
  gpuAdapterInfo?: string;
  detectedAt: number;
}

/**
 * Detect hardware capabilities by probing WebGPU.
 * Returns hasWebGpu: false on any error or missing API.
 */
export async function detectCapabilities(): Promise<Capabilities> {
  try {
    if (!navigator.gpu) {
      return { hasWebGpu: false, detectedAt: Date.now() };
    }

    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return { hasWebGpu: false, detectedAt: Date.now() };
    }

    const info = (adapter as GPUAdapter & { info?: { device?: string } }).info;
    const gpuAdapterInfo = info?.device ?? 'unknown';

    return { hasWebGpu: true, gpuAdapterInfo, detectedAt: Date.now() };
  } catch {
    return { hasWebGpu: false, detectedAt: Date.now() };
  }
}

/**
 * Recommend the best backend based on detected capabilities.
 * User preference overrides auto-detection when provided.
 */
export function recommendBackend(
  caps: Capabilities,
  userPref?: BackendType,
): BackendType {
  if (userPref) {
    return userPref;
  }
  return caps.hasWebGpu ? 'webllm' : 'wllama';
}
