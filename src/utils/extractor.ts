import { Readability } from '@mozilla/readability';
import type { ExtractedContent, TextSection } from '@/types/extraction';

/**
 * Extract clean text content from an HTML document using Mozilla Readability.
 *
 * Clones the document before processing (Readability mutates the DOM).
 * Returns null if Readability cannot parse the document.
 */
export function extractContent(doc: Document, url: string): ExtractedContent | null {
  // Clone to avoid mutating the original document
  const clone = doc.cloneNode(true) as Document;

  const reader = new Readability(clone, {
    charThreshold: 200, // Lower than default 500 for shorter ToS pages
  });

  const article = reader.parse();
  if (!article) return null;

  return {
    title: article.title,
    textContent: article.textContent,
    htmlContent: article.content,
    excerpt: article.excerpt ?? '',
    byline: article.byline,
    length: article.length,
    sections: splitIntoSections(article.content),
    sourceUrl: url,
    extractedAt: Date.now(),
  };
}

/**
 * Split cleaned HTML content into heading-based sections.
 *
 * Uses a TreeWalker to find all heading and text nodes in order,
 * splitting on H1-H6 elements. Content before the first heading
 * is assigned an "Introduction" heading.
 *
 * This handles Readability's output which wraps content in nested
 * containers (div.page > article > elements).
 */
function splitIntoSections(htmlContent: string): TextSection[] {
  const container = document.createElement('div');
  container.innerHTML = htmlContent;

  const sections: TextSection[] = [];
  let currentHeading = 'Introduction';
  let currentContent = '';
  let index = 0;

  // Collect all heading elements in document order
  const headings = container.querySelectorAll('h1, h2, h3, h4, h5, h6');

  if (headings.length === 0) {
    // No headings -- return entire content as one section
    const text = container.textContent?.trim() ?? '';
    if (text) {
      sections.push({ heading: 'Introduction', content: text, index: 0 });
    }
    return sections;
  }

  // Walk through the flattened element list, splitting on headings.
  // Collect all block-level children from the deepest content wrapper.
  const contentElements = collectContentNodes(container);

  for (const node of contentElements) {
    if (node instanceof HTMLElement && /^H[1-6]$/.test(node.tagName)) {
      if (currentContent.trim()) {
        sections.push({
          heading: currentHeading,
          content: currentContent.trim(),
          index: index++,
        });
      }
      currentHeading = node.textContent?.trim() ?? 'Untitled';
      currentContent = '';
    } else {
      currentContent += node.textContent ?? '';
      currentContent += '\n';
    }
  }

  if (currentContent.trim()) {
    sections.push({
      heading: currentHeading,
      content: currentContent.trim(),
      index: index,
    });
  }

  return sections;
}

/**
 * Collect block-level content nodes (headings, paragraphs, etc.)
 * from the Readability output, which may nest content inside
 * wrapper divs and article elements.
 */
function collectContentNodes(container: HTMLElement): Element[] {
  // Get all direct block children; if they are wrapper elements
  // (div, article, section) with no text of their own, recurse into them.
  const nodes: Element[] = [];
  const wrapperTags = new Set(['DIV', 'ARTICLE', 'SECTION', 'MAIN']);

  function walk(parent: Element): void {
    for (const child of parent.children) {
      if (wrapperTags.has(child.tagName) && !isContentElement(child)) {
        walk(child);
      } else {
        nodes.push(child);
      }
    }
  }

  walk(container);
  return nodes;
}

/**
 * Check if an element is a content element (has direct text or is a
 * heading/paragraph) vs. a wrapper element (only contains other elements).
 */
function isContentElement(el: Element): boolean {
  // Headings and paragraphs are always content
  if (/^(H[1-6]|P|LI|BLOCKQUOTE|PRE|TABLE|UL|OL|DL)$/.test(el.tagName)) {
    return true;
  }
  // If the element has direct text nodes with non-whitespace, treat as content
  for (const child of el.childNodes) {
    if (child.nodeType === Node.TEXT_NODE && (child.textContent ?? '').trim()) {
      return true;
    }
  }
  return false;
}
