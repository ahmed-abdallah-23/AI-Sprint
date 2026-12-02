const express = require('express');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Activity = require('../models/Activity');
const { getOwnedProject, logActivity } = require('../utils/ownership');

const router = express.Router();

const toDate = (v) => {
  if (v === null || v === '' || v === undefined) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Create
router.post('/', async (req, res) => {
  const { name, goal, sprintStart, sprintEnd } = req.body || {};
  if (!String(name || '').trim()) return res.status(400).json({ message: 'Project name is required' });
  const start = toDate(sprintStart);
  const end = toDate(sprintEnd);
  if (start && end && end < start) return res.status(400).json({ message: 'Sprint end must be after the start' });

  const project = await Project.create({
    owner: req.userId,
    name: String(name).trim(),
    goal: String(goal || '').trim(),
    sprintStart: start,
    sprintEnd: end,
  });
  await logActivity(req.userId, project._id, `Created project “${project.name}”`, 'project', 'project.created', { name: project.name });
  res.status(201).json(project);
});

// List (only my projects)
router.get('/', async (req, res) => {
  res.json(await Project.find({ owner: req.userId }).sort({ createdAt: -1 }));
});

// One project
router.get('/:id', async (req, res) => {
  const project = await getOwnedProject(req.params.id, req.userId);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json(project);
});

// Update
router.put('/:id', async (req, res) => {
  const project = await getOwnedProject(req.params.id, req.userId);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const body = req.body || {};
  if (body.name !== undefined) {
    if (!String(body.name).trim()) return res.status(400).json({ message: 'Project name is required' });
    project.name = String(body.name).trim();
  }
  if (body.goal !== undefined) project.goal = String(body.goal).trim();
  if (body.sprintStart !== undefined) project.sprintStart = toDate(body.sprintStart);
  if (body.sprintEnd !== undefined) project.sprintEnd = toDate(body.sprintEnd);
  if (project.sprintStart && project.sprintEnd && project.sprintEnd < project.sprintStart) {
    return res.status(400).json({ message: 'Sprint end must be after the start' });
  }
  await project.save();
  res.json(project);
});

// Delete (and its tasks + activity)
router.delete('/:id', async (req, res) => {
  const project = await getOwnedProject(req.params.id, req.userId);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  await Promise.all([
    Task.deleteMany({ projectId: project._id }),
    Activity.deleteMany({ projectId: project._id }),
    project.deleteOne(),
  ]);
  res.json({ message: 'Project and its tasks deleted' });
});

module.exports = router;
