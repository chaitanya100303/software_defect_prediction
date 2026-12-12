const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const multer = require('multer');

const defaultTmpDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'defectlens', 'tmp')
  : path.join(__dirname, '..', 'storage', 'tmp');
const tmpDir = path.resolve(process.env.TMP_UPLOAD_DIR || defaultTmpDir);
fs.mkdirSync(tmpDir, { recursive: true });

const ALLOWED_EXTENSIONS = new Set([
  '.py',
  '.c',
  '.h',
  '.cpp',
  '.cc',
  '.cxx',
  '.hpp',
  '.java',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.csv',
]);
const maxMb = Number(process.env.MAX_UPLOAD_SIZE_MB || 2);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, tmpDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    const err = new Error(
      `Unsupported file extension '${ext || 'unknown'}'. Supported uploads: Python (.py), C (.c/.h), C++ (.cpp/.hpp), Java (.java), JS/TS (.js/.ts), or metrics CSV (.csv).`
    );
    err.statusCode = 400;
    return cb(err);
  }
  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxMb * 1024 * 1024,
    files: 1,
  },
});

module.exports = { upload, tmpDir };
