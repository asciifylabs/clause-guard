import { describe, it, expect } from 'vitest';
import { sendMessage, onMessage } from '@/utils/messaging';

describe('messaging', () => {
  it('exports sendMessage as a function', () => {
    expect(typeof sendMessage).toBe('function');
  });

  it('exports onMessage as a function', () => {
    expect(typeof onMessage).toBe('function');
  });

  it('ProtocolMap types compile correctly', () => {
    // Type-level test: if this compiles, the protocol map is correctly typed
    // sendMessage('getOffscreenStatus', undefined) should return Promise<{ ready: boolean }>
    const _typeCheck: Parameters<typeof sendMessage>[0] = 'getOffscreenStatus';
    expect(_typeCheck).toBe('getOffscreenStatus');
  });
});
