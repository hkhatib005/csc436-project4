import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
const valid = { student_name: 'Alex Example', room_name: 'Library Room A', start_time: '2027-02-15T14:00:00Z', end_time: '2027-02-15T15:00:00Z', status: 'confirmed' };
const id = '00000000-0000-4000-8000-000000000000';

test('welcome and unknown routes return JSON', async () => {
  const welcome = await request(app).get('/').expect(200);
  assert.equal(welcome.body.message, 'Campus Study Room Reservation API');
  assert.equal(welcome.body.endpoints.length, 7);
  await request(app).get('/missing').expect(404, { error: 'Route not found' });
});

test('POST and PUT reject missing, invalid, and read-only fields', async () => {
  const invalid = [{}, null, [], { ...valid, student_name: '' }, { ...valid, room_name: 42 },
    { ...valid, student_name: 'x'.repeat(101) }, { ...valid, status: 'pending' }, { ...valid, status: null },
    { ...valid, start_time: 'yesterday' }, { ...valid, start_time: '2027-02-30T14:00:00Z' },
    { ...valid, start_time: '2027-13-01T14:00:00Z' }, { ...valid, start_time: '2027-02-15T24:00:00Z' },
    { ...valid, start_time: '2027-02-15T14:00:00' }, { ...valid, end_time: valid.start_time },
    { ...valid, end_time: '2027-02-15T13:00:00Z' }, { ...valid, id }, { ...valid, created_at: valid.start_time }];
  for (const field of Object.keys(valid)) {
    const body: Record<string, unknown> = { ...valid }; delete body[field]; invalid.push(body as typeof valid);
  }
  for (const body of invalid) for (const method of ['post', 'put'] as const) {
    const result = await request(app)[method](method === 'post' ? '/api/reservations' : `/api/reservations/${id}`)
      .set('Content-Type', 'application/json').send(JSON.stringify(body)).expect(400);
    assert.equal(typeof result.body.error, 'string'); assert.equal(result.body.stack, undefined);
  }
});

test('UUID and filter validation returns 400', async () => {
  for (const method of ['get', 'put', 'delete'] as const) await request(app)[method]('/api/reservations/bad-id').send(valid).expect(400);
  for (const query of ['status=pending', 'status=', 'status=confirmed&status=cancelled']) await request(app).get(`/api/reservations?${query}`).expect(400);
});

test('malformed and oversized JSON use the centralized 400 handler', async () => {
  for (const method of ['post', 'put'] as const) await request(app)[method](method === 'post' ? '/api/reservations' : `/api/reservations/${id}`)
    .set('Content-Type', 'application/json').send('{"student_name":').expect(400, { error: 'Malformed JSON' });
  await request(app).post('/api/reservations').send({ student_name: 'x'.repeat(110000) }).expect(400, { error: 'Request body is too large' });
});

test('missing configuration and simulated database failure return sanitized JSON 500', async () => {
  const oldUrl = process.env.SUPABASE_URL, oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY, oldFetch = globalThis.fetch;
  try {
    delete process.env.SUPABASE_URL;
    await request(app).get('/api/reservations').expect(500, { error: 'Internal server error' });
    process.env.SUPABASE_URL = 'https://example.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-server-only-key';
    globalThis.fetch = async () => new Response(JSON.stringify({ message: 'private database detail', code: 'XX000' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    for (const method of ['get', 'post', 'put', 'delete'] as const) {
      const path = method === 'post' ? '/api/reservations' : `/api/reservations/${id}`;
      await request(app)[method](path).send(valid).expect(500, { error: 'Internal server error' });
    }
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey;
  }
});

test('logger keeps the original full path and includes method, status, and duration', async () => {
  const originalLog = console.log;
  const entries: string[] = [];
  console.log = (...args: unknown[]) => { entries.push(args.join(' ')); };
  try {
    await request(app).get('/api/reservations/bad-id').expect(400);
    assert.ok(entries.some(line => /^GET \/api\/reservations\/bad-id 400 \d+\.\dms$/.test(line)));
  } finally { console.log = originalLog; }
});
