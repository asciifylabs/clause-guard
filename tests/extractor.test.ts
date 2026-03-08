// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { extractContent } from '@/utils/extractor';

/**
 * Build a realistic ToS-like HTML document for Readability to parse.
 * Readability needs sufficient content to meet charThreshold.
 */
function createTosDocument(options: {
  title?: string;
  bodyHtml?: string;
} = {}): Document {
  const doc = document.implementation.createHTMLDocument(options.title ?? 'Terms of Service');

  // Readability requires a substantial body to parse successfully.
  const defaultBody = `
    <article>
      <h1>Terms of Service</h1>
      <p>Welcome to our service. By accessing or using our platform, you agree to be bound by these Terms of Service.
      Please read them carefully before using our services. These terms constitute a legally binding agreement.</p>

      <h2>1. Acceptance of Terms</h2>
      <p>By creating an account or using any part of our service, you acknowledge that you have read, understood,
      and agree to be bound by these Terms of Service. If you do not agree, you must not use our service.
      This agreement is effective as of the date you first access the service.</p>

      <h2>2. Privacy and Data Collection</h2>
      <p>We collect personal information as described in our Privacy Policy. By using our service, you consent
      to the collection and use of your information. We take reasonable measures to protect your data.
      Your privacy is important to us and we handle data in accordance with applicable laws.</p>

      <h2>3. Limitation of Liability</h2>
      <p>In no event shall the company be liable for any indirect, incidental, special, consequential, or
      punitive damages arising from your use of the service. Our total liability shall not exceed the amount
      you paid us in the twelve months prior to the claim. This limitation applies to all causes of action.</p>
    </article>
  `;

  doc.body.innerHTML = options.bodyHtml ?? defaultBody;
  return doc;
}

describe('extractContent', () => {
  it('returns ExtractedContent with all fields for valid HTML', () => {
    const doc = createTosDocument();
    const result = extractContent(doc, 'https://example.com/tos');

    expect(result).not.toBeNull();
    expect(result!.title).toBeTruthy();
    expect(result!.textContent).toBeTruthy();
    expect(typeof result!.textContent).toBe('string');
    // textContent should be clean text with no HTML tags
    expect(result!.textContent).not.toMatch(/<[^>]+>/);
    expect(result!.htmlContent).toBeTruthy();
    expect(typeof result!.excerpt).toBe('string');
    expect(typeof result!.length).toBe('number');
    expect(result!.sections).toBeInstanceOf(Array);
  });

  it('splits HTML with headings into separate TextSection entries', () => {
    const doc = createTosDocument();
    const result = extractContent(doc, 'https://example.com/tos');

    expect(result).not.toBeNull();
    expect(result!.sections.length).toBeGreaterThan(1);

    // Sections should have sequential indexes
    for (let i = 0; i < result!.sections.length; i++) {
      expect(result!.sections[i].index).toBe(i);
    }

    // Each section should have heading and content
    for (const section of result!.sections) {
      expect(section.heading).toBeTruthy();
      expect(section.content).toBeTruthy();
    }
  });

  it('assigns "Introduction" heading to content before first heading', () => {
    const doc = createTosDocument({
      bodyHtml: `
        <article>
          <p>Welcome to our service. This is introductory content that appears before any heading.
          It explains the general purpose of the document and provides context for what follows.
          Please read carefully as this sets the stage for all subsequent terms and conditions.</p>
          <h2>Section One</h2>
          <p>This is the first named section. It contains important terms about service usage.
          By continuing to use the service you agree to these binding terms and conditions.</p>
        </article>
      `,
    });
    const result = extractContent(doc, 'https://example.com/tos');

    expect(result).not.toBeNull();
    if (result && result.sections.length > 0) {
      expect(result.sections[0].heading).toBe('Introduction');
    }
  });

  it('returns null when Readability cannot parse the document', () => {
    const doc = document.implementation.createHTMLDocument('');
    // Empty body -- Readability should return null
    const result = extractContent(doc, 'https://example.com/empty');
    expect(result).toBeNull();
  });

  it('sets sourceUrl and extractedAt from provided parameters', () => {
    const doc = createTosDocument();
    const before = Date.now();
    const result = extractContent(doc, 'https://example.com/tos');
    const after = Date.now();

    expect(result).not.toBeNull();
    expect(result!.sourceUrl).toBe('https://example.com/tos');
    expect(result!.extractedAt).toBeGreaterThanOrEqual(before);
    expect(result!.extractedAt).toBeLessThanOrEqual(after);
  });

  it('does not mutate the original document', () => {
    const doc = createTosDocument();
    const originalHtml = doc.body.innerHTML;
    extractContent(doc, 'https://example.com/tos');
    expect(doc.body.innerHTML).toBe(originalHtml);
  });
});
