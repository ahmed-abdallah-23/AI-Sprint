const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

let io = null;

// Every account (and its whole team) lives in one room: "user:<id>".
// Anyone signed into the account joins it and hears about every change.
const room = (userId) => `user:${userId}`;

function initRealtime(httpServer, corsOrigin) {
  io = new Server(httpServer, {
    cors: { origin: corsOrigin },
    // WebSocket first, long-polling as an automatic fallback (proxies, firewalls)
    transports: ['websocket', 'polling'],
  });

  // Same JWT as the REST API: no valid token, no connection.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication required'));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.data.userId = String(payload.sub);
      next();
    } catch (_err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(room(socket.data.userId));
  });

  return io;
}

// scope: 'tasks' | 'projects' | 'members' | 'activity'
// originSocketId: the tab that made the change already has the new data, so skip it.
function emitChange(userId, scope, originSocketId) {
  if (!io || !userId) return;
  let target = io.to(room(String(userId)));
  if (originSocketId) target = target.except(originSocketId);
  target.emit('sync', { scope, at: Date.now() });
}

// Express middleware: after any successful write (POST/PUT/DELETE) tell the team.
// One place covers every route, including the AI ones, so nothing can be forgotten.
function broadcastWrites(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    const seg = req.originalUrl.split('?')[0].split('/').filter(Boolean); // ['api','tasks',...]
    let scope = seg[1];
    // AI endpoints mostly change tasks (generate, subtasks, rewrite, auto-assign)
    if (scope === 'ai') scope = seg[2] === 'chat' || (seg[2] === 'projects' && seg[4] === 'standup') ? null : 'tasks';
    if (!['tasks', 'projects', 'members'].includes(scope)) return;
    const origin = req.headers['x-socket-id'];
    emitChange(req.userId, scope, typeof origin === 'string' ? origin : undefined);
    // A project change (delete) or any task change also adds activity entries
    emitChange(req.userId, 'activity', typeof origin === 'string' ? origin : undefined);
  });
  next();
}

module.exports = { initRealtime, emitChange, broadcastWrites };
