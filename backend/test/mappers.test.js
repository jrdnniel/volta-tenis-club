import assert from 'node:assert/strict';
import test from 'node:test';
import { mapBooking } from '../src/utils/mappers.js';

test('maps the published Junior Group session ID onto a booking', () => {
  assert.equal(
    mapBooking({ id: 'booking-1', junior_group_session_id: 'session-1' }).juniorGroupSessionId,
    'session-1'
  );
});
