import { describe, it, expect } from 'vitest';
import { health } from './utils/health';

describe('health', () => {
  it('TC-health-1: health payload is ok', () => {
    expect(health()).toEqual({ status: 'ok' });
  });
});
