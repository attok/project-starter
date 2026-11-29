import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { createApp } from './app.js';

describe('health', () => {
  it('TC-health-1: GET /api/health returns ok', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
