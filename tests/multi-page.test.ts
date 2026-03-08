// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { expandCollapsedSections, findLinkedSubPages } from '@/utils/multi-page';

describe('expandCollapsedSections', () => {
  it('opens all details elements that lack the open attribute', () => {
    document.body.innerHTML = `
      <details><summary>Section 1</summary><p>Content 1</p></details>
      <details open><summary>Section 2</summary><p>Content 2</p></details>
      <details><summary>Section 3</summary><p>Content 3</p></details>
    `;

    expandCollapsedSections(document);

    const details = document.querySelectorAll('details');
    for (const el of details) {
      expect(el.hasAttribute('open')).toBe(true);
    }
  });

  it('reveals hidden tabpanels by removing hidden/aria-hidden attributes and setting display', () => {
    document.body.innerHTML = `
      <div role="tabpanel" hidden>Tab 1 content</div>
      <div class="tab-pane">Tab 2 content</div>
      <div aria-hidden="true">Hidden content</div>
    `;

    expandCollapsedSections(document);

    const tabpanel = document.querySelector('[role="tabpanel"]') as HTMLElement;
    expect(tabpanel.hasAttribute('hidden')).toBe(false);
    expect(tabpanel.hasAttribute('aria-hidden')).toBe(false);
    expect(tabpanel.style.display).toBe('');
    expect(tabpanel.classList.contains('active')).toBe(true);

    const tabPane = document.querySelector('.tab-pane') as HTMLElement;
    expect(tabPane.classList.contains('active')).toBe(true);

    const ariaHidden = document.querySelectorAll('[aria-hidden]');
    expect(ariaHidden.length).toBe(0);
  });

  it('does not throw on documents with no collapsible elements', () => {
    document.body.innerHTML = '<p>Just a paragraph</p>';

    expect(() => expandCollapsedSections(document)).not.toThrow();
  });
});

describe('findLinkedSubPages', () => {
  it('returns URLs of same-origin links under the same path prefix', () => {
    document.body.innerHTML = `
      <a href="https://example.com/legal/terms/section1">Section 1</a>
      <a href="https://example.com/legal/terms/section2">Section 2</a>
    `;

    const result = findLinkedSubPages(document, 'https://example.com/legal/terms');
    expect(result).toContain('https://example.com/legal/terms/section1');
    expect(result).toContain('https://example.com/legal/terms/section2');
    expect(result).toHaveLength(2);
  });

  it('excludes the current page URL from results', () => {
    document.body.innerHTML = `
      <a href="https://example.com/legal/terms">Terms (self)</a>
      <a href="https://example.com/legal/terms/section1">Section 1</a>
    `;

    const result = findLinkedSubPages(document, 'https://example.com/legal/terms');
    expect(result).not.toContain('https://example.com/legal/terms');
    expect(result).toContain('https://example.com/legal/terms/section1');
  });

  it('deduplicates results', () => {
    document.body.innerHTML = `
      <a href="https://example.com/legal/terms/section1">Section 1</a>
      <a href="https://example.com/legal/terms/section1">Section 1 duplicate</a>
      <a href="https://example.com/legal/terms/section1">Section 1 again</a>
    `;

    const result = findLinkedSubPages(document, 'https://example.com/legal/terms');
    expect(result).toHaveLength(1);
    expect(result[0]).toBe('https://example.com/legal/terms/section1');
  });

  it('ignores cross-origin links', () => {
    document.body.innerHTML = `
      <a href="https://other.com/legal/terms/section1">Other site</a>
      <a href="https://example.com/legal/terms/section1">Same site</a>
    `;

    const result = findLinkedSubPages(document, 'https://example.com/legal/terms');
    expect(result).toHaveLength(1);
    expect(result[0]).toBe('https://example.com/legal/terms/section1');
  });

  it('returns empty array when no sub-pages found', () => {
    document.body.innerHTML = `
      <a href="https://other.com/about">About other site</a>
      <p>No relevant links here</p>
    `;

    const result = findLinkedSubPages(document, 'https://example.com/legal/terms');
    expect(result).toHaveLength(0);
  });
});
