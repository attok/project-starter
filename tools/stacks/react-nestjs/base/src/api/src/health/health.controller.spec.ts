import { Test } from '@nestjs/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [HealthController] }).compile();
    controller = moduleRef.get(HealthController);
  });

  it('TC-health-1: GET /api/health returns ok', () => {
    expect(controller.check()).toEqual({ status: 'ok' });
  });
});
