import { describe, it, expect } from 'vitest';
import { chunkSections, type DocumentChunk } from '@/utils/chunker';
import type { TextSection } from '@/types/extraction';
import { z } from 'zod';
import {
  ChunkAnalysisResult,
  IssueCategory,
  IssueSeverity,
  Issue,
} from '@/types/analysis';

// ── Chunker tests ──

describe('chunkSections', () => {
  it('single section under limit produces one chunk', () => {
    const sections: TextSection[] = [
      { heading: 'Privacy', content: 'We collect data.', index: 0 },
    ];
    const chunks = chunkSections(sections);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].index).toBe(0);
    expect(chunks[0].text).toContain('Privacy');
    expect(chunks[0].text).toContain('We collect data.');
    expect(chunks[0].sectionIndices).toEqual([0]);
  });

  it('multiple small sections pack into one chunk', () => {
    const sections: TextSection[] = [
      { heading: 'A', content: 'Short A.', index: 0 },
      { heading: 'B', content: 'Short B.', index: 1 },
      { heading: 'C', content: 'Short C.', index: 2 },
    ];
    const chunks = chunkSections(sections);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].sectionIndices).toEqual([0, 1, 2]);
  });

  it('oversized combined sections split into multiple chunks', () => {
    // Create sections that together exceed 12000 chars
    const longContent = 'x'.repeat(7000);
    const sections: TextSection[] = [
      { heading: 'A', content: longContent, index: 0 },
      { heading: 'B', content: longContent, index: 1 },
      { heading: 'C', content: longContent, index: 2 },
    ];
    const chunks = chunkSections(sections);
    expect(chunks.length).toBeGreaterThan(1);
    // Each chunk should have sectionIndices
    for (const chunk of chunks) {
      expect(chunk.sectionIndices.length).toBeGreaterThan(0);
    }
  });

  it('empty sections array produces empty chunks array', () => {
    const chunks = chunkSections([]);
    expect(chunks).toEqual([]);
  });

  it('single oversized section still produces a chunk (no infinite loop)', () => {
    const hugeContent = 'y'.repeat(15000);
    const sections: TextSection[] = [
      { heading: 'Huge', content: hugeContent, index: 0 },
    ];
    const chunks = chunkSections(sections);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toContain(hugeContent);
    expect(chunks[0].sectionIndices).toEqual([0]);
  });
});

// ── Zod schema tests ──

describe('Analysis Zod Schemas', () => {
  it('ChunkAnalysisResult validates valid issue JSON', () => {
    const valid = {
      issues: [
        {
          category: 'dataCollection',
          severity: 'high',
          title: 'Broad data collection',
          description: 'Collects all user data.',
          sourceQuote: 'We collect everything.',
        },
      ],
    };
    const result = ChunkAnalysisResult.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it('ChunkAnalysisResult rejects missing required fields', () => {
    const invalid = {
      issues: [
        {
          category: 'dataCollection',
          // missing severity, title, description, sourceQuote
        },
      ],
    };
    const result = ChunkAnalysisResult.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('IssueCategory enum only accepts four defined categories', () => {
    expect(IssueCategory.safeParse('dataCollection').success).toBe(true);
    expect(IssueCategory.safeParse('rightsAndIP').success).toBe(true);
    expect(IssueCategory.safeParse('unusualClauses').success).toBe(true);
    expect(IssueCategory.safeParse('vagueLanguage').success).toBe(true);
    expect(IssueCategory.safeParse('other').success).toBe(false);
    expect(IssueCategory.safeParse('').success).toBe(false);
  });

  it('Issue allows optional sectionIndex', () => {
    const withIndex = {
      category: 'rightsAndIP',
      severity: 'medium',
      title: 'IP transfer',
      description: 'Transfers IP.',
      sourceQuote: 'You grant us...',
      sectionIndex: 3,
    };
    const withoutIndex = {
      category: 'rightsAndIP',
      severity: 'medium',
      title: 'IP transfer',
      description: 'Transfers IP.',
      sourceQuote: 'You grant us...',
    };
    expect(Issue.safeParse(withIndex).success).toBe(true);
    expect(Issue.safeParse(withoutIndex).success).toBe(true);
  });
});
