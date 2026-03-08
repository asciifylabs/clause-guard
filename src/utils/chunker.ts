/**
 * Section-based document chunking for LLM analysis.
 *
 * Splits TextSection arrays into DocumentChunks that respect the
 * ~3000-token input budget (12000 chars at 4 chars/token), leaving
 * room for system prompt and output in the 4096-token context window.
 */
import type { TextSection } from '@/types/extraction';

/** Conservative character limit (~3000 tokens at 4 chars/token). */
const MAX_CHUNK_CHARS = 12000;

export interface DocumentChunk {
  index: number;
  text: string;
  sectionIndices: number[];
}

/**
 * Chunk an array of TextSections into DocumentChunks respecting the
 * character budget. Sections are packed greedily; when adding a section
 * would exceed MAX_CHUNK_CHARS and the current chunk is non-empty, a
 * new chunk is started. A single oversized section still produces a
 * chunk (truncation happens at the LLM level, not here).
 */
export function chunkSections(sections: TextSection[]): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let currentText = '';
  let currentSections: number[] = [];
  let chunkIndex = 0;

  for (const section of sections) {
    const sectionText = `## ${section.heading}\n${section.content}\n\n`;
    const combinedLength = currentText.length + sectionText.length;

    if (combinedLength > MAX_CHUNK_CHARS && currentText.length > 0) {
      // Finalize current chunk
      chunks.push({
        index: chunkIndex++,
        text: currentText,
        sectionIndices: [...currentSections],
      });
      // Start new chunk with current section
      currentText = sectionText;
      currentSections = [section.index];
    } else {
      currentText += sectionText;
      currentSections.push(section.index);
    }
  }

  // Flush remaining content
  if (currentText.length > 0) {
    chunks.push({
      index: chunkIndex,
      text: currentText,
      sectionIndices: currentSections,
    });
  }

  return chunks;
}
