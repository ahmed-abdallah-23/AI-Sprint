const express = require('express');
const Activity = require('../models/Activity');
const { isId } = require('../utils/ownership');

const router = express.Router();

// GET /api/activity?projectId=...&limit=30   (only my own activity)
router.get('/', async (req, res) => {
  const filter = { owner: req.userId };
  if (req.query.projectId) {
    if (!isId(req.query.projectId)) return res.json([]);
    filter.projectId = req.query.projectId;
  }
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
  res.json(await Activity.find(filter).sort({ createdAt: -1 }).limit(limit));
});

module.exports = router;
