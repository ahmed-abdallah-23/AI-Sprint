const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

// POST /api/auth/register  { name, email, password }
router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!name) return res.status(400).json({ message: 'Name is required' });
    if (!EMAIL_RE.test(email)) return res.status(400).json({ message: 'A valid email is required' });
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    if (await User.findOne({ email })) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    res.status(201).json({ token: signToken(user), user });
  } catch (error) {
    res.status(500).json({ message: 'Could not create account', error: error.message });
  }
});

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const user = await User.findOne({ email });
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ message: 'Incorrect email or password' });

    res.status(200).json({ token: signToken(user), user });
  } catch (error) {
    res.status(500).json({ message: 'Could not sign in', error: error.message });
  }
});

// GET /api/auth/me  (محتاج token)
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ message: 'User no longer exists' });
    res.status(200).json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Could not load user', error: error.message });
  }
});

// PUT /api/auth/me  { name }   (تعديل الاسم)
router.put('/me', requireAuth, async (req, res) => {
  try {
    const name = String((req.body || {}).name || '').trim();
    if (!name) return res.status(400).json({ message: 'Name is required' });
    if (name.length > 60) return res.status(400).json({ message: 'Name is too long (60 characters max)' });

    const user = await User.findByIdAndUpdate(req.userId, { name }, { new: true });
    if (!user) return res.status(401).json({ message: 'User no longer exists' });
    res.status(200).json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Could not update profile', error: error.message });
  }
});

// PUT /api/auth/password  { currentPassword, newPassword }
router.put('/password', requireAuth, async (req, res) => {
  try {
    const currentPassword = String((req.body || {}).currentPassword || '');
    const newPassword = String((req.body || {}).newPassword || '');
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ message: 'User no longer exists' });
    // 400 (مش 401) عشان الفرونت ما يعملش Logout تلقائي على باسورد غلط
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(400).json({ message: 'Your current password is incorrect' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    res.status(200).json({ message: 'Password updated' });
  } catch (error) {
    res.status(500).json({ message: 'Could not change password', error: error.message });
  }
});

module.exports = router;
