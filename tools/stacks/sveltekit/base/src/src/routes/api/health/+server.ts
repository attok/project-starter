import { json } from '@sveltejs/kit';

// GET /api/health, used by smoke tests and deploy checks.
export const GET = () => json({ status: 'ok' });
