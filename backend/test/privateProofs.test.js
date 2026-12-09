import assert from 'node:assert/strict';
import test from 'node:test';
import { createProofAccessUrl, verifyProofReference } from '../src/utils/privateProofs.js';

process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters';

test('signed proof URL can be verified and normalized for storage', () => {
  const signedUrl = createProofAccessUrl('/uploads/proofs/proof-member-123.png');

  assert.match(signedUrl, /^\/uploads\/proofs\/proof-member-123\.png\?expires=\d+&sig=[a-f0-9]{64}$/);
  assert.equal(verifyProofReference(signedUrl), '/uploads/proofs/proof-member-123.png');
});

test('proof references reject modified signatures and non-proof URLs', () => {
  const signedUrl = createProofAccessUrl('/uploads/proofs/proof-member-123.png');
  const tamperedUrl = signedUrl.replace(/sig=[a-f0-9]+$/, `sig=${'0'.repeat(64)}`);

  assert.equal(verifyProofReference(tamperedUrl), null);
  assert.equal(verifyProofReference('https://example.com/proof.png'), null);
});
