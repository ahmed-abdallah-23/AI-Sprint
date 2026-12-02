const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    name: { type: String, required: true, trim: true },
    goal: { type: String, default: '' },
    // Sprint dates (optional). Used for the burndown chart and the "days left" badge.
    sprintStart: { type: Date, default: null },
    sprintEnd: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);
