import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMinutesGap,
  isTimeOverlap,
  resolveLocationId,
} from '../src/services/bookingDomain.js';

test('isTimeOverlap and getMinutesGap calculate overlaps and travel gaps', () => {
  assert.equal(isTimeOverlap('08:00', '09:00', '08:30', '09:30'), true);
  assert.equal(isTimeOverlap('08:00', '09:00', '09:00', '10:00'), false);
  assert.equal(getMinutesGap('08:00', '09:00', '09:00', '10:00'), 0);
  assert.equal(getMinutesGap('08:00', '09:00', '10:00', '11:00'), 60);
  assert.equal(getMinutesGap('10:00', '11:00', '08:00', '09:00'), 60);
});

test('resolveLocationId infers basecamp location from courtId prefix', () => {
  assert.equal(resolveLocationId({ courtType: 'out_basecamp', courtId: 'kosek_1' }), 'out_basecamp');
  assert.equal(resolveLocationId({ courtType: 'basecamp', courtId: 'kosek_2' }), 'kosek');
  assert.equal(resolveLocationId({ courtType: 'basecamp', courtId: 'karya_1' }), 'karya');
  assert.equal(resolveLocationId({ courtType: 'basecamp', courtId: 'emerald_1' }), 'emerald');
});
