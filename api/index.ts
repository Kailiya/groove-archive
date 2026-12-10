import express, { type Express, type Request, type Response } from 'express';
import { createApiApp } from '../src/server/app.ts';

const GLOBAL_LOGGER_KEY = '__groove_archive_vercel_err_handlers__';
if (!(globalThis as Record<string, unknown>)[GLOBAL_LOGGER_KEY]) {
  (globalThis as Record<string, unknown>)[GLOBAL_LOGGER_KEY] = true;
  process.on('uncaughtException', (err) => {
    console.error('VERCEL_API_UNCAUGHT_EXCEPTION:', err);
  });
  process.on('unhandledRejection', (reason) => {
    console.error('VERCEL_API_UNHANDLED_REJECTION:', reason);
  });
}

let app: Express;

try {
  app = createApiApp();
} catch (err) {
  console.error('Failed to initialize GROOVE ARCHIVE Express API:', err);
  const fallback = express();
  fallback.use((_req: Request, res: Response) => {
    res.status(500).json({
      error: 'API initialization failed.',
      details: err instanceof Error ? err.message : 'Unknown initialization error.',
    });
  });
  app = fallback;
}

export default app;
