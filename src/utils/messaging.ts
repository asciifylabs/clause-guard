import { defineExtensionMessaging } from '@webext-core/messaging';
import type { DetectionNotification, ExtractedContent } from '@/types/extraction';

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

  // Phase 3 will add: analyzeDocument, getAnalysisProgress, etc.
}

export const { sendMessage, onMessage } =
  defineExtensionMessaging<ProtocolMap>();
