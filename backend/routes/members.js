const express = require('express');
const Member = require('../models/Member');
const Task = require('../models/Task');
const { isId } = require('../utils/ownership');

const router = express.Router();

router.post('/', async (req, res) => {
  const { name, role, email } = req.body || {};
  if (!String(name || '').trim()) return res.status(400).json({ message: 'Member name is required' });
  const member = await Member.create({
    owner: req.userId,
    name: String(name).trim(),
    role: String(role || '').trim(),
    email: String(email || '').trim(),
  });
  res.status(201).json(member);
});

router.get('/', async (req, res) => {
  res.json(await Member.find({ owner: req.userId }).sort({ createdAt: -1 }));
});

router.put('/:id', async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ message: 'Member not found' });
  const member = await Member.findOne({ _id: req.params.id, owner: req.userId });
  if (!member) return res.status(404).json({ message: 'Member not found' });

  const { name, role, email } = req.body || {};
  if (name !== undefined) {
    if (!String(name).trim()) return res.status(400).json({ message: 'Member name is required' });
    member.name = String(name).trim();
  }
  if (role !== undefined) member.role = String(role).trim();
  if (email !== undefined) member.email = String(email).trim();
  await member.save();
  res.json(member);
});

router.delete('/:id', async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ message: 'Member not found' });
  const member = await Member.findOneAndDelete({ _id: req.params.id, owner: req.userId });
  if (!member) return res.status(404).json({ message: 'Member not found' });
  // Tasks assigned to this member become unassigned
  await Task.updateMany({ assignedTo: member._id }, { assignedTo: null });
  res.json({ message: 'Member deleted' });
});

module.exports = router;
