import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

try {
  process.loadEnvFile(); // loads .env when present (Node >= 20.12)
} catch {
  // no .env file: rely on real environment variables (staging / production)
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api'); // all routes under /api (web app proxies /api → this server)
  app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',') ?? true });
  await app.listen(process.env.PORT ?? 4000);
}
await bootstrap();
