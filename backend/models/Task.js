const mongoose = require('mongoose');

const subtaskSchema = new mongoose.Schema(
  { title: { type: String, required: true, trim: true }, done: { type: Boolean, default: false } },
  { _id: true }
);

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, default: 'Unknown' },
    text: { type: String, required: true, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const PRIORITIES = ['Low', 'Medium', 'High'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];

const taskSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    // Agile fields produced by the AI (and editable by hand)
    userStory: { type: String, default: '' },
    acceptanceCriteria: { type: [String], default: [] },
    priority: { type: String, enum: PRIORITIES, default: 'Medium' },
    storyPoints: { type: Number, default: 0, min: 0, max: 100 },
    labels: { type: [String], default: [] },
    suggestedRole: { type: String, default: '' },
    dueDate: { type: Date, default: null },
    status: { type: String, enum: STATUSES, default: 'Pending' },
    completedAt: { type: Date, default: null },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    subtasks: { type: [subtaskSchema], default: [] },
    comments: { type: [commentSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Task', taskSchema);
module.exports.PRIORITIES = PRIORITIES;
module.exports.STATUSES = STATUSES;
