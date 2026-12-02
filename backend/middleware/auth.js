const jwt = require('jsonwebtoken');

// بيتأكد إن الطلب جاي ومعاه Header:  Authorization: Bearer <token>
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.sub;
    next();
  } catch (_err) {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

module.exports = { requireAuth };
