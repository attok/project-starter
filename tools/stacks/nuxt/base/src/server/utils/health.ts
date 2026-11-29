// Health payload, used by GET /api/health (smoke tests and deploy checks).
export function health() {
  return { status: 'ok' as const };
}
