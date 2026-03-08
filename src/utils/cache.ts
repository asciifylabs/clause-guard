/**
 * IndexedDB-backed analysis result cache.
 *
 * Caches AnalysisResult keyed by URL + content hash with 7-day TTL.
 * Uses idb-keyval for simple key-value IndexedDB access.
 */
import { get, set, del } from 'idb-keyval';
import type { AnalysisResult } from '@/types/analysis';

/** Cache entries expire after 7 days. */
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface CachedResult {
  result: AnalysisResult;
  cachedAt: number;
  contentHash: string;
}

/**
 * FNV-1a hash for content fingerprinting.
 * Fast, simple, no crypto dependency needed.
 */
export function hashContent(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = (hash * 16777619) >>> 0;
  }
  return hash.toString(36);
}

/**
 * Retrieve a cached analysis result for the given URL and content hash.
 * Returns null if not found, content changed, or TTL expired.
 */
export async function getCachedResult(
  url: string,
  contentHash: string,
): Promise<AnalysisResult | null> {
  const cached = await get<CachedResult>(`cg:${url}`);
  if (!cached) return null;

  // Content changed -- invalidate
  if (cached.contentHash !== contentHash) return null;

  // TTL expired -- delete and invalidate
  if (Date.now() - cached.cachedAt > CACHE_TTL_MS) {
    await del(`cg:${url}`);
    return null;
  }

  return cached.result;
}

/**
 * Store an analysis result in the cache.
 */
export async function setCachedResult(
  url: string,
  contentHash: string,
  result: AnalysisResult,
): Promise<void> {
  await set(`cg:${url}`, {
    result,
    cachedAt: Date.now(),
    contentHash,
  } satisfies CachedResult);
}
