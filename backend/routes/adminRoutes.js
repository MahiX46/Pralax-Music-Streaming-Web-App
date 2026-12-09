const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const { requireAuth, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();
router.get('/stats', requireAuth, requireAdmin, async (req, res) => {
  try {
    const users = await User.countDocuments();
    const playlistCount = await User.countDocuments({ playlist: { $exists: true, $ne: [] } });
    return res.json({ users, playlistCount, database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
  } catch (error) {
    console.error('Admin stats error:', error.message);
    return res.status(500).json({ message: 'Could not load admin statistics.' });
  }
});
module.exports = router;
