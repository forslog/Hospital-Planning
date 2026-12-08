import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPersistedLeavesToSnapshot,
  createOctober2026Snapshot,
  formatObsLeaveMention,
  isLeaveShiftValue,
  objectBoxStore,
  parseFrenchDateRangeFromText,
  StaffLeaveRecord,
} from './objectboxEngine';

test('isLeaveShiftValue distinguishes working shifts from leave codes', () => {
  assert.equal(isLeaveShiftValue('Jour'), false);
  assert.equal(isLeaveShiftValue('Nuit'), false);
  assert.equal(isLeaveShiftValue('RE'), false);
  assert.equal(isLeaveShiftValue('G'), false);
  assert.equal(isLeaveShiftValue('N'), false);
  assert.equal(isLeaveShiftValue('F'), false);
  assert.equal(isLeaveShiftValue(''), false);

  assert.equal(isLeaveShiftValue('C'), true);
  assert.equal(isLeaveShiftValue('CA'), true);
  assert.equal(isLeaveShiftValue('CM'), true);
  assert.equal(isLeaveShiftValue('MAT'), true);
  assert.equal(isLeaveShiftValue('Congé de Maternité'), true);
  assert.equal(isLeaveShiftValue('REC'), true);
});

test('parseFrenchDateRangeFromText and formatObsLeaveMention format dates and OBS text cleanly', () => {
  assert.deepEqual(
    parseFrenchDateRangeFromText('CONGÉ de MATERNITÉ. 25/11/2025 au 26/04/2026'),
    { startDate: '2025-11-25', endDate: '2026-04-26' }
  );
  assert.equal(parseFrenchDateRangeFromText('08h-16h'), null);

  assert.equal(
    formatObsLeaveMention('MAT', 'Congé de Maternité', '25/11/2025 au 26/04/2026'),
    'CONGÉ de MATERNITÉ. 25/11/2025 au 26/04/2026'
  );
  assert.equal(
    formatObsLeaveMention('CA', 'Congé Annuel', '05/12/2026 au 15/12/2026'),
    'Congé Annuel. 05/12/2026 au 15/12/2026'
  );
});

test('applyPersistedLeavesToSnapshot applies cross-month leaves to dailyActivity, maternityLeave and obsPortrait', () => {
  const baseSnap = createOctober2026Snapshot();
  baseSnap.config.guardMonthName = 'Décembre 2026';

  const guardAgent = baseSnap.staffBox.find((s) => s.category === 'paramedical_guard');
  assert.ok(guardAgent);

  const dayAgent = baseSnap.staffBox.find((s) => s.category === 'paramedical_day');
  assert.ok(dayAgent);

  const leaves: StaffLeaveRecord[] = [
    {
      id: 'leave_test_ca_1',
      staffId: guardAgent.id,
      staffName: guardAgent.fullName,
      category: guardAgent.category,
      leaveCode: 'CA',
      leaveLabel: 'Congé Annuel',
      startDate: '2026-12-04',
      endDate: '2026-12-10',
      durationDays: 7,
      isMergedSpan: false,
      datesText: '04/12/2026 au 10/12/2026',
    },
    {
      id: 'leave_test_mat_2',
      staffId: 999999, // Verify fallback matching by normalized staffName
      staffName: dayAgent.fullName.toUpperCase(),
      category: dayAgent.category,
      leaveCode: 'MAT',
      leaveLabel: 'Congé de Maternité',
      startDate: '2026-11-25',
      endDate: '2027-02-15',
      durationDays: 83,
      isMergedSpan: true,
      datesText: '25/11/2026 au 15/02/2027',
    },
  ];

  const updated = applyPersistedLeavesToSnapshot(baseSnap, leaves);
  const updatedGuard = updated.staffBox.find((s) => s.id === guardAgent.id)!;
  const updatedDay = updated.staffBox.find((s) => s.id === dayAgent.id)!;

  for (let d = 4; d <= 10; d++) {
    assert.equal(updatedGuard.dailyActivity[d], 'CA');
  }
  assert.match(updatedGuard.obsPortrait, /Congé Annuel\. 04\/12\/2026 au 10\/12\/2026/);

  assert.ok(updatedDay.maternityLeave);
  assert.equal(updatedDay.maternityLeave!.startDay, 1);
  assert.equal(updatedDay.maternityLeave!.endDay, 31);
  assert.equal(updatedDay.dailyActivity[15], 'Congé de Maternité');
  assert.equal(updatedDay.obsPortrait, 'CONGÉ de MATERNITÉ. 25/11/2026 au 15/02/2027');
});

test('applyContinuousGuardRotation preserves maternity and annual/sick leaves including against custom overrides', () => {
  objectBoxStore.createNewMonth(2026, 11, false); // Décembre 2026
  const snapBefore = objectBoxStore.getSnapshot();
  const guardMembers = snapBefore.staffBox.filter(
    (s) => s.category === 'paramedical_guard' && !!s.teamGroup
  );
  assert.ok(guardMembers.length >= 2);

  const memberA = guardMembers[0];
  const memberB = guardMembers[1];

  objectBoxStore.saveStaffLeaveRecord({
    staffId: memberA.id,
    staffName: memberA.fullName,
    category: memberA.category,
    leaveCode: 'CA',
    leaveLabel: 'Congé Annuel',
    startDate: '2026-12-03',
    endDate: '2026-12-07',
    durationDays: 5,
    isMergedSpan: false,
    datesText: '03/12/2026 au 07/12/2026',
  });

  objectBoxStore.setMaternityLeave(
    memberB.id,
    10,
    22,
    '10/12/2026 au 22/12/2026',
    'Congé de Maternité'
  );

  // Reorganize team rotation AND apply manual overrides colliding with leave days
  objectBoxStore.applyContinuousGuardRotation(
    ['E', 'C', 'A', 'D', 'B'],
    61,
    31,
    false,
    null,
    {
      [memberA.teamGroup]: { 5: 'Jour' },
      [memberB.teamGroup]: { 2: 'Nuit' },
    },
    true,
    'Décembre 2026'
  );

  const snapAfter = objectBoxStore.getSnapshot();
  const afterA = snapAfter.staffBox.find((s) => s.id === memberA.id)!;
  const afterB = snapAfter.staffBox.find((s) => s.id === memberB.id)!;

  for (let d = 3; d <= 7; d++) {
    assert.equal(afterA.dailyActivity[d], 'CA', `Day ${d} annual leave must stay intact after rotation`);
  }
  assert.match(afterA.obsPortrait, /03\/12\/2026 au 07\/12\/2026/);

  assert.ok(afterB.maternityLeave);
  assert.equal(afterB.maternityLeave!.startDay, 10);
  assert.equal(afterB.maternityLeave!.endDay, 22);
  for (let d = 10; d <= 22; d++) {
    assert.equal(afterB.dailyActivity[d], 'Congé de Maternité');
  }
  assert.equal(afterB.obsPortrait, 'CONGÉ de MATERNITÉ. 10/12/2026 au 22/12/2026');
});
