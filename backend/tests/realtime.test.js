// Real-time layer test: real Express + real middleware + real Socket.io (no MongoDB needed).
process.env.JWT_SECRET = 'test-secret';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const express = require('express');
const jwt = require('jsonwebtoken');
const { io: connect } = require('socket.io-client');
const { requireAuth } = require('../middleware/auth');
const { initRealtime, broadcastWrites } = require('../utils/realtime');

const tok = (id) => jwt.sign({ sub: id }, 'test-secret');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server, url, sockets = [];
const open = (id) =>
  new Promise((res) => {
    const s = connect(url, { auth: { token: tok(id) }, transports: ['websocket'] });
    s.events = [];
    s.on('sync', (e) => s.events.push(e.scope));
    s.on('connect', () => res(s));
    sockets.push(s);
  });
const rejected = (auth) =>
  new Promise((res) => {
    const s = connect(url, { auth, transports: ['websocket'], reconnection: false });
    s.on('connect_error', (e) => { s.close(); res(e.message); });
    s.on('connect', () => { s.close(); res('CONNECTED'); });
  });
const call = (path, method = 'PUT', origin) =>
  fetch(url + path, {
    method,
    headers: { Authorization: 'Bearer ' + tok('userA'), 'Content-Type': 'application/json', ...(origin ? { 'X-Socket-Id': origin } : {}) },
    body: '{}',
  });

test.before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', requireAuth);
  app.use('/api', broadcastWrites);
  app.put('/api/tasks/:id', (_q, r) => r.json({ ok: 1 }));
  app.put('/api/tasks/:id/bad', (_q, r) => r.status(400).json({}));
  app.post('/api/ai/chat', (_q, r) => r.json({}));
  app.post('/api/ai/projects/:id/standup', (_q, r) => r.json({}));
  app.post('/api/ai/generate-sprint', (_q, r) => r.status(201).json({}));
  app.post('/api/members', (_q, r) => r.status(201).json({}));
  server = http.createServer(app);
  initRealtime(server, true);
  await new Promise((r) => server.listen(0, r));
  url = 'http://localhost:' + server.address().port;
});

test.after(() => {
  sockets.forEach((s) => s.close());
  server.close();
});

test('rejects invalid and missing tokens', async () => {
  assert.equal(await rejected({ token: 'garbage' }), 'Invalid or expired token');
  assert.equal(await rejected({}), 'Authentication required');
});

test('broadcasts to the account, isolates other accounts, skips the origin tab, ignores failures and read-only AI', async () => {
  const a1 = await open('userA'), a2 = await open('userA'), b = await open('userB');

  await call('/api/tasks/1'); await sleep(150);
  assert.deepEqual(a1.events, ['tasks', 'activity']);
  assert.deepEqual(a2.events, ['tasks', 'activity']);
  assert.equal(b.events.length, 0, 'other accounts must hear nothing');

  a1.events.length = a2.events.length = 0;
  await call('/api/tasks/1', 'PUT', a1.id); await sleep(150);
  assert.equal(a1.events.length, 0, 'origin tab is skipped');
  assert.equal(a2.events.length, 2);

  a2.events.length = 0;
  await call('/api/tasks/1/bad'); await sleep(150);
  await call('/api/ai/chat', 'POST'); await sleep(150);
  await call('/api/ai/projects/1/standup', 'POST'); await sleep(150);
  assert.equal(a2.events.length, 0, 'failed requests and read-only AI calls do not broadcast');

  await call('/api/ai/generate-sprint', 'POST'); await sleep(150);
  assert.ok(a2.events.includes('tasks'));
  a2.events.length = 0;
  await call('/api/members', 'POST'); await sleep(150);
  assert.equal(a2.events[0], 'members');
});
