import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';
import { hashSessionToken } from '../src/lib/crypto.js';

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://parikshit@localhost:5432/pocketledger_test?schema=public';
const ORIGIN = 'http://localhost:5173';

const db = new PrismaClient({ datasources: { db: { url: TEST_DB_URL } } });
// Fixed clock: 2026-12-10 12:00 IST
const fixedClock = () => new Date('2026-12-10T06:30:00.000Z');
const app = createApp({
  db,
  clock: fixedClock,
  appOrigin: ORIGIN,
  enableRateLimit: false,
});

async function resetDb() {
  await db.dailySpending.deleteMany();
  await db.moneyReceipt.deleteMany();
  await db.cycle.deleteMany();
  await db.session.deleteMany();
  await db.user.deleteMany();
}

async function registerUser(name: string, email: string) {
  const res = await request(app)
    .post('/api/auth/register')
    .set('Origin', ORIGIN)
    .send({ name, email, password: 'Password123!' });
  expect(res.status).toBe(201);
  const cookie = res.headers['set-cookie'][0];
  return { user: res.body.user, cookie };
}

describe('PocketLedger API integration (real PostgreSQL)', () => {
  beforeEach(async () => {
    await resetDb();
  });

  afterAll(async () => {
    await resetDb();
    await db.$disconnect();
  });

  it('rejects protected routes without session, wrong Origin, and expired session', async () => {
    const noAuth = await request(app).get('/api/dashboard');
    expect(noAuth.status).toBe(401);

    const badOrigin = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'https://evil.example')
      .send({ name: 'Eve', email: 'eve@example.com', password: 'Password123!' });
    expect(badOrigin.status).toBe(403);

    const { user } = await registerUser('Alice', 'alice@example.com');
    const expiredRaw = 'expired-token-1234567890';
    await db.session.create({
      data: {
        userId: user.id,
        tokenHash: hashSessionToken(expiredRaw),
        expiresAt: new Date(fixedClock().getTime() - 1000),
      },
    });
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `pl_session=${expiredRaw}`);
    expect(expiredRes.status).toBe(401);
  });

  it('enforces cross-user isolation (returns 404 for another user resource)', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');
    const bob = await registerUser('Bob', 'bob@example.com');

    const cycleRes = await request(app)
      .post('/api/cycles')
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({ amountPaise: 500000, receivedDate: '2026-12-01', nextExpectedDate: '2026-12-31' });
    expect(cycleRes.status).toBe(201);
    const aliceCycleId = cycleRes.body.cycle.id;
    const aliceReceiptId = cycleRes.body.receipts[0].id;

    const bobGet = await request(app)
      .get(`/api/cycles/${aliceCycleId}`)
      .set('Cookie', bob.cookie);
    expect(bobGet.status).toBe(404);

    const bobPatchReceipt = await request(app)
      .patch(`/api/receipts/${aliceReceiptId}`)
      .set('Origin', ORIGIN)
      .set('Cookie', bob.cookie)
      .send({ amountPaise: 100 });
    expect(bobPatchReceipt.status).toBe(404);
  });

  it('handles first cycle, duplicate active cycle, spending upsert under parallel requests, and out-of-range dates', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');

    const first = await request(app)
      .post('/api/cycles')
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({ amountPaise: 500000, receivedDate: '2026-12-01', nextExpectedDate: '2026-12-25' });
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/cycles')
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({ amountPaise: 100000, receivedDate: '2026-12-05', nextExpectedDate: '2026-12-31' });
    expect(duplicate.status).toBe(409);

    // Parallel PUT upsert on the same date should succeed with only 1 DB row
    const [r1, r2] = await Promise.all([
      request(app)
        .put('/api/spending/2026-12-10')
        .set('Origin', ORIGIN)
        .set('Cookie', alice.cookie)
        .send({ amountPaise: 15000 }),
      request(app)
        .put('/api/spending/2026-12-10')
        .set('Origin', ORIGIN)
        .set('Cookie', alice.cookie)
        .send({ amountPaise: 20000 }),
    ]);
    expect([r1.status, r2.status]).toEqual([200, 200]);
    const count = await db.dailySpending.count({ where: { cycleId: first.body.cycle.id } });
    expect(count).toBe(1);

    // Out-of-range date and negative amount rejected
    const outRange = await request(app)
      .put('/api/spending/2026-12-11')
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({ amountPaise: 1000 });
    expect(outRange.status).toBe(400);

    const neg = await request(app)
      .put('/api/spending/2026-12-09')
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({ amountPaise: -50 });
    expect(neg.status).toBe(400);

    // Cannot delete the last remaining receipt
    const delLast = await request(app)
      .delete(`/api/receipts/${first.body.receipts[0].id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie);
    expect(delLast.status).toBe(409);
  });

  it('closes cycle, moves records >= S, carries surplus/deficit, and blocks double close', async () => {
    const alice = await registerUser('Alice', 'alice@example.com');

    const c1 = await request(app)
      .post('/api/cycles')
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({ amountPaise: 500000, receivedDate: '2026-12-01', nextExpectedDate: '2026-12-15' });
    const oldId = c1.body.cycle.id;

    // Spend ₹1,000 on Dec 5 (stays in old cycle) and ₹400 on Dec 10 (moves to new cycle!)
    await request(app)
      .put('/api/spending/2026-12-05')
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({ amountPaise: 100000 });
    await request(app)
      .put('/api/spending/2026-12-10')
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({ amountPaise: 40000 });

    const closeRes = await request(app)
      .post(`/api/cycles/${oldId}/close`)
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({
        amountPaise: 600000,
        receivedDate: '2026-12-10',
        nextExpectedDate: '2027-01-10',
        carryForward: true,
      });
    expect(closeRes.status).toBe(201);
    expect(closeRes.body.closedCycle.endDate).toBe('2026-12-09');
    expect(closeRes.body.movedSpendingCount).toBe(1);
    // Closing balance = ₹5,000 - ₹1,000 (Dec 10 moved!) = ₹4,000 surplus carried forward
    expect(closeRes.body.closingBalancePaise).toBe(400000);
    expect(closeRes.body.carriedForwardPaise).toBe(400000);

    // Double close must fail with 409
    const doubleClose = await request(app)
      .post(`/api/cycles/${oldId}/close`)
      .set('Origin', ORIGIN)
      .set('Cookie', alice.cookie)
      .send({
        amountPaise: 100000,
        receivedDate: '2026-12-10',
        nextExpectedDate: '2027-01-10',
        carryForward: false,
      });
    expect(doubleClose.status).toBe(409);

    // Verify new cycle dashboard reflects carried forward ₹4,000 + ₹6,000 = ₹10,000 available, ₹400 spent
    const dash = await request(app).get('/api/dashboard').set('Cookie', alice.cookie);
    expect(dash.status).toBe(200);
    expect(dash.body.metrics.availablePaise).toBe(1000000);
    expect(dash.body.metrics.spentPaise).toBe(40000);
    expect(dash.body.metrics.remainingPaise).toBe(960000);
  });
});
