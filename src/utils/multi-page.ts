/**
 * Multi-page and tabbed document handling utilities.
 *
 * Expands collapsed sections (details, tabpanels, accordions) so that
 * Readability can extract all visible content, and detects linked
 * sub-pages that belong to the same ToS document.
 */

/**
 * Expand collapsed or hidden sections in the document so that
 * all content is visible for extraction.
 *
 * Handles:
 * - `<details>` elements without the `open` attribute
 * - `[role="tabpanel"][hidden]` elements
 * - `.tab-pane` elements without `.active` class
 * - `[aria-hidden="true"]` elements
 */
export function expandCollapsedSections(doc: Document): void {
  // Expand <details> elements
  doc.querySelectorAll('details:not([open])').forEach((el) => {
    el.setAttribute('open', '');
  });

  // Reveal hidden tabpanels and accordion content
  const hiddenPanels = doc.querySelectorAll(
    '[role="tabpanel"][hidden], .tab-pane:not(.active), [aria-hidden="true"]',
  );
  hiddenPanels.forEach((panel) => {
    if (panel instanceof HTMLElement) {
      panel.removeAttribute('hidden');
      panel.removeAttribute('aria-hidden');
      panel.style.display = '';
      panel.classList.add('active');
    }
  });
}

/**
 * Find linked sub-pages that are likely part of the same ToS document.
 *
 * Returns URLs of same-origin links whose path starts with the parent
 * directory of the current page URL. Excludes the current page itself
 * and deduplicates results.
 */
export function findLinkedSubPages(doc: Document, currentUrl: string): string[] {
  const current = new URL(currentUrl);
  const currentOrigin = current.origin;
  const currentPath = current.pathname;
  // Parent path: /legal/terms -> /legal/terms/ (prefix for sub-pages)
  // Also handle /legal/terms/ -> /legal/terms/
  const parentPath = currentPath.endsWith('/')
    ? currentPath
    : currentPath + '/';

  const links = doc.querySelectorAll('a[href]');
  const seen = new Set<string>();
  const subPages: string[] = [];

  for (const link of links) {
    const href = (link as HTMLAnchorElement).href;
    try {
      const url = new URL(href);
      // Same origin, different path, under the same parent prefix
      if (
        url.origin === currentOrigin &&
        url.pathname !== currentPath &&
        url.pathname.startsWith(parentPath)
      ) {
        const normalized = url.origin + url.pathname;
        if (!seen.has(normalized)) {
          seen.add(normalized);
          subPages.push(normalized);
        }
      }
    } catch {
      // Invalid URL, skip
    }
  }

  return subPages;
}
