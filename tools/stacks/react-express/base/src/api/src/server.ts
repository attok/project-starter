import { createApp } from './app.js';

try {
  process.loadEnvFile(); // loads .env when present (Node >= 20.12)
} catch {
  // no .env file: rely on real environment variables (staging / production)
}

const port = Number(process.env.PORT ?? 4000);
createApp().listen(port, () => console.log(`API listening on :${port}`));
