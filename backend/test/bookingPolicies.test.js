import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canFitCourtCapacity,
  canUseCourtAtVenue,
  getCourtCapacityUnits,
  isFullCourtPackage,
  getCoachAssignmentSlots,
  isCanonicalHeadCoachName,
  isCoachAllowedForPackage,
  isCoachAssignedToSchedule,
  isCoachConfiguredForSchedule,
  isHeadCoachPackage,
  isJuniorGroupBooking,
} from '../src/utils/bookingPolicies.js';

test('marks only 2 Players 1 Coach, 2 Players 2 Coaches, and 3 Players 2 Coaches as full-court packages', () => {
  assert.equal(isFullCourtPackage({ package_id: 'rc_basecamp_2p_1c_single' }), true);
  assert.equal(isFullCourtPackage({ package_name: '2 Players 2 Coaches - 1 Sesi' }), true);
  assert.equal(isFullCourtPackage({ name: '3 Players 2 Coaches' }), true);
  assert.equal(isFullCourtPackage({ package_name: '1 Player 1 Coach' }), false);
  assert.equal(isFullCourtPackage(null), false);
  assert.equal(getCourtCapacityUnits({ package_id: 'rc_basecamp_2p_1c_single' }), 1);
  assert.equal(getCourtCapacityUnits({ package_name: '1 Player 1 Coach' }), 0.5);
});

test('enforces full-court capacity while retaining sharing for regular packages', () => {
  const regularBooking = { package_name: '1 Player 1 Coach' };
  const fullCourtBooking = { package_name: '2 Players 1 Coach' };

  assert.equal(canFitCourtCapacity([regularBooking], regularBooking), true);
  assert.equal(canFitCourtCapacity([regularBooking], fullCourtBooking), false);
  assert.equal(canFitCourtCapacity([fullCourtBooking], regularBooking), false);
  assert.equal(canFitCourtCapacity([regularBooking, regularBooking], regularBooking), false);
});

test('makes full-court packages exclusive at member-selected venues without restricting regular sharing', () => {
  const regularBooking = { package_name: '1 Player 1 Coach' };
  const fullCourtBooking = { package_name: '2 Players 1 Coach' };

  assert.equal(canUseCourtAtVenue([], fullCourtBooking), true);
  assert.equal(canUseCourtAtVenue([regularBooking, regularBooking], regularBooking), true);
  assert.equal(canUseCourtAtVenue([regularBooking], fullCourtBooking), false);
  assert.equal(canUseCourtAtVenue([fullCourtBooking], regularBooking), false);
});

test('requires a published group-class session only for Junior Group non-private packages', () => {
  assert.equal(isJuniorGroupBooking({ package_id: 'rc_junior_group' }), true);
  assert.equal(isJuniorGroupBooking({ package_type: 'junior_group' }), true);
  assert.equal(
    isJuniorGroupBooking({ package_name: 'Junior Class with Coach Volta (Non-Private)' }),
    true
  );
  assert.equal(
    isJuniorGroupBooking({ package_id: 'rc_junior_private', package_name: 'Junior Private 1-on-1' }),
    false
  );
});

test('identifies Head Coach packages by catalog ID, type, or category', () => {
  assert.equal(isHeadCoachPackage({ package_id: 'rc_headcoach_1p_1c_single' }), true);
  assert.equal(isHeadCoachPackage({ package_type: 'head_coach_private' }), true);
  assert.equal(isHeadCoachPackage({ packageCategory: 'head_coach' }), true);
  assert.equal(isHeadCoachPackage({ package_id: 'rc_basecamp_1p_1c_single' }), false);
});

test('only recognizes Coach Abdi profile name variants', () => {
  assert.equal(isCanonicalHeadCoachName('Coach Abdi'), true);
  assert.equal(isCanonicalHeadCoachName('Coach Abdi (Head Coach)'), true);
  assert.equal(isCanonicalHeadCoachName('Head Coach Abdi'), true);
  assert.equal(isCanonicalHeadCoachName('Coach Abdul'), false);
});

test('reserves Coach Abdi for Head Coach packages in member bookings', () => {
  assert.equal(
    isCoachAllowedForPackage({ package_type: 'head_coach_private' }, 'Coach Abdi'),
    true
  );
  assert.equal(
    isCoachAllowedForPackage({ package_type: 'basecamp' }, 'Coach Abdi (Head Coach)'),
    false
  );
  assert.equal(isCoachAllowedForPackage({ package_type: 'basecamp' }, 'Coach Budi'), true);
});

test('matches an explicitly assigned Coach Abdi by canonical name when the saved coach ID is stale', () => {
  const schedule = {
    isOpen: true,
    assignedCoachIds: ['old-abdi-uid'],
    coachAssignments: [
      {
        coachId: 'old-abdi-uid',
        coachName: 'Coach Abdi (Head Coach)',
        slots: ['17:00', '18:00'],
      },
    ],
  };
  const currentCoach = { uid: 'current-abdi-uid', displayName: 'Head Coach Abdi' };

  assert.equal(isCoachAssignedToSchedule(schedule, currentCoach), true);
  assert.deepEqual(getCoachAssignmentSlots(schedule, currentCoach), ['17:00', '18:00']);
  assert.equal(
    isCoachAssignedToSchedule(schedule, { uid: 'other-uid', displayName: 'Coach Budi' }),
    false
  );
});

test('allows Coach Abdi for Out Basecamp only when an open Admin schedule contains his assignment', () => {
  const config = {
    kosek: {
      daySchedules: {
        1: {
          isOpen: true,
          coachAssignments: [
            { coachId: 'old-abdi-uid', coachName: 'Coach Abdi', slots: ['17:00'] },
          ],
        },
        2: {
          isOpen: false,
          coachAssignments: [
            { coachId: 'old-abdi-uid', coachName: 'Coach Abdi', slots: ['17:00'] },
          ],
        },
      },
    },
  };

  assert.equal(
    isCoachConfiguredForSchedule(config, { uid: 'current-abdi-uid', displayName: 'Coach Abdi' }),
    true
  );
  assert.equal(
    isCoachConfiguredForSchedule(config, { uid: 'other-uid', displayName: 'Coach Budi' }),
    false
  );
  assert.equal(
    isCoachConfiguredForSchedule(
      { kosek: { daySchedules: { 1: { isOpen: false, coachAssignments: config.kosek.daySchedules[1].coachAssignments } } } },
      { uid: 'current-abdi-uid', displayName: 'Coach Abdi' }
    ),
    false
  );
});
