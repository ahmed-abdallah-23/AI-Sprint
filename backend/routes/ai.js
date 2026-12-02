const express = require('express');
const Task = require('../models/Task');
const Member = require('../models/Member');
const { generate } = require('../config/gemini');
const { getOwnedProject, getOwnedTask, logActivity } = require('../utils/ownership');
const { normalizeTask, pickMember, fallbackTasks, clampCount, normLang, langRule, str, list } = require('../utils/aiTasks');

const router = express.Router();

const STATUS_LABEL = { Pending: 'To Do', 'In Progress': 'In Progress', Completed: 'Done' };

// ---------- 1) Generate a full sprint: user stories + acceptance criteria ----------
router.post('/generate-sprint', async (req, res) => {
  const { projectId, goal, count } = req.body || {};
  const cleanGoal = str(goal, 2000);
  // المستخدم هو اللي بيحدد عدد المهام (من 3 لـ 20)
  const wanted = clampCount(count);
  const lang = normLang((req.body || {}).lang);
  if (!projectId || !cleanGoal) return res.status(400).json({ message: 'projectId and goal are required' });

  const project = await getOwnedProject(projectId, req.userId);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const [members, existing] = await Promise.all([
    Member.find({ owner: req.userId }),
    Task.find({ projectId: project._id }).select('title status assignedTo'),
  ]);

  // Context-aware prompt: it knows the project, the team and what already exists.
  const team = members.length
    ? members.map((m) => `- ${m.name}: ${m.role || 'no role set'}`).join('\n')
    : 'No team members added yet.';
  const already = existing.length ? existing.map((t) => `- ${t.title}`).join('\n') : 'None yet.';

  const prompt = `You are a senior agile project manager and product owner.
Project name: "${project.name}"
Project goal: "${cleanGoal}"

Team (name: role):
${team}

Tasks that already exist (do NOT repeat them):
${already}

Break the goal into EXACTLY ${wanted} specific, technical development tasks, in a sensible build order. Return exactly ${wanted} objects, no more and no fewer. Make each task meaningful: if the number is small, combine related work into broader tasks; if it is large, split the work into finer steps.
For each task return an object with exactly these keys:
- "title": short imperative title, max 12 words
- "description": 1-2 sentences of technical detail
- "userStory": "As a <role>, I want <capability> so that <benefit>."
- "acceptanceCriteria": array of 3 to 4 testable statements
- "priority": "High", "Medium" or "Low"
- "storyPoints": one of 1, 2, 3, 5, 8, 13
- "labels": array of 1 to 3 short lowercase tags
- "suggestedRole": best-suited role, e.g. "Frontend developer", "Backend developer", "AI engineer", "QA engineer", "DevOps engineer"
Return ONLY a JSON array of these objects. No explanation, no markdown.${langRule(lang)}`;

  const raw = await generate(prompt, { json: true });
  let items = Array.isArray(raw) ? raw : raw && Array.isArray(raw.tasks) ? raw.tasks : null;
  let source = 'ai';
  if (!items || items.length === 0) {
    source = 'fallback';
    items = fallbackTasks(project.name, wanted, lang);
  }

  const tasks = items.map(normalizeTask).filter((t) => t.title).slice(0, wanted);

  // Auto-assign by role, balancing the open workload of this project
  const load = new Map();
  for (const t of existing) {
    if (t.assignedTo && t.status !== 'Completed') load.set(String(t.assignedTo), (load.get(String(t.assignedTo)) || 0) + 1);
  }
  const docs = tasks.map((t) => ({ ...t, projectId: project._id, assignedTo: pickMember(t, members, load) }));
  const saved = await Task.insertMany(docs);

  await logActivity(
    req.userId,
    project._id,
    source === 'ai' ? `AI generated ${saved.length} tasks` : `Added ${saved.length} template tasks (AI unavailable)`,
    'ai',
    source === 'ai' ? 'ai.generated' : 'ai.template',
    { n: saved.length }
  );
  res.status(201).json({ message: 'AI Sprint generated and saved successfully', source, tasks: saved });
});

// ---------- 2) Break one task into subtasks ----------
router.post('/tasks/:id/subtasks', async (req, res) => {
  const { task, project } = await getOwnedTask(req.params.id, req.userId);
  if (!task) return res.status(404).json({ message: 'Task not found' });

  const lang = normLang((req.body || {}).lang);
  const prompt = `You are an agile coach. Break this development task into 3 to 6 small, concrete subtasks.
Task: "${task.title}"
Details: "${task.description || task.userStory || 'n/a'}"
Return ONLY a JSON array of short subtask titles (strings). No explanation, no markdown.${langRule(lang)}`;

  const raw = await generate(prompt, { json: true });
  const titles = list(raw, 6, 160);
  if (titles.length === 0) {
    return res.status(503).json({ message: 'The AI is unavailable right now. Please try again in a moment.' });
  }
  titles.forEach((title) => task.subtasks.push({ title, done: false }));
  await task.save();
  await logActivity(req.userId, project._id, `AI added ${titles.length} subtasks to “${task.title}”`, 'ai', 'ai.subtasks', { n: titles.length, title: task.title });
  res.json(task);
});

// ---------- 3) Rewrite the story / criteria of one task ----------
router.post('/tasks/:id/regenerate', async (req, res) => {
  const { task, project } = await getOwnedTask(req.params.id, req.userId);
  if (!task) return res.status(404).json({ message: 'Task not found' });

  const lang = normLang((req.body || {}).lang);
  const prompt = `You are a senior product owner. Improve the details of this task from the project "${project.name}" (goal: "${project.goal}").
Task title: "${task.title}"
Return ONE JSON object with exactly these keys:
- "description": 1-2 sentences of technical detail
- "userStory": "As a <role>, I want <capability> so that <benefit>."
- "acceptanceCriteria": array of 3 to 4 testable statements
- "priority": "High", "Medium" or "Low"
- "storyPoints": one of 1, 2, 3, 5, 8, 13
- "labels": array of 1 to 3 short lowercase tags
Return ONLY the JSON object. No explanation, no markdown.${langRule(lang)}`;

  const raw = await generate(prompt, { json: true });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return res.status(503).json({ message: 'The AI is unavailable right now. Please try again in a moment.' });
  }
  const clean = normalizeTask({ ...raw, title: task.title });
  task.description = clean.description || task.description;
  task.userStory = clean.userStory || task.userStory;
  if (clean.acceptanceCriteria.length) task.acceptanceCriteria = clean.acceptanceCriteria;
  task.priority = clean.priority;
  task.storyPoints = clean.storyPoints;
  if (clean.labels.length) task.labels = clean.labels;
  await task.save();
  await logActivity(req.userId, project._id, `AI rewrote the details of “${task.title}”`, 'ai', 'ai.rewrote', { title: task.title });
  res.json(task);
});

// ---------- 4) Auto-assign every unassigned open task by role ----------
router.post('/projects/:id/auto-assign', async (req, res) => {
  const project = await getOwnedProject(req.params.id, req.userId);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const members = await Member.find({ owner: req.userId });
  if (members.length === 0) return res.status(400).json({ message: 'Add team members first (Team page).' });

  const tasks = await Task.find({ projectId: project._id });
  const load = new Map();
  for (const t of tasks) {
    if (t.assignedTo && t.status !== 'Completed') load.set(String(t.assignedTo), (load.get(String(t.assignedTo)) || 0) + 1);
  }
  const todo = tasks.filter((t) => !t.assignedTo && t.status !== 'Completed');
  for (const t of todo) {
    t.assignedTo = pickMember(t, members, load);
    await t.save();
  }
  if (todo.length) await logActivity(req.userId, project._id, `Auto-assigned ${todo.length} tasks by role`, 'ai', 'ai.autoassigned', { n: todo.length });
  res.json({ assigned: todo.length, tasks: await Task.find({ projectId: project._id }).sort({ createdAt: 1 }) });
});

// ---------- 5) Daily stand-up summary ----------
router.post('/projects/:id/standup', async (req, res) => {
  const project = await getOwnedProject(req.params.id, req.userId);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const lang = normLang((req.body || {}).lang);
  const H = lang === 'ar' ? ['أمس', 'اليوم', 'العوائق'] : ['Yesterday', 'Today', 'Blockers'];
  const nothing = lang === 'ar' ? '- لا شيء' : '- Nothing';
  const [tasks, members] = await Promise.all([Task.find({ projectId: project._id }), Member.find({ owner: req.userId })]);
  const name = (id) => members.find((m) => String(m._id) === String(id))?.name || 'Unassigned';
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const doneRecently = tasks.filter((t) => t.status === 'Completed' && t.completedAt && t.completedAt.getTime() >= dayAgo);
  const inProgress = tasks.filter((t) => t.status === 'In Progress');
  const pending = tasks.filter((t) => t.status === 'Pending');
  const overdue = tasks.filter((t) => t.status !== 'Completed' && t.dueDate && t.dueDate.getTime() < Date.now());
  const line = (t) => `- ${t.title} (${name(t.assignedTo)})`;
  const block = (arr) => (arr.length ? arr.map(line).join('\n') : nothing);

  const facts = `Project: ${project.name}
Completed in the last 24h:
${block(doneRecently)}
In progress:
${block(inProgress)}
Not started:
${block(pending.slice(0, 8))}
Overdue:
${block(overdue)}`;

  const text = await generate(
    `You are a scrum master. Write a short daily stand-up summary (max 120 words) from these facts.
Use exactly three headings: "${H[0]}", "${H[1]}", "${H[2]}". Plain text, short bullets starting with "-". Do not invent anything.${lang === 'ar' ? '\nWrite in clear Modern Standard Arabic (keep names and technical terms as they are).' : ''}

${facts}`
  );

  if (text) return res.json({ summary: text, source: 'ai' });
  res.json({
    summary: `${H[0]}\n${block(doneRecently)}\n\n${H[1]}\n${block(inProgress)}\n\n${H[2]}\n${block(overdue)}`,
    source: 'fallback',
  });
});

// ---------- 6) Floating assistant chat ----------
router.post('/chat', async (req, res) => {
  const { projectId, message, history } = req.body || {};
  const question = str(message, 1000);
  const lang = normLang((req.body || {}).lang);
  if (!question) return res.status(400).json({ message: 'Message is required' });

  let context = 'The user is on the dashboard (no project is open).';
  if (projectId) {
    const project = await getOwnedProject(projectId, req.userId);
    if (project) {
      const [tasks, members] = await Promise.all([
        Task.find({ projectId: project._id }).limit(60),
        Member.find({ owner: req.userId }),
      ]);
      const name = (id) => members.find((m) => String(m._id) === String(id))?.name || 'unassigned';
      context =
        `Open project: "${project.name}". Goal: "${project.goal}".\n` +
        (project.sprintEnd ? `Sprint ends: ${project.sprintEnd.toISOString().slice(0, 10)}.\n` : '') +
        `Tasks:\n` +
        (tasks.map((t) => `- [${STATUS_LABEL[t.status]}] ${t.title} (${t.priority}, ${t.storyPoints} pts, ${name(t.assignedTo)})`).join('\n') ||
          '- none yet');
    }
  }

  const past = (Array.isArray(history) ? history : [])
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${str(h.text, 600)}`)
    .join('\n');

  const reply = await generate(
    `You are "Sprint Assistant", a concise agile project-management helper inside the AI Sprint app.
Answer using the project data below when relevant. If asked something the data cannot answer, say so briefly. Keep answers under 120 words.${lang === 'ar' ? '\nReply in clear Modern Standard Arabic (keep names and technical terms as they are).' : ''}

${context}

${past ? `Conversation so far:\n${past}\n` : ''}User: ${question}
Assistant:`,
    { retries: 2 }
  );

  if (reply) return res.json({ reply, source: 'ai' });
  res.json({ reply: lang === 'ar' ? 'تعذّر الوصول إلى الذكاء الاصطناعي الآن. حاول مرة أخرى بعد قليل.' : 'I could not reach the AI right now. Please try again in a moment.', source: 'fallback' });
});

module.exports = router;
