// Unit tests for the AI helpers (no database, no network, no extra packages needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeTask,
  pickMember,
  fallbackTasks,
  roleFamily,
  clampCount,
  normLang,
  langRule,
  nearestFib,
  MIN_TASKS,
  MAX_TASKS,
  DEFAULT_TASKS,
} = require('../utils/aiTasks');

test('clampCount keeps the task count between 3 and 20', () => {
  assert.equal(clampCount(1), MIN_TASKS);
  assert.equal(clampCount(100), MAX_TASKS);
  assert.equal(clampCount(7), 7);
  assert.equal(clampCount('12'), 12);
  assert.equal(clampCount(6.6), 7);
});

test('clampCount falls back to the default for bad input', () => {
  assert.equal(clampCount(undefined), DEFAULT_TASKS);
  assert.equal(clampCount('abc'), DEFAULT_TASKS);
  assert.equal(clampCount(NaN), DEFAULT_TASKS);
});

test('nearestFib snaps story points to the Fibonacci scale', () => {
  assert.equal(nearestFib(4), 3);
  assert.equal(nearestFib(6), 5);
  assert.equal(nearestFib(100), 13);
  assert.equal(nearestFib(0), 3);
  assert.equal(nearestFib('x'), 3);
});

test('normalizeTask cleans a full AI object', () => {
  const t = normalizeTask({
    title: '  Build login page  ',
    description: 'Form + validation',
    userStory: 'As a user, I want to log in so that I see my data.',
    acceptanceCriteria: ['Works', '', 'Shows errors'],
    priority: 'high',
    storyPoints: 4,
    labels: ['Frontend', 'auth'],
    suggestedRole: 'Frontend developer',
  });
  assert.equal(t.title, 'Build login page');
  assert.equal(t.priority, 'High');
  assert.equal(t.storyPoints, 3);
  assert.deepEqual(t.acceptanceCriteria, ['Works', 'Shows errors']);
  assert.equal(t.suggestedRole, 'Frontend developer');
});

test('normalizeTask accepts a plain string and applies safe defaults', () => {
  const t = normalizeTask('Write docs');
  assert.equal(t.title, 'Write docs');
  assert.equal(t.priority, 'Medium');
  assert.equal(t.storyPoints, 3);
  assert.deepEqual(t.acceptanceCriteria, []);
});

test('normalizeTask rejects an unknown priority and truncates long titles', () => {
  const t = normalizeTask({ title: 'x'.repeat(500), priority: 'urgent' });
  assert.equal(t.priority, 'Medium');
  assert.equal(t.title.length, 140);
});

test('roleFamily recognises English and Arabic roles', () => {
  assert.equal(roleFamily('Frontend developer'), 'frontend');
  assert.equal(roleFamily('Backend developer'), 'backend');
  assert.equal(roleFamily('QA engineer'), 'qa');
  assert.equal(roleFamily('DevOps engineer'), 'devops');
  assert.equal(roleFamily('مطور واجهات'), 'frontend');
  assert.equal(roleFamily('مهندس اختبار'), 'qa');
  assert.equal(roleFamily('Product Owner'), '');
});

test('roleFamily does not match inside other words', () => {
  assert.equal(roleFamily('trainer'), ''); // "ai" is inside "trainer"
  assert.equal(roleFamily('builder'), ''); // "ui" is inside "builder"
});

test('pickMember assigns by role family', () => {
  const members = [
    { _id: 'f1', role: 'Frontend developer' },
    { _id: 'b1', role: 'Backend developer' },
  ];
  const load = new Map();
  assert.equal(pickMember({ suggestedRole: 'Backend developer', labels: [] }, members, load), 'b1');
  assert.equal(pickMember({ suggestedRole: 'Frontend developer', labels: [] }, members, load), 'f1');
});

test('pickMember balances the load between members with the same role', () => {
  const members = [
    { _id: 'b1', role: 'Backend developer' },
    { _id: 'b2', role: 'Backend developer' },
  ];
  const load = new Map();
  const task = { suggestedRole: 'Backend developer', labels: [] };
  const picked = [pickMember(task, members, load), pickMember(task, members, load), pickMember(task, members, load)];
  assert.deepEqual(picked.slice(0, 2).sort(), ['b1', 'b2']);
  assert.equal(load.get('b1') + load.get('b2'), 3);
});

test('pickMember falls back to the least busy member when no role matches', () => {
  const members = [
    { _id: 'a', role: 'Designer' },
    { _id: 'b', role: 'Designer' },
  ];
  const load = new Map([['a', 5]]);
  assert.equal(pickMember({ suggestedRole: 'DevOps engineer', labels: [] }, members, load), 'b');
});

test('pickMember returns null when the team is empty', () => {
  assert.equal(pickMember({ suggestedRole: 'x', labels: [] }, [], new Map()), null);
});

test('fallbackTasks returns the requested number of complete tasks', () => {
  for (const n of [3, 5, 10]) {
    const tasks = fallbackTasks('Pet shop', n);
    assert.equal(tasks.length, n);
    for (const t of tasks) {
      assert.ok(t.title);
      assert.ok(t.userStory);
      assert.ok(t.acceptanceCriteria.length >= 3);
    }
  }
});

test('fallbackTasks can answer in Arabic', () => {
  const [t] = fallbackTasks('متجر', 3, 'ar');
  assert.match(t.userStory, /بصفتي/);
});

test('normLang and langRule', () => {
  assert.equal(normLang('ar-EG'), 'ar');
  assert.equal(normLang('en'), 'en');
  assert.equal(normLang(undefined), 'en');
  assert.equal(langRule('en'), '');
  assert.match(langRule('ar'), /Arabic/);
});
