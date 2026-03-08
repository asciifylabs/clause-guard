import { describe, it, expect, vi } from 'vitest';
import { aggregateChunkResults } from '@/utils/aggregator';
import { ANALYSIS_SYSTEM_PROMPT, getChunkAnalysisSchemaStr } from '@/utils/prompt';
import type { ChunkAnalysisResult } from '@/types/analysis';

const META = {
  documentTitle: 'Test ToS',
  sourceUrl: 'https://example.com/tos',
  modelId: 'Phi-3.5-mini-instruct-q4f16_1-MLC',
};

// ── Aggregator tests ──

describe('aggregateChunkResults', () => {
  it('empty chunk results produce AnalysisResult with empty issues and fallback summary', () => {
    const result = aggregateChunkResults([], META);
    expect(result.issues).toEqual([]);
    expect(result.summary).toBe('No significant issues found.');
    expect(result.documentTitle).toBe(META.documentTitle);
    expect(result.sourceUrl).toBe(META.sourceUrl);
    expect(result.modelId).toBe(META.modelId);
    expect(typeof result.analyzedAt).toBe('number');
  });

  it('single chunk result passes through issues unchanged', () => {
    const chunk: ChunkAnalysisResult = {
      issues: [
        {
          category: 'dataCollection',
          severity: 'high',
          title: 'Data sharing',
          description: 'Shares data with third parties.',
          sourceQuote: 'We share your data with partners.',
        },
      ],
    };
    const result = aggregateChunkResults([chunk], META);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].title).toBe('Data sharing');
  });

  it('duplicate issues (same category + similar sourceQuote prefix) are deduplicated, keeping highest severity', () => {
    const chunks: ChunkAnalysisResult[] = [
      {
        issues: [
          {
            category: 'dataCollection',
            severity: 'medium',
            title: 'Data sharing (chunk 1)',
            description: 'Shares data.',
            sourceQuote: 'We share your data with partners and affiliates for marketing purposes.',
          },
        ],
      },
      {
        issues: [
          {
            category: 'dataCollection',
            severity: 'high',
            title: 'Data sharing (chunk 2)',
            description: 'Shares data broadly.',
            sourceQuote: 'We share your data with partners and affiliates for marketing purposes.',
          },
        ],
      },
    ];
    const result = aggregateChunkResults(chunks, META);
    expect(result.issues).toHaveLength(1);
    // Should keep the high severity version
    expect(result.issues[0].severity).toBe('high');
  });

  it('summary counts issues by category correctly', () => {
    const chunks: ChunkAnalysisResult[] = [
      {
        issues: [
          {
            category: 'dataCollection',
            severity: 'high',
            title: 'A',
            description: 'd',
            sourceQuote: 'q1',
          },
          {
            category: 'dataCollection',
            severity: 'medium',
            title: 'B',
            description: 'd',
            sourceQuote: 'q2 different quote entirely',
          },
          {
            category: 'unusualClauses',
            severity: 'low',
            title: 'C',
            description: 'd',
            sourceQuote: 'q3',
          },
        ],
      },
    ];
    const result = aggregateChunkResults(chunks, META);
    expect(result.summary).toContain('2 data collection concern(s)');
    expect(result.summary).toContain('1 unusual clause(s)');
  });

  it('metadata (documentTitle, sourceUrl, modelId, analyzedAt) are set correctly', () => {
    const result = aggregateChunkResults([], META);
    expect(result.documentTitle).toBe('Test ToS');
    expect(result.sourceUrl).toBe('https://example.com/tos');
    expect(result.modelId).toBe('Phi-3.5-mini-instruct-q4f16_1-MLC');
    expect(result.analyzedAt).toBeGreaterThan(0);
  });
});

// ── Prompt tests ──

describe('Prompt exports', () => {
  it('ANALYSIS_SYSTEM_PROMPT contains all four category names', () => {
    expect(ANALYSIS_SYSTEM_PROMPT).toContain('dataCollection');
    expect(ANALYSIS_SYSTEM_PROMPT).toContain('rightsAndIP');
    expect(ANALYSIS_SYSTEM_PROMPT).toContain('unusualClauses');
    expect(ANALYSIS_SYSTEM_PROMPT).toContain('vagueLanguage');
  });

  it('getChunkAnalysisSchemaStr() returns valid JSON string that parses as JSON Schema', () => {
    const schemaStr = getChunkAnalysisSchemaStr();
    expect(typeof schemaStr).toBe('string');
    const parsed = JSON.parse(schemaStr);
    // Should be a valid JSON Schema object with properties or $schema
    expect(parsed).toHaveProperty('type');
    expect(parsed).toHaveProperty('properties');
    expect(parsed.properties).toHaveProperty('issues');
  });
});
