import { onMessage, sendMessage } from '@/utils/messaging';
import { initEngine, runChunkAnalysis, isEngineReady } from '@/utils/llm-engine';

// Offscreen document entry point
console.log('Offscreen document ready');

// Phase 3: LLM analysis message handlers

onMessage('initModel', async () => {
  await initEngine((report) => {
    sendMessage('modelDownloadProgress', {
      progress: report.progress,
      text: report.text,
    });
  });
  return { ready: true };
});

onMessage('analyzeChunk', async ({ data }) => {
  try {
    if (!isEngineReady()) {
      await initEngine((report) => {
        sendMessage('modelDownloadProgress', {
          progress: report.progress,
          text: report.text,
        });
      });
    }
    return await runChunkAnalysis(data.chunkText);
  } catch (error) {
    console.error('analyzeChunk failed:', error);
    return { issues: [] };
  }
});
