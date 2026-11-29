import { Controller, Get } from '@nestjs/common';

// GET /api/health, used by smoke tests and deploy checks.
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}
