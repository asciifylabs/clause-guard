import type { DetectionResult } from '@/types/extraction';

/**
 * URL patterns for Tier 1 detection.
 * Each entry maps a regex to a page type.
 */
const URL_PATTERNS: Array<{ pattern: RegExp; pageType: DetectionResult['pageType'] }> = [
  { pattern: /\/terms[-_]?of[-_]?(service|use)/i, pageType: 'tos' },
  { pattern: /\/terms[-_]?and[-_]?conditions/i, pageType: 'tos' },
  { pattern: /\/tos\b/i, pageType: 'tos' },
  { pattern: /\/eula\b/i, pageType: 'tos' },
  { pattern: /\/user[-_]?agreement/i, pageType: 'tos' },
  { pattern: /\/acceptable[-_]?use/i, pageType: 'tos' },
  { pattern: /\/privacy[-_]?(policy)?/i, pageType: 'privacy' },
  { pattern: /\/data[-_]?protection/i, pageType: 'privacy' },
  { pattern: /\/cookie[-_]?policy/i, pageType: 'privacy' },
  { pattern: /\/legal([-_]?(notice|terms))?\b/i, pageType: 'legal' },
];

/**
 * Title / heading keywords for Tier 2 detection.
 * Each entry maps a keyword to a page type.
 */
const TITLE_KEYWORDS: Array<{ keyword: string; pageType: DetectionResult['pageType'] }> = [
  { keyword: 'terms of service', pageType: 'tos' },
  { keyword: 'terms of use', pageType: 'tos' },
  { keyword: 'terms and conditions', pageType: 'tos' },
  { keyword: 'user agreement', pageType: 'tos' },
  { keyword: 'end user license', pageType: 'tos' },
  { keyword: 'acceptable use', pageType: 'tos' },
  { keyword: 'privacy policy', pageType: 'privacy' },
  { keyword: 'data protection', pageType: 'privacy' },
  { keyword: 'cookie policy', pageType: 'privacy' },
  { keyword: 'legal notice', pageType: 'legal' },
];

/**
 * Content body signals for Tier 3 detection (legal boilerplate phrases).
 */
const CONTENT_SIGNALS: string[] = [
  'hereby agree',
  'by using this',
  'we may collect',
  'personal data',
  'third party',
  'intellectual property',
  'indemnify',
  'limitation of liability',
  'governing law',
  'arbitration',
  'class action waiver',
];

/**
 * Detect whether the current page is a Terms of Service, Privacy Policy,
 * or other legal document using a three-tier heuristic approach.
 *
 * Tier 1 (URL patterns) and Tier 2 (title/heading keywords) short-circuit
 * with high confidence. Tier 3 (content signals) returns medium or low
 * confidence based on signal count.
 */
export function detectToSPage(url: string, doc: Document): DetectionResult {
  // Tier 1: URL pattern matching (cheapest)
  const tier1 = detectByUrl(url);
  if (tier1) return tier1;

  // Tier 2: Title and heading keywords
  const tier2 = detectByTitleAndHeadings(doc);
  if (tier2) return tier2;

  // Tier 3: Content body signals (most expensive)
  return detectByContentSignals(doc);
}

function detectByUrl(url: string): DetectionResult | null {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return null;
  }

  for (const { pattern, pageType } of URL_PATTERNS) {
    if (pattern.test(pathname)) {
      return {
        isToSPage: true,
        confidence: 'high',
        pageType,
        signals: [`url:${pathname}`],
      };
    }
  }

  return null;
}

function detectByTitleAndHeadings(doc: Document): DetectionResult | null {
  // Check document title
  const title = doc.title.toLowerCase();
  for (const { keyword, pageType } of TITLE_KEYWORDS) {
    if (title.includes(keyword)) {
      return {
        isToSPage: true,
        confidence: 'high',
        pageType,
        signals: [`title:${keyword}`],
      };
    }
  }

  // Check h1 and h2 headings
  const headings = doc.querySelectorAll('h1, h2');
  for (const heading of headings) {
    const text = (heading.textContent ?? '').toLowerCase();
    for (const { keyword, pageType } of TITLE_KEYWORDS) {
      if (text.includes(keyword)) {
        return {
          isToSPage: true,
          confidence: 'high',
          pageType,
          signals: [`heading:${keyword}`],
        };
      }
    }
  }

  return null;
}

function detectByContentSignals(doc: Document): DetectionResult {
  const bodyText = (doc.body?.textContent ?? '').toLowerCase();
  const matchedSignals: string[] = [];

  for (const signal of CONTENT_SIGNALS) {
    if (bodyText.includes(signal)) {
      matchedSignals.push(`content:${signal}`);
    }
  }

  if (matchedSignals.length === 0) {
    return {
      isToSPage: false,
      confidence: 'low',
      pageType: 'unknown',
      signals: [],
    };
  }

  return {
    isToSPage: true,
    confidence: matchedSignals.length >= 3 ? 'medium' : 'low',
    pageType: 'tos', // Content signals alone default to tos
    signals: matchedSignals,
  };
}
