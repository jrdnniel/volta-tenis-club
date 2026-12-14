// Ekstensi file ditentukan dari MIME yang di-whitelist, BUKAN dari nama file asli kiriman klien.
// Ini mencegah file seperti "x.html" (dengan MIME palsu image/png) tersimpan dan tersaji sebagai HTML.
const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/pdf': '.pdf',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/ogg': '.ogv',
  'video/quicktime': '.mov',
};

export const extensionForMime = (mimetype = '') => MIME_TO_EXT[String(mimetype).toLowerCase()] || null;

export const createMimeFileFilter = (allowedMimes, message) => (_req, file, cb) => {
  const mime = String(file.mimetype || '').toLowerCase();
  if (allowedMimes.includes(mime) && extensionForMime(mime)) {
    return cb(null, true);
  }
  const err = new Error(message);
  err.status = 400;
  return cb(err);
};
