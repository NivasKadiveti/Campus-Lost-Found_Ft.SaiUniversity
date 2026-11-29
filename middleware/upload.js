// middleware/upload.js - safe image uploads with multer (disk storage in public/uploads)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const uploadDir = path.join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

// Only these types are accepted. The file extension comes from THIS list, not from the user's file name.
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, crypto.randomUUID() + ALLOWED[file.mimetype])
});

const fileFilter = (req, file, cb) => {
  if (ALLOWED[file.mimetype]) return cb(null, true);
  cb(new AppError('Only JPG, PNG or WebP images are allowed.', 400));
};

module.exports = multer({ storage, fileFilter, limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
