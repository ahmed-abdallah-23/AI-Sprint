const mongoose = require('mongoose');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Activity = require('../models/Activity');
const User = require('../models/User');

const isId = (id) => mongoose.isValidObjectId(id);

// Returns the project only if it belongs to the signed-in user.
async function getOwnedProject(projectId, userId) {
  if (!isId(projectId)) return null;
  return Project.findOne({ _id: projectId, owner: userId });
}

// Returns { task, project } only if the task's project belongs to the signed-in user.
async function getOwnedTask(taskId, userId) {
  if (!isId(taskId)) return {};
  const task = await Task.findById(taskId);
  if (!task) return {};
  const project = await getOwnedProject(task.projectId, userId);
  if (!project) return {};
  return { task, project };
}

async function actorName(userId) {
  const u = await User.findById(userId).select('name');
  return u ? u.name : 'Someone';
}

// Fire-and-forget: a failed log entry must never break the real request.
async function logActivity(userId, projectId, message, type = 'info', code = '', data = {}) {
  try {
    await Activity.create({ owner: userId, projectId, actorName: await actorName(userId), type, message, code, data });
  } catch (err) {
    console.error('Activity log failed:', err.message);
  }
}

module.exports = { isId, getOwnedProject, getOwnedTask, logActivity, actorName };
