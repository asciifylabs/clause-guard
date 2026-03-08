import { defineExtensionMessaging } from '@webext-core/messaging';
import type { DetectionNotification, ExtractedContent } from '@/types/extraction';
import type { ChunkAnalysisResult, AnalysisResult, Issue } from '@/types/analysis';
import type { BackendType } from '@/utils/llm-backend';

/**
 * Protocol map defines all typed messages for inter-context communication.
 * Each entry maps a message name to its data type and return type.
 */
interface ProtocolMap {
  // Phase 1: lifecycle messages
  getOffscreenStatus(data: void): { ready: boolean };

  // Phase 2: detection and extraction messages
  tosDetected(data: DetectionNotification): void;
  pageContentExtracted(data: ExtractedContent): void;

  // Phase 3: LLM analysis messages
  analyzeChunk(data: {
    chunkText: string;
    chunkIndex: number;
    totalChunks: number;
  }): ChunkAnalysisResult;
  initModel(data: void): { ready: boolean };
  modelDownloadProgress(data: { progress: number; text: string }): void;
  analysisProgress(data: {
    phase: string;
    chunksComplete: number;
    chunksTotal: number;
  }): void;
  analysisComplete(data: { tabId: number; result: AnalysisResult }): void;
  getAnalysisResult(data: { tabId: number }): AnalysisResult | null;

  // Phase 5: inline highlighting messages
  scrollToHighlight(data: { issueIndex: number }): void;
  highlightResults(data: { issues: Issue[] }): void;

  // Phase 6: backend selection messages
  getBackendType(data: void): BackendType;
}

export const { sendMessage, onMessage } =
  defineExtensionMessaging<ProtocolMap>();
