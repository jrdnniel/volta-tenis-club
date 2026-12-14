const buckets = new Map();

// Bersihkan bucket kedaluwarsa secara berkala agar Map tidak tumbuh tanpa batas.
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now >= bucket.resetAt) buckets.delete(key);
  }
}, 60 * 1000);
cleanupTimer.unref?.();

/**
 * Pembatas laju sederhana di memori (per proses).
 * - Kunci default: IP + path. Gunakan `scope` untuk berbagi kuota antar-path.
 * - Di belakang reverse proxy, atur TRUST_PROXY di server.js agar `req.ip` adalah IP klien asli.
 * - Untuk multi-instance gunakan store eksternal (mis. Redis).
 */
export const createRateLimit = ({ windowMs, max, message, scope = null }) => {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip}:${scope || `${req.baseUrl}${req.path}`}`;
    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    if (bucket.count >= max) {
      res.set('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ error: message });
    }

    bucket.count += 1;
    return next();
  };
};
