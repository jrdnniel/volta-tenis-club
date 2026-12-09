import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isMemberCancellationAllowed,
  parseWibDateTime,
} from '../../shared/bookingTime.js';

test('parses a session start as WIB, including database time values with seconds', () => {
  assert.equal(
    parseWibDateTime('2026-12-10', '12:00:00')?.toISOString(),
    '2026-12-10T05:00:00.000Z'
  );
  assert.equal(
    parseWibDateTime(new Date('2026-12-09T17:00:00.000Z'), '12:00:00')?.toISOString(),
    '2026-12-10T05:00:00.000Z'
  );
});

test('allows member cancellation at least 24 hours before the session and blocks it inside the window', () => {
  const sessionStart = Date.parse('2026-12-10T05:00:00.000Z');

  assert.equal(isMemberCancellationAllowed('2026-12-10', '12:00', sessionStart - 24 * 60 * 60 * 1000), true);
  assert.equal(isMemberCancellationAllowed('2026-12-10', '12:00', sessionStart - 24 * 60 * 60 * 1000 + 1), false);
  assert.equal(isMemberCancellationAllowed('2026-12-10', '12:00', sessionStart - 25 * 60 * 60 * 1000), true);
});

test('rejects member cancellation when booking date or time is invalid', () => {
  assert.equal(isMemberCancellationAllowed('2026-02-30', '12:00', 0), false);
  assert.equal(isMemberCancellationAllowed('2026-12-10', '25:00', 0), false);
});
