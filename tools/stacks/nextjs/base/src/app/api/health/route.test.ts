// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { GET } from './route';

describe('health', () => {
  it('TC-health-1: GET /api/health returns ok', async () => {
    const res = GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});
