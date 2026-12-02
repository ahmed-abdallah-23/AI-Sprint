// REST API tests: auth, projects, members, tasks, and data isolation between accounts.
// They run against an in-memory MongoDB, so your real database is never touched.
//
// One-time setup:   cd backend && npm install -D mongodb-memory-server
// (the first run downloads a small MongoDB binary, then it works offline)
// Without that package these tests are skipped instead of failing.
process.env.JWT_SECRET = 'test-secret';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');

let MongoMemoryServer = null;
try {
  ({ MongoMemoryServer } = require('mongodb-memory-server'));
} catch (_e) {
  /* not installed: the suite below is skipped */
}
const skip = MongoMemoryServer ? false : 'mongodb-memory-server is not installed (run: npm install -D mongodb-memory-server)';

const authRoutes = require('../routes/auth');
const projectRoutes = require('../routes/projects');
const taskRoutes = require('../routes/tasks');
const memberRoutes = require('../routes/members');
const { requireAuth } = require('../middleware/auth');

describe('REST API', { skip }, () => {
  let mongod, server, base;

  // small fetch helper: api('POST', '/api/projects', body, token)
  async function api(method, path, body, token) {
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let json = null;
    try {
      json = await res.json();
    } catch (_e) {
      /* empty body */
    }
    return { status: res.status, body: json };
  }

  async function register(name) {
    const r = await api('POST', '/api/auth/register', {
      name,
      email: `${name.toLowerCase()}@example.com`,
      password: 'secret123',
    });
    assert.equal(r.status, 201);
    return r.body.token;
  }

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const app = express();
    app.use(express.json());
    app.use('/api/auth', authRoutes);
    app.use('/api', requireAuth);
    app.use('/api/projects', projectRoutes);
    app.use('/api/tasks', taskRoutes);
    app.use('/api/members', memberRoutes);
    // same error handler as server.js
    // eslint-disable-next-line no-unused-vars
    app.use((err, _req, res, _next) => {
      if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ message: err.message });
      res.status(err.status || 500).json({ message: err.message || 'Server error' });
    });

    server = http.createServer(app);
    await new Promise((r) => server.listen(0, r));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((r) => server.close(r));
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  // ---------------- Auth ----------------
  describe('auth', () => {
    it('registers a user and never returns the password hash', async () => {
      const r = await api('POST', '/api/auth/register', { name: 'Sara', email: 'Sara@Example.com', password: 'secret123' });
      assert.equal(r.status, 201);
      assert.ok(r.body.token);
      assert.equal(r.body.user.email, 'sara@example.com'); // lower-cased
      assert.equal(r.body.user.passwordHash, undefined);
    });

    it('rejects a duplicate email (409)', async () => {
      const r = await api('POST', '/api/auth/register', { name: 'Sara 2', email: 'sara@example.com', password: 'secret123' });
      assert.equal(r.status, 409);
    });

    it('validates name, email and password length (400)', async () => {
      assert.equal((await api('POST', '/api/auth/register', { name: '', email: 'a@b.co', password: 'secret123' })).status, 400);
      assert.equal((await api('POST', '/api/auth/register', { name: 'X', email: 'not-an-email', password: 'secret123' })).status, 400);
      assert.equal((await api('POST', '/api/auth/register', { name: 'X', email: 'x@b.co', password: '123' })).status, 400);
    });

    it('logs in with the right password and rejects the wrong one (401)', async () => {
      const ok = await api('POST', '/api/auth/login', { email: 'sara@example.com', password: 'secret123' });
      assert.equal(ok.status, 200);
      assert.ok(ok.body.token);
      const bad = await api('POST', '/api/auth/login', { email: 'sara@example.com', password: 'wrong-pass' });
      assert.equal(bad.status, 401);
    });

    it('protects /api routes: no token or a bad token gives 401', async () => {
      assert.equal((await api('GET', '/api/projects')).status, 401);
      assert.equal((await api('GET', '/api/projects', undefined, 'garbage')).status, 401);
    });

    it('GET /api/auth/me returns the signed-in user', async () => {
      const token = await register('Meyar');
      const r = await api('GET', '/api/auth/me', undefined, token);
      assert.equal(r.status, 200);
      assert.equal(r.body.user.name, 'Meyar');
    });
  });

  // ---------------- Projects, members, tasks ----------------
  describe('projects, members and tasks', () => {
    let tokenA, tokenB, project, member, task;

    before(async () => {
      tokenA = await register('Alice');
      tokenB = await register('Bob');
    });

    it('creates a project (and requires a name)', async () => {
      assert.equal((await api('POST', '/api/projects', { name: '  ' }, tokenA)).status, 400);
      const r = await api('POST', '/api/projects', { name: 'Pet adoption', goal: 'Adopt pets online' }, tokenA);
      assert.equal(r.status, 201);
      assert.equal(r.body.name, 'Pet adoption');
      project = r.body;
    });

    it('rejects a sprint that ends before it starts', async () => {
      const r = await api('POST', '/api/projects', { name: 'Bad dates', sprintStart: '2026-12-10', sprintEnd: '2026-12-01' }, tokenA);
      assert.equal(r.status, 400);
    });

    it('lists only my own projects', async () => {
      const mine = await api('GET', '/api/projects', undefined, tokenA);
      assert.ok(mine.body.some((p) => p._id === project._id));
      const theirs = await api('GET', '/api/projects', undefined, tokenB);
      assert.equal(theirs.body.length, 0);
    });

    it("another account cannot read, edit or delete my project (404)", async () => {
      assert.equal((await api('GET', `/api/projects/${project._id}`, undefined, tokenB)).status, 404);
      assert.equal((await api('PUT', `/api/projects/${project._id}`, { name: 'Hacked' }, tokenB)).status, 404);
      assert.equal((await api('DELETE', `/api/projects/${project._id}`, undefined, tokenB)).status, 404);
    });

    it('creates a team member', async () => {
      assert.equal((await api('POST', '/api/members', { name: '' }, tokenA)).status, 400);
      const r = await api('POST', '/api/members', { name: 'Omar', role: 'Backend developer' }, tokenA);
      assert.equal(r.status, 201);
      member = r.body;
      const list = await api('GET', '/api/members', undefined, tokenA);
      assert.equal(list.body.length, 1);
    });

    it('creates a task with Agile fields', async () => {
      const r = await api(
        'POST',
        '/api/tasks',
        {
          projectId: project._id,
          title: 'Build login API',
          userStory: 'As a user, I want to log in so that I can see my pets.',
          acceptanceCriteria: ['Returns a token', 'Rejects wrong passwords'],
          priority: 'High',
          storyPoints: 5,
          labels: ['backend', 'auth'],
        },
        tokenA
      );
      assert.equal(r.status, 201);
      assert.equal(r.body.status, 'Pending');
      assert.equal(r.body.priority, 'High');
      assert.deepEqual(r.body.acceptanceCriteria, ['Returns a token', 'Rejects wrong passwords']);
      task = r.body;
    });

    it('validates task input (400)', async () => {
      assert.equal((await api('POST', '/api/tasks', { projectId: project._id, title: '' }, tokenA)).status, 400);
      assert.equal((await api('POST', '/api/tasks', { projectId: project._id, title: 'x', priority: 'Urgent' }, tokenA)).status, 400);
      assert.equal((await api('POST', '/api/tasks', { projectId: project._id, title: 'x', storyPoints: 500 }, tokenA)).status, 400);
    });

    it("cannot add a task to someone else's project (404)", async () => {
      const r = await api('POST', '/api/tasks', { projectId: project._id, title: 'Sneaky' }, tokenB);
      assert.equal(r.status, 404);
    });

    it('moves a task: Completed sets completedAt, moving back clears it', async () => {
      const done = await api('PUT', `/api/tasks/${task._id}`, { status: 'Completed' }, tokenA);
      assert.equal(done.status, 200);
      assert.equal(done.body.status, 'Completed');
      assert.ok(done.body.completedAt);
      const back = await api('PUT', `/api/tasks/${task._id}`, { status: 'In Progress' }, tokenA);
      assert.equal(back.body.completedAt, null);
    });

    it('rejects an invalid status (400)', async () => {
      assert.equal((await api('PUT', `/api/tasks/${task._id}`, { status: 'Done' }, tokenA)).status, 400);
    });

    it('assigns a task to a team member, and rejects an unknown member', async () => {
      const ok = await api('PUT', `/api/tasks/${task._id}`, { assignedTo: member._id }, tokenA);
      assert.equal(ok.status, 200);
      assert.equal(ok.body.assignedTo, member._id);
      const bad = await api('PUT', `/api/tasks/${task._id}`, { assignedTo: '64b7f0f0f0f0f0f0f0f0f0f0' }, tokenA);
      assert.equal(bad.status, 400);
    });

    it("another account cannot update or delete my task (404)", async () => {
      assert.equal((await api('PUT', `/api/tasks/${task._id}`, { title: 'Hacked' }, tokenB)).status, 404);
      assert.equal((await api('DELETE', `/api/tasks/${task._id}`, undefined, tokenB)).status, 404);
    });

    it('lists tasks of a project and of all my projects', async () => {
      const one = await api('GET', `/api/tasks/${project._id}`, undefined, tokenA);
      assert.equal(one.body.length, 1);
      const all = await api('GET', '/api/tasks', undefined, tokenA);
      assert.equal(all.body.length, 1);
      const bobs = await api('GET', '/api/tasks', undefined, tokenB);
      assert.equal(bobs.body.length, 0);
    });

    it('adds and removes a comment', async () => {
      assert.equal((await api('POST', `/api/tasks/${task._id}/comments`, { text: '   ' }, tokenA)).status, 400);
      const added = await api('POST', `/api/tasks/${task._id}/comments`, { text: 'Looks good' }, tokenA);
      assert.equal(added.status, 201);
      assert.equal(added.body.comments.length, 1);
      assert.equal(added.body.comments[0].authorName, 'Alice');
      const commentId = added.body.comments[0]._id;
      const removed = await api('DELETE', `/api/tasks/${task._id}/comments/${commentId}`, undefined, tokenA);
      assert.equal(removed.body.comments.length, 0);
    });

    it('deleting a member unassigns their tasks', async () => {
      assert.equal((await api('DELETE', `/api/members/${member._id}`, undefined, tokenA)).status, 200);
      const all = await api('GET', `/api/tasks/${project._id}`, undefined, tokenA);
      assert.equal(all.body[0].assignedTo, null);
    });

    it('deleting a project deletes its tasks too', async () => {
      const del = await api('DELETE', `/api/projects/${project._id}`, undefined, tokenA);
      assert.equal(del.status, 200);
      const all = await api('GET', '/api/tasks', undefined, tokenA);
      assert.equal(all.body.length, 0);
    });

    it('invalid ids return 404 instead of crashing', async () => {
      assert.equal((await api('GET', '/api/projects/not-an-id', undefined, tokenA)).status, 404);
      assert.equal((await api('PUT', '/api/tasks/not-an-id', { title: 'x' }, tokenA)).status, 404);
    });
  });
});
