// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { detectToSPage } from '@/utils/detection';

function createDoc(options: {
  title?: string;
  headings?: { tag: string; text: string }[];
  bodyText?: string;
} = {}): Document {
  const doc = document.implementation.createHTMLDocument(options.title ?? '');

  if (options.headings) {
    for (const h of options.headings) {
      const el = doc.createElement(h.tag);
      el.textContent = h.text;
      doc.body.appendChild(el);
    }
  }

  if (options.bodyText) {
    const p = doc.createElement('p');
    p.textContent = options.bodyText;
    doc.body.appendChild(p);
  }

  return doc;
}

describe('detectToSPage', () => {
  describe('URL pattern detection (Tier 1)', () => {
    const tosUrls = [
      'https://example.com/terms-of-service',
      'https://example.com/tos',
      'https://example.com/privacy-policy',
      'https://example.com/legal',
      'https://example.com/terms-and-conditions',
      'https://example.com/eula',
      'https://example.com/acceptable-use',
      'https://example.com/user-agreement',
      'https://example.com/data-protection',
      'https://example.com/cookie-policy',
    ];

    for (const url of tosUrls) {
      it(`detects ${new URL(url).pathname} as ToS page`, () => {
        const doc = createDoc();
        const result = detectToSPage(url, doc);
        expect(result.isToSPage).toBe(true);
        expect(result.confidence).toBe('high');
        expect(result.signals.length).toBeGreaterThan(0);
      });
    }

    it('returns correct pageType for privacy URLs', () => {
      const doc = createDoc();
      const result = detectToSPage('https://example.com/privacy-policy', doc);
      expect(result.pageType).toBe('privacy');
    });

    it('returns correct pageType for tos URLs', () => {
      const doc = createDoc();
      const result = detectToSPage('https://example.com/terms-of-service', doc);
      expect(result.pageType).toBe('tos');
    });

    it('returns correct pageType for legal URLs', () => {
      const doc = createDoc();
      const result = detectToSPage('https://example.com/legal', doc);
      expect(result.pageType).toBe('legal');
    });

    it('returns isToSPage=false for regular URLs', () => {
      const regularUrls = [
        'https://example.com/about',
        'https://example.com/contact',
        'https://example.com/pricing',
        'https://example.com/',
      ];
      for (const url of regularUrls) {
        const doc = createDoc();
        const result = detectToSPage(url, doc);
        expect(result.isToSPage).toBe(false);
      }
    });
  });

  describe('Title keyword detection (Tier 2)', () => {
    it('detects "Terms of Service - Company" as ToS page', () => {
      const doc = createDoc({ title: 'Terms of Service - Company' });
      const result = detectToSPage('https://example.com/page', doc);
      expect(result.isToSPage).toBe(true);
      expect(result.confidence).toBe('high');
    });

    it('detects page with h1 containing "Privacy Policy"', () => {
      const doc = createDoc({
        headings: [{ tag: 'h1', text: 'Privacy Policy' }],
      });
      const result = detectToSPage('https://example.com/page', doc);
      expect(result.isToSPage).toBe(true);
      expect(result.confidence).toBe('high');
      expect(result.pageType).toBe('privacy');
    });

    it('detects page with h2 containing "Terms and Conditions"', () => {
      const doc = createDoc({
        headings: [{ tag: 'h2', text: 'Terms and Conditions' }],
      });
      const result = detectToSPage('https://example.com/page', doc);
      expect(result.isToSPage).toBe(true);
      expect(result.confidence).toBe('high');
    });

    it('returns isToSPage=false for "Welcome to Our App"', () => {
      const doc = createDoc({ title: 'Welcome to Our App' });
      const result = detectToSPage('https://example.com/page', doc);
      expect(result.isToSPage).toBe(false);
    });
  });

  describe('Content signal detection (Tier 3)', () => {
    it('returns medium confidence for 3+ content signals', () => {
      const doc = createDoc({
        bodyText:
          'You hereby agree to these terms. Limitation of liability applies. Governing law is California. Arbitration is required.',
      });
      const result = detectToSPage('https://example.com/page', doc);
      expect(result.isToSPage).toBe(true);
      expect(result.confidence).toBe('medium');
      expect(result.signals.length).toBeGreaterThanOrEqual(3);
    });

    it('returns low confidence for 1-2 content signals', () => {
      const doc = createDoc({
        bodyText: 'You hereby agree to these terms. Nothing else legal here.',
      });
      const result = detectToSPage('https://example.com/page', doc);
      expect(result.isToSPage).toBe(true);
      expect(result.confidence).toBe('low');
    });

    it('returns isToSPage=false for no content signals', () => {
      const doc = createDoc({
        bodyText: 'This is a regular blog post about cooking recipes.',
      });
      const result = detectToSPage('https://example.com/page', doc);
      expect(result.isToSPage).toBe(false);
    });
  });

  describe('Signal tracking', () => {
    it('includes URL pattern name in signals array', () => {
      const doc = createDoc();
      const result = detectToSPage('https://example.com/tos', doc);
      expect(result.signals).toEqual(expect.arrayContaining([expect.stringContaining('url')]));
    });

    it('includes content signal names in signals array', () => {
      const doc = createDoc({
        bodyText:
          'You hereby agree. Limitation of liability. Governing law.',
      });
      const result = detectToSPage('https://example.com/page', doc);
      expect(result.signals.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Short-circuit behavior', () => {
    it('returns high confidence from URL match even with no body content', () => {
      const doc = createDoc();
      const result = detectToSPage('https://example.com/tos', doc);
      expect(result.confidence).toBe('high');
      expect(result.isToSPage).toBe(true);
    });
  });
});
