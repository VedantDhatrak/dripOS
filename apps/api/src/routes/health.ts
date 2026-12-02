import { Router } from 'express';
import { isDatabaseReady } from '../config/db';

export const healthRouter = Router();

healthRouter.get('/live', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'dripos-api',
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

healthRouter.get('/ready', (_req, res) => {
  const dbReady = isDatabaseReady();
  const statusCode = dbReady ? 200 : 503;

  res.status(statusCode).json({
    status: dbReady ? 'ready' : 'not_ready',
    checks: {
      mongodb: dbReady ? 'up' : 'down',
    },
  });
});

