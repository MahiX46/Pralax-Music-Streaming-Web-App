const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(requireAuth);

router.get('/', (req, res) => res.json({ likedSongs: req.user.likedSongs, playlist: req.user.playlist }));

router.put('/:kind/:filename', async (req, res) => {
  const field = req.params.kind === 'likes' ? 'likedSongs' : req.params.kind === 'playlist' ? 'playlist' : null;
  const filename = req.params.filename;
  if (!field || !filename || filename.length > 255 || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).json({ message: 'Invalid library item.' });
  }
  try {
    const values = req.user[field];
    req.user[field] = values.includes(filename)
      ? values.filter((item) => item !== filename)
      : [...values, filename];
    await req.user.save();
    return res.json({ likedSongs: req.user.likedSongs, playlist: req.user.playlist });
  } catch (error) {
    console.error('Library update error:', error.message);
    return res.status(500).json({ message: 'Could not update your library.' });
  }
});

module.exports = router;
