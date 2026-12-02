const path = require('path');

const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads');
const IMAGE_DIR = path.join(UPLOAD_ROOT, 'articulos');
const IMAGE_URL_PREFIX = '/uploads/articulos/';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// Se identifica el formato real por los primeros bytes (no se confía en el nombre ni en el Content-Type).
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { ext: 'jpg' };
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png' };
  const head = buffer.subarray(0, 6).toString('latin1');
  if (head === 'GIF87a' || head === 'GIF89a') return { ext: 'gif' };
  if (buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP') return { ext: 'webp' };
  return null;
}

module.exports = { UPLOAD_ROOT, IMAGE_DIR, IMAGE_URL_PREFIX, MAX_IMAGE_BYTES, IMAGE_MIME_TYPES, detectImageType };
