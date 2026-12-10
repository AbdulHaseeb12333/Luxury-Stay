const express = require('express');
const router = express.Router();
const {
  getPublicHeroSettings,
  uploadHeroSlideVideo,
  updateHeroSlides,
  getSystemSettings,
  updateSystemSettings,
} = require('../controllers/settings.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');
const { uploadHeroVideo } = require('../middleware/upload.middleware');

router.get('/public', getPublicHeroSettings);
router.get('/', protect, getSystemSettings);
router.put('/', protect, authorizeRoles('admin'), updateSystemSettings);
router.put('/hero', protect, authorizeRoles('admin'), updateHeroSlides);
router.post('/hero-video', protect, authorizeRoles('admin'), uploadHeroVideo, uploadHeroSlideVideo);

module.exports = router;