import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { AnalysisResult } from '@/types/analysis';

// Mock idb-keyval
const mockStore = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: vi.fn((key: string) => Promise.resolve(mockStore.get(key) ?? undefined)),
  set: vi.fn((key: string, value: unknown) => {
    mockStore.set(key, value);
    return Promise.resolve();
  }),
  del: vi.fn((key: string) => {
    mockStore.delete(key);
    return Promise.resolve();
  }),
}));

const fakeResult: AnalysisResult = {
  issues: [],
  summary: 'Test summary',
  analyzedAt: Date.now(),
  modelId: 'test-model',
  documentTitle: 'Test Doc',
  sourceUrl: 'https://example.com/tos',
};

describe('hashContent', () => {
  it('produces consistent hash for same input', async () => {
    const { hashContent } = await import('@/utils/cache');
    const hash1 = hashContent('hello world');
    const hash2 = hashContent('hello world');
    expect(hash1).toBe(hash2);
    expect(typeof hash1).toBe('string');
  });

  it('produces different hashes for different inputs', async () => {
    const { hashContent } = await import('@/utils/cache');
    const hash1 = hashContent('hello world');
    const hash2 = hashContent('goodbye world');
    expect(hash1).not.toBe(hash2);
  });
});

describe('getCachedResult / setCachedResult', () => {
  beforeEach(() => {
    mockStore.clear();
    vi.restoreAllMocks();
  });

  it('returns null when no entry exists for URL', async () => {
    const { getCachedResult } = await import('@/utils/cache');
    const result = await getCachedResult('https://example.com/tos', 'abc123');
    expect(result).toBeNull();
  });

  it('returns AnalysisResult when valid cache hit', async () => {
    const { getCachedResult, setCachedResult } = await import('@/utils/cache');
    const contentHash = 'abc123';
    await setCachedResult('https://example.com/tos', contentHash, fakeResult);
    const result = await getCachedResult('https://example.com/tos', contentHash);
    expect(result).toEqual(fakeResult);
  });

  it('returns null when content hash differs', async () => {
    const { getCachedResult, setCachedResult } = await import('@/utils/cache');
    await setCachedResult('https://example.com/tos', 'hash1', fakeResult);
    const result = await getCachedResult('https://example.com/tos', 'hash2');
    expect(result).toBeNull();
  });

  it('returns null and deletes entry when TTL expired', async () => {
    const { getCachedResult } = await import('@/utils/cache');
    const { del } = await import('idb-keyval');

    // Manually insert an expired entry
    const eightDaysAgo = Date.now() - 8 * 24 * 60 * 60 * 1000;
    mockStore.set('cg:https://example.com/tos', {
      result: fakeResult,
      cachedAt: eightDaysAgo,
      contentHash: 'abc123',
    });

    const result = await getCachedResult('https://example.com/tos', 'abc123');
    expect(result).toBeNull();
    expect(del).toHaveBeenCalledWith('cg:https://example.com/tos');
  });

  it('returns result when within TTL', async () => {
    const { getCachedResult } = await import('@/utils/cache');

    // Manually insert a recent entry
    const oneDayAgo = Date.now() - 1 * 24 * 60 * 60 * 1000;
    mockStore.set('cg:https://example.com/recent', {
      result: fakeResult,
      cachedAt: oneDayAgo,
      contentHash: 'fresh',
    });

    const result = await getCachedResult('https://example.com/recent', 'fresh');
    expect(result).toEqual(fakeResult);
  });
});
