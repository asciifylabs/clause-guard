import { defineExtensionMessaging } from '@webext-core/messaging';

/**
 * Protocol map defines all typed messages for inter-context communication.
 * Each entry maps a message name to its data type and return type.
 */
interface ProtocolMap {
  // Phase 1: lifecycle messages
  getOffscreenStatus(data: void): { ready: boolean };

  // Phase 2 will add: extractText, getPageContent, etc.
  // Phase 3 will add: analyzeDocument, getAnalysisProgress, etc.
}

export const { sendMessage, onMessage } =
  defineExtensionMessaging<ProtocolMap>();
