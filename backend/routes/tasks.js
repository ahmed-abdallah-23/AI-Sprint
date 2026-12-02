const express = require('express');
const Task = require('../models/Task');
const Project = require('../models/Project');
const Member = require('../models/Member');
const { PRIORITIES, STATUSES } = require('../models/Task');
const { getOwnedProject, getOwnedTask, logActivity, actorName, isId } = require('../utils/ownership');
const { str, list } = require('../utils/aiTasks');

const router = express.Router();

const STATUS_LABEL = { Pending: 'To Do', 'In Progress': 'In Progress', Completed: 'Done' };

const toDate = (v) => {
  if (v === null || v === '' || v === undefined) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Copies only the fields we allow from the request body, with validation.
function pickFields(body, { partial }) {
  const out = {};
  const err = (message) => ({ error: message });

  if (body.title !== undefined || !partial) {
    const title = str(body.title, 140);
    if (!title) return err('Task title is required');
    out.title = title;
  }
  if (body.description !== undefined) out.description = str(body.description, 1500);
  if (body.userStory !== undefined) out.userStory = str(body.userStory, 600);
  if (body.acceptanceCriteria !== undefined) out.acceptanceCriteria = list(body.acceptanceCriteria, 10, 300);
  if (body.labels !== undefined) out.labels = list(body.labels, 6, 24);
  if (body.suggestedRole !== undefined) out.suggestedRole = str(body.suggestedRole, 40);
  if (body.priority !== undefined) {
    if (!PRIORITIES.includes(body.priority)) return err('Invalid priority');
    out.priority = body.priority;
  }
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) return err('Invalid status');
    out.status = body.status;
  }
  if (body.storyPoints !== undefined) {
    const n = Number(body.storyPoints);
    if (!Number.isFinite(n) || n < 0 || n > 100) return err('Invalid story points');
    out.storyPoints = n === 0 ? 0 : Math.round(n);
  }
  if (body.dueDate !== undefined) out.dueDate = toDate(body.dueDate);
  if (body.assignedTo !== undefined) out.assignedTo = body.assignedTo || null;
  if (body.subtasks !== undefined) {
    if (!Array.isArray(body.subtasks)) return err('Invalid subtasks');
    out.subtasks = body.subtasks
      .map((s) => ({ ...(isId(s._id) ? { _id: s._id } : {}), title: str(s.title, 200), done: !!s.done }))
      .filter((s) => s.title)
      .slice(0, 30);
  }
  return { fields: out };
}

async function checkMember(userId, memberId) {
  if (!memberId) return true;
  if (!isId(memberId)) return false;
  return !!(await Member.exists({ _id: memberId, owner: userId }));
}

// All tasks across my projects (dashboard)
router.get('/', async (req, res) => {
  const projects = await Project.find({ owner: req.userId }).select('_id');
  const tasks = await Task.find({ projectId: { $in: projects.map((p) => p._id) } }).sort({ createdAt: 1 });
  res.json(tasks);
});

// Tasks of one project
router.get('/:projectId', async (req, res) => {
  const project = await getOwnedProject(req.params.projectId, req.userId);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json(await Task.find({ projectId: project._id }).sort({ createdAt: 1 }));
});

// Create
router.post('/', async (req, res) => {
  const body = req.body || {};
  const project = await getOwnedProject(body.projectId, req.userId);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const { fields, error } = pickFields(body, { partial: false });
  if (error) return res.status(400).json({ message: error });
  if (!(await checkMember(req.userId, fields.assignedTo))) return res.status(400).json({ message: 'Unknown team member' });

  if (fields.status === 'Completed') fields.completedAt = new Date();
  const task = await Task.create({ ...fields, projectId: project._id });
  await logActivity(req.userId, project._id, `Added task “${task.title}”`, 'task', 'task.added', { title: task.title });
  res.status(201).json(task);
});

// Update (move, assign, edit, subtasks...)
router.put('/:id', async (req, res) => {
  const { task, project } = await getOwnedTask(req.params.id, req.userId);
  if (!task) return res.status(404).json({ message: 'Task not found' });

  const { fields, error } = pickFields(req.body || {}, { partial: true });
  if (error) return res.status(400).json({ message: error });
  if (!(await checkMember(req.userId, fields.assignedTo))) return res.status(400).json({ message: 'Unknown team member' });

  const statusChanged = fields.status !== undefined && fields.status !== task.status;
  const assignChanged =
    fields.assignedTo !== undefined && String(fields.assignedTo || '') !== String(task.assignedTo || '');

  if (statusChanged) fields.completedAt = fields.status === 'Completed' ? new Date() : null;
  task.set(fields);
  await task.save();

  if (statusChanged) {
    await logActivity(req.userId, project._id, `Moved “${task.title}” to ${STATUS_LABEL[task.status]}`, 'move', 'task.moved', { title: task.title, status: task.status });
  }
  if (assignChanged) {
    const m = task.assignedTo ? await Member.findById(task.assignedTo).select('name') : null;
    await logActivity(
      req.userId,
      project._id,
      m ? `Assigned “${task.title}” to ${m.name}` : `Unassigned “${task.title}”`,
      'assign',
      m ? 'task.assigned' : 'task.unassigned',
      { title: task.title, member: m ? m.name : '' }
    );
  }
  res.json(task);
});

// Delete
router.delete('/:id', async (req, res) => {
  const { task, project } = await getOwnedTask(req.params.id, req.userId);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  await task.deleteOne();
  await logActivity(req.userId, project._id, `Deleted task “${task.title}”`, 'task', 'task.deleted', { title: task.title });
  res.json({ message: 'Task deleted' });
});

// Add a comment
router.post('/:id/comments', async (req, res) => {
  const { task, project } = await getOwnedTask(req.params.id, req.userId);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const text = str((req.body || {}).text, 1000);
  if (!text) return res.status(400).json({ message: 'Comment cannot be empty' });

  task.comments.push({ author: req.userId, authorName: await actorName(req.userId), text });
  await task.save();
  await logActivity(req.userId, project._id, `Commented on “${task.title}”`, 'comment', 'task.commented', { title: task.title });
  res.status(201).json(task);
});

// Delete a comment
router.delete('/:id/comments/:commentId', async (req, res) => {
  const { task } = await getOwnedTask(req.params.id, req.userId);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  const comment = task.comments.id(req.params.commentId);
  if (!comment) return res.status(404).json({ message: 'Comment not found' });
  comment.deleteOne();
  await task.save();
  res.json(task);
});

module.exports = router;
