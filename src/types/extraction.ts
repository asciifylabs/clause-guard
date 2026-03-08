/**
 * Shared types for ToS page detection and text extraction.
 */

/** Result of running detection heuristics on a page. */
export interface DetectionResult {
  isToSPage: boolean;
  confidence: 'high' | 'medium' | 'low';
  pageType: 'tos' | 'privacy' | 'legal' | 'unknown';
  signals: string[];
}

/** Notification sent from content script to background when a ToS page is detected. */
export interface DetectionNotification {
  pageType: 'tos' | 'privacy' | 'legal';
  confidence: 'high' | 'medium' | 'low';
  url: string;
  signals: string[];
}

/** A heading-delimited section of extracted text. */
export interface TextSection {
  heading: string;
  content: string;
  index: number;
}

/** Full extraction result from Readability processing. */
export interface ExtractedContent {
  title: string;
  textContent: string;
  htmlContent: string;
  excerpt: string;
  byline: string | null;
  length: number;
  sections: TextSection[];
  sourceUrl: string;
  extractedAt: number;
}
