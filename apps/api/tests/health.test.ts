import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';

describe('Health & Auth Baseline', () => {
  const app = createApp();

  it('GET /health/live returns 200 ok', async () => {
    const res = await request(app).get('/health/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('dripos-api');
  });

  it('GET /health/ready returns 503 when MongoDB is disconnected', async () => {
    const res = await request(app).get('/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('not_ready');
    expect(res.body.checks.mongodb).toBe('down');
  });

  it('rejects unauthenticated requests to /api/v1/auth/verify', async () => {
    const res = await request(app).get('/api/v1/auth/verify');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('UNAUTHORIZED');
  });

  it('accepts valid personal Bearer token on /api/v1/auth/verify', async () => {
    const res = await request(app)
      .get('/api/v1/auth/verify')
      .set('Authorization', `Bearer ${env.API_SECRET_TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.body.authenticated).toBe(true);
    expect(res.body.ownerId).toBe(env.PERSONAL_OWNER_ID);
  });
});

