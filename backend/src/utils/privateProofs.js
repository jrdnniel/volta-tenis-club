import crypto from 'crypto';

const PROOF_URL_PREFIX = '/uploads/proofs/';
const PROOF_URL_TTL_SECONDS = 15 * 60;

const getSecret = () => String(process.env.PROOF_SIGNING_SECRET || process.env.JWT_SECRET || '');

const signProofName = (filename, expires) =>
  crypto.createHmac('sha256', getSecret()).update(`${filename}:${expires}`).digest('hex');

export const createProofAccessUrl = (value) => {
  if (!value) return '';

  let url;
  try {
    url = new URL(String(value), 'http://localhost');
  } catch {
    return String(value);
  }
  if (!url.pathname.startsWith(PROOF_URL_PREFIX)) return String(value);

  const filename = url.pathname.slice(PROOF_URL_PREFIX.length);
  if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(filename)) return '';

  const expires = Math.floor(Date.now() / 1000) + PROOF_URL_TTL_SECONDS;
  const signature = signProofName(filename, expires);
  return `${PROOF_URL_PREFIX}${encodeURIComponent(filename)}?expires=${expires}&sig=${signature}`;
};

export const verifyProofReference = (value) => {
  let url;
  try {
    url = new URL(String(value || ''), 'http://localhost');
  } catch {
    return null;
  }
  if (!url.pathname.startsWith(PROOF_URL_PREFIX)) return null;

  const filename = url.pathname.slice(PROOF_URL_PREFIX.length);
  const valid = verifyProofAccess({
    filename,
    expires: url.searchParams.get('expires'),
    signature: url.searchParams.get('sig'),
  });
  return valid ? `${PROOF_URL_PREFIX}${filename}` : null;
};

export const verifyProofAccess = ({ filename, expires, signature }) => {
  if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(filename || '')) return false;
  const expiry = Number(expires);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isInteger(expiry) || expiry < now || expiry > now + PROOF_URL_TTL_SECONDS) return false;

  const expected = Buffer.from(signProofName(filename, expiry), 'hex');
  const supplied = Buffer.from(String(signature || ''), 'hex');
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
};
