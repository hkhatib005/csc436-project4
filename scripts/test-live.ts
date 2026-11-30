// Runs against the real Supabase database. Only deletes the row this run creates.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import app from '../app.js';

const server = process.env.BASE_URL ? undefined : app.listen(0);
if (server && !server.listening) await new Promise<void>(resolve => server.once('listening', resolve));
const address = server?.address();
const base = process.env.BASE_URL?.replace(/\/$/, '') ?? `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 3000}`;
let checks = 0;
let createdId: string | undefined;
const marker = randomUUID().slice(0, 8);
const body = { student_name: `Demo Student ${marker}`, room_name: 'Fictional Test Room',
  start_time: '2027-03-01T14:00:00Z', end_time: '2027-03-01T15:00:00Z', status: 'confirmed' };
async function check(method: string, path: string, status: number, payload?: unknown, raw = false) {
  const response = await fetch(`${base}${path}`, {
    method, headers: payload === undefined ? {} : { 'Content-Type': 'application/json' },
    body: payload === undefined ? undefined : raw ? String(payload) : JSON.stringify(payload),
    signal: AbortSignal.timeout(60000),
  });
  const text = await response.text();
  assert.equal(response.status, status, `${method} ${path}: expected ${status}, got ${response.status}: ${text.slice(0, 150)}`);
  checks++;
  if (status === 204) { assert.equal(text, ''); return null; }
  assert.match(response.headers.get('content-type') ?? '', /application\/json/);
  const data = JSON.parse(text);
  if (status >= 400) { assert.equal(typeof data.error, 'string'); assert.equal(data.stack, undefined); }
  console.log(`PASS ${method} ${path} → ${status}`);
  return data;
}
try {
  await check('GET', '/', 200);
  await check('GET', '/unknown-route', 404);
  const created = await check('POST', '/api/reservations', 201, body);
  createdId = created.id;
  assert.equal(created.student_name, body.student_name);
  assert.ok(created.created_at);
  const fetched = await check('GET', `/api/reservations/${createdId}`, 200);
  assert.equal(fetched.id, createdId);
  const all = await check('GET', '/api/reservations', 200);
  assert.ok(all.some((row: {id: string}) => row.id === createdId));
  const confirmed = await check('GET', '/api/reservations?status=confirmed', 200);
  assert.ok(confirmed.some((row: {id: string}) => row.id === createdId));
  assert.ok(confirmed.every((row: {status: string}) => row.status === 'confirmed'));
  const updated = await check('PUT', `/api/reservations/${createdId}`, 200, { ...body, status: 'cancelled' });
  assert.equal(updated.status, 'cancelled');
  assert.equal(updated.created_at, created.created_at);
  const cancelled = await check('GET', '/api/reservations?status=cancelled', 200);
  assert.ok(cancelled.some((row: {id: string}) => row.id === createdId));
  assert.ok(cancelled.every((row: {status: string}) => row.status === 'cancelled'));
  for (const method of ['POST', 'PUT']) {
    const path = method === 'POST' ? '/api/reservations' : `/api/reservations/${createdId}`;
    for (const invalid of [{}, { ...body, status: 'pending' }, { ...body, start_time: 'bad' },
      { ...body, end_time: body.start_time }, { ...body, end_time: '2027-03-01T13:00:00Z' }]) {
      await check(method, path, 400, invalid);
    }
    await check(method, path, 400, '{"student_name":', true);
  }
  await check('GET', '/api/reservations?status=invalid', 400);
  for (const method of ['GET', 'PUT', 'DELETE']) await check(method, '/api/reservations/bad-id', 400, method === 'PUT' ? body : undefined);
  await check('DELETE', `/api/reservations/${createdId}`, 204);
  const removedId = createdId;
  createdId = undefined;
  for (const method of ['GET', 'PUT', 'DELETE']) await check(method, `/api/reservations/${removedId}`, 404, method === 'PUT' ? body : undefined);
  console.log(`\n${checks} live checks passed against ${base}. Test reservation removed.`);
} finally {
  if (createdId) {
    const response = await fetch(`${base}/api/reservations/${createdId}`, { method: 'DELETE' });
    if (response.status !== 204) console.error(`Cleanup needed for test reservation ${createdId}`);
  }
  if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
