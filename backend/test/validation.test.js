import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampText,
  getPasswordError,
  isValidEmail,
  maskTarget,
  sanitizeMediaUrl,
  sanitizePhotoUrl,
} from '../src/utils/validation.js';

test('getPasswordError enforces minimum 8 chars and bcrypt 72-byte max', () => {
  assert.ok(getPasswordError('1234567'));
  assert.equal(getPasswordError('12345678'), null);
  assert.ok(getPasswordError('a'.repeat(73)));
});

test('isValidEmail validates basic email format and length', () => {
  assert.equal(isValidEmail('user@example.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail(''), false);
});

test('sanitizePhotoUrl only allows uploaded avatar paths, https, or empty string', () => {
  assert.equal(sanitizePhotoUrl(''), '');
  assert.equal(sanitizePhotoUrl('/uploads/avatars/u1-123.jpg'), '/uploads/avatars/u1-123.jpg');
  assert.equal(sanitizePhotoUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(sanitizePhotoUrl('data:image/jpeg;base64,abc'), null);
  assert.equal(sanitizePhotoUrl('javascript:alert(1)'), null);
  assert.equal(sanitizePhotoUrl('/uploads/avatars/../secret.txt'), null);
});

test('sanitizeMediaUrl allows uploads, images, http(s) and rejects javascript/data', () => {
  assert.equal(sanitizeMediaUrl('/uploads/landing/a.mp4'), '/uploads/landing/a.mp4');
  assert.equal(sanitizeMediaUrl('/images/gallery-1.jpg'), '/images/gallery-1.jpg');
  assert.equal(sanitizeMediaUrl('https://youtu.be/abc12345'), 'https://youtu.be/abc12345');
  assert.equal(sanitizeMediaUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeMediaUrl('/uploads/../.env'), null);
});

test('maskTarget masks email and phone numbers', () => {
  assert.equal(maskTarget('budi.santoso@example.com'), 'bu*****@example.com');
  assert.equal(maskTarget('6281234567890'), '6281******890');
});

test('clampText trims and truncates', () => {
  assert.equal(clampText('  hello world  ', 5), 'hello');
});
