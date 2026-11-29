// Health check endpoint, used by smoke tests and deploy checks.
export function GET() {
  return Response.json({ status: 'ok' });
}
