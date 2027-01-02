const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const ApiError = require('../utils/ApiError');

const MAX_RESUME_BYTES = (parseInt(process.env.MAX_RESUME_SIZE_MB, 10) || 5) * 1024 * 1024;
const MAX_IMAGE_BYTES = (parseInt(process.env.MAX_IMAGE_SIZE_MB, 10) || 2) * 1024 * 1024;

const RESUME_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const RESUME_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

/**
 * Builds a Multer disk storage engine scoped to a single subdirectory of
 * /uploads, generating a collision-proof filename of the form
 * "<userId>-<uuid><ext>" so files can never overwrite one another or leak
 * the original client-supplied filename.
 */
function buildStorage(subdir) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      // Vercel's filesystem is read-only except /tmp (ephemeral uploads).
      const root =
        process.env.UPLOAD_ROOT ||
        (process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads'));
      const dir = path.join(root, subdir);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const userId = req.user ? req.user.id : 'anon';
      cb(null, `${userId}-${uuidv4()}${ext}`);
    },
  });
}

/**
 * Builds a fileFilter that enforces both MIME type AND file extension
 * (defense in depth — MIME type alone is client-supplied and spoofable).
 */
function buildFileFilter(allowedMimeTypes, allowedExtensions, label) {
  return (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedMimeTypes.has(file.mimetype) || !allowedExtensions.has(ext)) {
      return cb(
        ApiError.badRequest(
          `Invalid file type for ${label}. Allowed types: ${[...allowedExtensions].join(', ')}.`
        )
      );
    }
    cb(null, true);
  };
}

const MAGIC = {
  '.pdf': [[0x25,0x50,0x44,0x46]],
  '.doc': [[0xd0,0xcf,0x11,0xe0]],
  '.docx': [[0x50,0x4b,0x03,0x04]],
  '.jpg': [[0xff,0xd8,0xff]], '.jpeg': [[0xff,0xd8,0xff]],
  '.png': [[0x89,0x50,0x4e,0x47]],
  '.webp': [[0x52,0x49,0x46,0x46]],
};
function verifyMagic(req,res,next){
  if(!req.file) return next();
  try{
    const ext=path.extname(req.file.originalname).toLowerCase();
    const head=fs.readFileSync(req.file.path).subarray(0,12);
    const ok=(MAGIC[ext]||[]).some(sig=>sig.every((b,i)=>head[i]===b));
    const webpOk = ext!=='.webp' || head.subarray(8,12).toString()==='WEBP';
    if(!ok||!webpOk){ fs.unlinkSync(req.file.path); return next(ApiError.badRequest('File content does not match its type.')); }
  }catch(e){ if(e instanceof ApiError) return next(e); return next(ApiError.badRequest('Could not verify uploaded file.')); }
  next();
}
function withMagic(upload){ return { single:(field)=>[upload.single(field), verifyMagic] }; }
const resumeUploadRaw = multer({
  storage: buildStorage('resumes'),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1, fields: 5, parts: 6 },
  fileFilter: buildFileFilter(RESUME_MIME_TYPES, RESUME_EXTENSIONS, 'resume (PDF or DOCX)'),
});

const imageUploadRaw = multer({
  storage: buildStorage('profiles'),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 5, parts: 6 },
  fileFilter: buildFileFilter(IMAGE_MIME_TYPES, IMAGE_EXTENSIONS, 'image (JPG, PNG, or WEBP)'),
});

const resumeUpload = withMagic(resumeUploadRaw);
const imageUpload = withMagic(imageUploadRaw);
function verifyMagicBuffer(req, res, next) {
  if (!req.file) return next();
  const ext = path.extname(req.file.originalname).toLowerCase();
  const head = req.file.buffer.subarray(0, 12);
  const ok = (MAGIC[ext] || []).some((sig) => sig.every((b, i) => head[i] === b));
  const webpOk = ext !== '.webp' || head.subarray(8, 12).toString() === 'WEBP';
  if (!ok || !webpOk) return next(ApiError.badRequest('File content does not match its type.'));
  next();
}
const feedbackUploadRaw = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 10, parts: 12 },
  fileFilter: buildFileFilter(IMAGE_MIME_TYPES, IMAGE_EXTENSIONS, 'image (JPG, PNG, or WEBP)'),
});
const feedbackUpload = { single: (field) => [feedbackUploadRaw.single(field), verifyMagicBuffer] };
const profilePhotoUploadRaw = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 5, parts: 6 },
  fileFilter: buildFileFilter(IMAGE_MIME_TYPES, IMAGE_EXTENSIONS, 'profile photo (JPG, PNG, or WEBP)'),
});
const profilePhotoUpload = { single: (field) => [profilePhotoUploadRaw.single(field), verifyMagicBuffer] };
module.exports = { resumeUpload, imageUpload, feedbackUpload, profilePhotoUpload };
