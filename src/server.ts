import 'dotenv/config';
import path from 'node:path';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { repo } from './db/repository.js';
import { publicRouter } from './routes/publicRoutes.js';

const app = express();
const PORT = Number(process.env.PORT || 5000);

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)
  : ['http://localhost:5173'];

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));

// Serve uploaded images, videos, and resume PDFs with browser caching
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads'), { maxAge: '7d' }));

app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'aakash-portfolio-api',
    health: '/api/health',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'aakash-portfolio-api',
    databaseMode: repo.mode,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', publicRouter);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

async function bootstrap() {
  await repo.init();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[API] Portfolio backend listening on http://0.0.0.0:${PORT} (mode: ${repo.mode})`);
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[API] Port ${PORT} is already in use. Stop the existing process or set PORT in backend/.env.`);
      process.exit(1);
    }
    throw err;
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

bootstrap();
