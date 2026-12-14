import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EntityManager, MikroORM, ObjectId } from '@mikro-orm/mongodb';
import {
  CheckResult,
  CheckStatus,
  Monitor,
  MonitorStatus,
} from '@upwatch/entities';
import { startTestMongo, type TestMongo } from '@upwatch/entities/testing';
import request from 'supertest';
import type { ApiConfig } from '../config';
import { AppModule } from './app.module';
import { configureApp } from './setup';

jest.setTimeout(120_000);

/** End-to-end API tests against a real MongoDB (testcontainers or MONGO_TEST_URL). */
describe('api (e2e)', () => {
  let mongo: TestMongo;
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    mongo = await startTestMongo();
    const config: ApiConfig = {
      NODE_ENV: 'test',
      LOG_LEVEL: 'error',
      MONGO_URL: mongo.url,
      JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
      JWT_EXPIRES_IN: '1h',
    };
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.register(config)],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app?.get(MikroORM).schema.dropSchema();
    await app?.close();
    await mongo?.stop();
  });

  async function signup(email: string) {
    const res = await http
      .post('/api/v1/auth/signup')
      .send({ email, password: 'secret-password' })
      .expect(201);
    return res.body as {
      accessToken: string;
      user: { id: string; statusSlug: string };
    };
  }

  const httpMonitor = {
    type: 'http',
    name: 'Example',
    url: 'https://example.com',
    intervalSeconds: 60,
  };

  describe('auth', () => {
    it('signs up, rejects duplicates and logs in', async () => {
      const { accessToken, user } = await signup('Alice@Example.com');
      expect(accessToken).toEqual(expect.any(String));
      expect(user).toMatchObject({
        email: 'alice@example.com',
        telegramChatId: null,
      });
      expect(user).not.toHaveProperty('passwordHash');

      await http
        .post('/api/v1/auth/signup')
        .send({ email: 'alice@example.com', password: 'another-password' })
        .expect(409);
      await http
        .post('/api/v1/auth/login')
        .send({ email: 'alice@example.com', password: 'wrong-password' })
        .expect(401);
      const login = await http
        .post('/api/v1/auth/login')
        .send({ email: 'ALICE@example.com', password: 'secret-password' })
        .expect(200);
      expect(login.body.user.id).toBe(user.id);
    });

    it('validates signup input', async () => {
      const res = await http
        .post('/api/v1/auth/signup')
        .send({ email: 'not-an-email', password: 'short' })
        .expect(400);
      expect(res.body.issues.map((i: { path: string }) => i.path)).toEqual([
        'email',
        'password',
      ]);
    });

    it('protects /me and updates the Telegram chat id', async () => {
      await http.get('/api/v1/me').expect(401);
      await http
        .get('/api/v1/me')
        .set('Authorization', 'Bearer garbage')
        .expect(401);

      const { accessToken } = await signup('bob@example.com');
      const auth = { Authorization: `Bearer ${accessToken}` };
      await http
        .patch('/api/v1/me')
        .set(auth)
        .send({ telegramChatId: 'abc' })
        .expect(400);
      const res = await http
        .patch('/api/v1/me')
        .set(auth)
        .send({ telegramChatId: '123456789' })
        .expect(200);
      expect(res.body.telegramChatId).toBe('123456789');
      await http
        .patch('/api/v1/me')
        .set(auth)
        .send({ telegramChatId: null })
        .expect(200);
    });
  });

  describe('monitors', () => {
    let auth: { Authorization: string };
    let statusSlug: string;

    beforeAll(async () => {
      const result = await signup('carol@example.com');
      auth = { Authorization: `Bearer ${result.accessToken}` };
      statusSlug = result.user.statusSlug;
    });

    it('creates, lists, updates and deletes a monitor', async () => {
      await http
        .post('/api/v1/monitors')
        .set(auth)
        .send({ ...httpMonitor, intervalSeconds: 5 })
        .expect(400);

      const created = await http
        .post('/api/v1/monitors')
        .set(auth)
        .send(httpMonitor)
        .expect(201);
      expect(created.body).toMatchObject({
        name: 'Example',
        type: 'http',
        expectedStatusCode: 200,
        timeoutMs: 10_000,
        enabled: true,
        status: 'pending',
        uptime: { h24: null, d7: null, d30: null },
      });
      const id = created.body.id as string;

      const list = await http.get('/api/v1/monitors').set(auth).expect(200);
      expect(list.body.map((m: { id: string }) => m.id)).toEqual([id]);

      const updated = await http
        .patch(`/api/v1/monitors/${id}`)
        .set(auth)
        .send({ enabled: false, keyword: 'Example Domain' })
        .expect(200);
      expect(updated.body).toMatchObject({
        enabled: false,
        keyword: 'Example Domain',
      });
      // The merged monitor is re-validated, and the type cannot change.
      await http
        .patch(`/api/v1/monitors/${id}`)
        .set(auth)
        .send({ url: 'not a url' })
        .expect(400);
      await http
        .patch(`/api/v1/monitors/${id}`)
        .set(auth)
        .send({ type: 'tcp' })
        .expect(400);

      await http.delete(`/api/v1/monitors/${id}`).set(auth).expect(204);
      await http.get(`/api/v1/monitors/${id}`).set(auth).expect(404);
    });

    it('hides other users monitors', async () => {
      const created = await http
        .post('/api/v1/monitors')
        .set(auth)
        .send(httpMonitor)
        .expect(201);
      const other = await signup('mallory@example.com');
      const otherAuth = { Authorization: `Bearer ${other.accessToken}` };

      await http
        .get(`/api/v1/monitors/${created.body.id}`)
        .set(otherAuth)
        .expect(404);
      await http
        .delete(`/api/v1/monitors/${created.body.id}`)
        .set(otherAuth)
        .expect(404);
      await http.get('/api/v1/monitors/not-an-id').set(otherAuth).expect(404);
    });

    it('computes uptime, latency and the public status page from check results', async () => {
      const created = await http
        .post('/api/v1/monitors')
        .set(auth)
        .send({
          type: 'tcp',
          name: 'Database',
          host: 'db.example.com',
          port: 5432,
          intervalSeconds: 30,
        })
        .expect(201);
      const id = created.body.id as string;

      // 3 up + 1 down in the last hour, 1 down 3 days ago.
      const em = app.get(EntityManager).fork();
      const now = Date.now();
      const minutesAgo = (m: number) => new Date(now - m * 60_000);
      const results = [
        { ts: minutesAgo(1), status: CheckStatus.Up, latencyMs: 100 },
        { ts: minutesAgo(2), status: CheckStatus.Up, latencyMs: 200 },
        { ts: minutesAgo(3), status: CheckStatus.Up, latencyMs: 300 },
        { ts: minutesAgo(4), status: CheckStatus.Down, latencyMs: 10_000 },
        {
          ts: minutesAgo(3 * 24 * 60),
          status: CheckStatus.Down,
          latencyMs: 10_000,
        },
      ];
      for (const result of results) {
        em.create(CheckResult, { ...result, monitor: id });
      }
      await em.flush();
      await em.nativeUpdate(Monitor, { id }, { status: MonitorStatus.Up });

      const monitor = await http
        .get(`/api/v1/monitors/${id}`)
        .set(auth)
        .expect(200);
      expect(monitor.body.uptime).toEqual({ h24: 75, d7: 60, d30: 60 });

      const latency = await http
        .get(`/api/v1/monitors/${id}/latency?range=1h`)
        .set(auth)
        .expect(200);
      const points = latency.body as {
        avgLatencyMs: number | null;
        checks: number;
        failures: number;
      }[];
      expect(points.reduce((sum, p) => sum + p.checks, 0)).toBe(4);
      expect(points.reduce((sum, p) => sum + p.failures, 0)).toBe(1);
      // Failed checks are excluded from latency.
      expect(
        points.every((p) => p.avgLatencyMs === null || p.avgLatencyMs <= 300),
      ).toBe(true);
      await http
        .get(`/api/v1/monitors/${id}/latency?range=2y`)
        .set(auth)
        .expect(400);

      const incidents = await http
        .get(`/api/v1/monitors/${id}/incidents`)
        .set(auth)
        .expect(200);
      expect(incidents.body).toEqual([]);

      const status = await http.get(`/api/v1/status/${statusSlug}`).expect(200);
      expect(status.body.slug).toBe(statusSlug);
      const database = status.body.monitors.find(
        (m: { id: string }) => m.id === id,
      );
      expect(database).toEqual({
        id,
        name: 'Database',
        status: 'up',
        lastCheckedAt: null,
        uptime: { h24: 75, d7: 60, d30: 60 },
      });
      // Never leak monitor targets on the public page.
      expect(JSON.stringify(status.body)).not.toContain('db.example.com');
      await http.get('/api/v1/status/does-not-exist').expect(404);
      expect(ObjectId.isValid(id)).toBe(true);
    });
  });

  describe('observability', () => {
    it('serves probes and metrics outside /api/v1', async () => {
      await http.get('/healthz').expect(200, { status: 'ok' });
      await http.get('/readyz').expect(200);
      const metrics = await http.get('/metrics').expect(200);
      expect(metrics.text).toContain('process_cpu_user_seconds_total');
    });
  });
});
