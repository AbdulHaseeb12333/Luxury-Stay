const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ==================== ROOM MEDIA UPLOAD (EXISTING - UNTOUCHED) ====================
const uploadDir = path.join(__dirname, '../uploads/rooms');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${file.fieldname}-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'images' && file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else if (file.fieldname === 'video' && file.mimetype.startsWith('video/')) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images and video files are allowed.'), false);
  }
};

const uploadRoomMedia = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max
  },
}).fields([
  { name: 'images', maxCount: 5 },
  { name: 'video', maxCount: 1 },
]);

// ==================== LANDING HERO VIDEO UPLOAD ====================
const heroUploadDir = path.join(__dirname, '../uploads/hero');
if (!fs.existsSync(heroUploadDir)) {
  fs.mkdirSync(heroUploadDir, { recursive: true });
}

const heroStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, heroUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.mp4';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `hero-video-${uniqueSuffix}${ext}`);
  },
});

const heroVideoFilter = (req, file, cb) => {
  if (file.mimetype && file.mimetype.startsWith('video/')) {
    cb(null, true);
  } else {
    cb(new Error('Only video files (MP4, WebM, MOV) are allowed for the Hero Showcase.'), false);
  }
};

const heroMulter = multer({
  storage: heroStorage,
  fileFilter: heroVideoFilter,
  limits: {
    fileSize: 150 * 1024 * 1024, // 150MB max so admin can upload long videos and trim up to 20s
  },
}).single('video');

const uploadHeroVideo = (req, res, next) => {
  heroMulter(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          message: 'Video file is too large. Maximum allowed size is 150 MB.',
        });
      }
      return res.status(400).json({
        message: err.message || 'Video upload failed.',
      });
    }
    next();
  });
};

// ==================== ONLINE PAYMENT SCREENSHOT UPLOAD ====================
const paymentUploadDir = path.join(__dirname, '../uploads/payments');
if (!fs.existsSync(paymentUploadDir)) {
  fs.mkdirSync(paymentUploadDir, { recursive: true });
}

const paymentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, paymentUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `payment-proof-${uniqueSuffix}${ext}`);
  },
});

const paymentImageFilter = (req, file, cb) => {
  if (file.mimetype && file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(
      new Error('Only image screenshots (JPG, PNG, WebP) are allowed for payment verification.'),
      false
    );
  }
};

const paymentMulter = multer({
  storage: paymentStorage,
  fileFilter: paymentImageFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
}).single('screenshot');

const uploadPaymentProof = (req, res, next) => {
  paymentMulter(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          message: 'Screenshot is too large. Maximum allowed size is 10 MB.',
        });
      }
      return res.status(400).json({
        message: err.message || 'Payment screenshot upload failed.',
      });
    }
    next();
  });
};

module.exports = { uploadRoomMedia, uploadHeroVideo, uploadPaymentProof };