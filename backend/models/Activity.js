const mongoose = require('mongoose');

// Simple activity feed: "Ahmed moved 'Build API' to Done"
const activitySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', index: true },
    actorName: { type: String, default: '' },
    type: { type: String, default: 'info' },
    // code + data بيخلّوا الفرونت يعرض الرسالة بلغة المستخدم (message بتفضل نسخة إنجليزي احتياطية)
    code: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    message: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('Activity', activitySchema);
