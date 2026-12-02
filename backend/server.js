const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');

dotenv.config();

const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const taskRoutes = require('./routes/tasks');
const memberRoutes = require('./routes/members');
const activityRoutes = require('./routes/activity');
const aiRoutes = require('./routes/ai');
const { requireAuth } = require('./middleware/auth');
const { initRealtime, broadcastWrites } = require('./utils/realtime');
const User = require('./models/User');
const Project = require('./models/Project');
const Member = require('./models/Member');

if (!process.env.JWT_SECRET) console.warn('⚠️  JWT_SECRET is missing in .env — login will not work.');
if (!process.env.GEMINI_API_KEY) console.warn('⚠️  GEMINI_API_KEY is missing in .env — AI features will use fallbacks.');

const app = express();

// Middlewares
app.use(express.json({ limit: '1mb' }));
// CORS_ORIGIN can be a comma-separated allow-list (e.g. http://localhost:8080,https://app.example.com).
// Left empty, every origin is allowed (fine for local development).
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : true;
app.use(cors({ origin: corsOrigin }));

// --- Public routes ---
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);

// --- Everything below needs a valid JWT ---
app.use('/api', requireAuth);
app.use('/api', broadcastWrites); // real-time: tell the team about every change
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/ai', aiRoutes);

// Unknown API route
app.use('/api', (_req, res) => res.status(404).json({ message: 'Route not found' }));

// Central error handler (Express 5 forwards rejected async handlers here)
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ message: err.message });
  }
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

// Data created before accounts had owners is given to the oldest account, once.
async function adoptOrphans() {
  const first = await User.findOne().sort({ createdAt: 1 });
  if (!first) return;
  const orphan = { $or: [{ owner: { $exists: false } }, { owner: null }] };
  const [p, m] = await Promise.all([
    Project.updateMany(orphan, { owner: first._id }),
    Member.updateMany(orphan, { owner: first._id }),
  ]);
  if (p.modifiedCount || m.modifiedCount) {
    console.log(`🔧 Assigned ${p.modifiedCount} old projects and ${m.modifiedCount} old members to ${first.email}`);
  }
}

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('✅ Connected to MongoDB successfully');
    await adoptOrphans();
  })
  .catch((err) => console.error('❌ MongoDB Connection Error:', err));

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
initRealtime(server, corsOrigin);
server.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT} (REST + WebSocket)`);
});
