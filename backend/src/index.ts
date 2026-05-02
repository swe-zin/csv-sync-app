import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import { initSchema, waitForDatabase } from './db';
import { initSockets } from './sockets';
import { uploadRouter } from './routes/upload';
import { recordsRouter } from './routes/records';
import { conflictsRouter } from './routes/conflicts';

async function main() {
  const app = express();
  const corsOrigin = process.env.CORS_ORIGIN || '*';

  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true, time: Date.now() }));
  app.use('/api/upload', uploadRouter);
  app.use('/api/records', recordsRouter);
  app.use('/api/conflicts', conflictsRouter);

  // Generic error handler (last)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: any, _req: any, res: any, _next: any) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: err?.message || 'Internal server error' });
  });

  const server = http.createServer(app);
  initSockets(server, corsOrigin);

  await waitForDatabase();
  await initSchema();

  const port = Number(process.env.PORT || 4000);
  server.listen(port, () => {
    console.log(`[server] API + WebSocket listening on :${port}`);
  });
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
