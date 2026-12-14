import test from 'node:test';
import assert from 'node:assert/strict';
import { createMimeFileFilter, extensionForMime } from '../src/utils/uploadSecurity.js';

test('extensionForMime derives extension from whitelisted MIME only', () => {
  assert.equal(extensionForMime('image/png'), '.png');
  assert.equal(extensionForMime('IMAGE/JPEG'), '.jpg');
  assert.equal(extensionForMime('text/html'), null);
  assert.equal(extensionForMime('image/svg+xml'), null);
});

test('createMimeFileFilter rejects disallowed MIME with status 400', () => {
  const filter = createMimeFileFilter(['image/png'], 'Hanya PNG.');
  let accepted;
  filter({}, { mimetype: 'image/png' }, (err, ok) => { accepted = { err, ok }; });
  assert.equal(accepted.ok, true);

  let rejected;
  filter({}, { mimetype: 'text/html' }, (err) => { rejected = err; });
  assert.equal(rejected.status, 400);
  assert.equal(rejected.message, 'Hanya PNG.');
});
