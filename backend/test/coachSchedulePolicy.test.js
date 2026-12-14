import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getHourlySlotEnd,
  isValidHourlyRange,
  splitRangeAroundSlot,
} from '../src/utils/coachSchedulePolicy.js';

test('creates full-hour slots only and rejects half-hour intervals', () => {
  assert.equal(getHourlySlotEnd('07:00'), '08:00');
  assert.equal(getHourlySlotEnd('21:00'), '22:00');
  assert.equal(getHourlySlotEnd('07:30'), null);
  assert.equal(getHourlySlotEnd('23:00'), null);
  assert.equal(isValidHourlyRange('07:00', '09:00'), true);
  assert.equal(isValidHourlyRange('07:30', '08:30'), false);
  assert.equal(isValidHourlyRange('07:00', '08:30'), false);
  assert.equal(isValidHourlyRange('09:00', '07:00'), false);
});

test('removes one hourly slot while preserving availability before and after it', () => {
  assert.deepEqual(
    splitRangeAroundSlot('07:00:00', '11:00:00', '08:00', '09:00'),
    [
      { startTime: '07:00', endTime: '08:00' },
      { startTime: '09:00', endTime: '11:00' },
    ]
  );
  assert.deepEqual(
    splitRangeAroundSlot('08:00', '09:00', '08:00', '09:00'),
    []
  );
});
