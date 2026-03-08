import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { detectCapabilities, recommendBackend } from '@/utils/capability-detector';

describe('recommendBackend', () => {
  it('returns webllm when hasWebGpu is true', () => {
    const result = recommendBackend({ hasWebGpu: true, detectedAt: Date.now() });
    expect(result).toBe('webllm');
  });

  it('returns wllama when hasWebGpu is false', () => {
    const result = recommendBackend({ hasWebGpu: false, detectedAt: Date.now() });
    expect(result).toBe('wllama');
  });

  it('honors userPref over auto-detection', () => {
    const result = recommendBackend(
      { hasWebGpu: true, detectedAt: Date.now() },
      'cloud',
    );
    expect(result).toBe('cloud');
  });
});

describe('detectCapabilities', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', { ...navigator });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns hasWebGpu false when navigator.gpu is undefined', async () => {
    vi.stubGlobal('navigator', {});
    const caps = await detectCapabilities();
    expect(caps.hasWebGpu).toBe(false);
    expect(caps.detectedAt).toBeGreaterThan(0);
  });

  it('returns hasWebGpu true when requestAdapter resolves', async () => {
    vi.stubGlobal('navigator', {
      gpu: {
        requestAdapter: vi.fn().mockResolvedValue({
          info: { device: 'test-gpu' },
        }),
      },
    });
    const caps = await detectCapabilities();
    expect(caps.hasWebGpu).toBe(true);
    expect(caps.gpuAdapterInfo).toBe('test-gpu');
  });

  it('returns hasWebGpu false when requestAdapter returns null', async () => {
    vi.stubGlobal('navigator', {
      gpu: {
        requestAdapter: vi.fn().mockResolvedValue(null),
      },
    });
    const caps = await detectCapabilities();
    expect(caps.hasWebGpu).toBe(false);
  });

  it('catches errors and returns hasWebGpu false', async () => {
    vi.stubGlobal('navigator', {
      gpu: {
        requestAdapter: vi.fn().mockRejectedValue(new Error('GPU error')),
      },
    });
    const caps = await detectCapabilities();
    expect(caps.hasWebGpu).toBe(false);
  });
});
