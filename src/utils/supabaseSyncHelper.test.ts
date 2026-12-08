import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSupabaseSnapshotId,
  buildSupabaseConfigPayload,
  buildSupabaseStaffRows,
  buildSupabaseHeaders,
  buildDeterministicUuid,
  buildLegacyPlanningConfigPayload,
  isMissingTableError,
  isJwtKey,
  isSecretSupabaseKey,
  DEFAULT_SUPABASE_URL,
  DEFAULT_SUPABASE_PUBLISHABLE_KEY,
  mapSupabaseLeaveRows,
} from './supabaseSyncHelper';
import { objectBoxStore } from '../db/objectboxEngine';

test('default Supabase URL and publishable key are configured for yeswhmhlyjzjqcpawxbm', () => {
  assert.equal(DEFAULT_SUPABASE_URL, 'https://yeswhmhlyjzjqcpawxbm.supabase.co');
  assert.equal(DEFAULT_SUPABASE_PUBLISHABLE_KEY, 'sb_publishable_KkYy32_VZUGq5vp8Qarllw_amgLEnli');
});

test('buildSupabaseHeaders omits Authorization Bearer for sb_publishable_ keys and includes it for legacy JWT keys', () => {
  const pubHeaders = buildSupabaseHeaders('sb_publishable_KkYy32_VZUGq5vp8Qarllw_amgLEnli', {
    'Content-Type': 'application/json',
  });
  assert.equal(pubHeaders.apikey, 'sb_publishable_KkYy32_VZUGq5vp8Qarllw_amgLEnli');
  assert.equal(pubHeaders.Authorization, undefined);
  assert.equal(pubHeaders['Content-Type'], 'application/json');

  const fakeJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.signature';
  assert.equal(isJwtKey(fakeJwt), true);
  const jwtHeaders = buildSupabaseHeaders(fakeJwt);
  assert.equal(jwtHeaders.apikey, fakeJwt);
  assert.equal(jwtHeaders.Authorization, `Bearer ${fakeJwt}`);

  assert.equal(isSecretSupabaseKey('sb_secret_abc123'), true);
  assert.equal(isSecretSupabaseKey('sb_publishable_KkYy32_VZUGq5vp8Qarllw_amgLEnli'), false);
});

test('buildSupabaseSnapshotId produces deterministic URL-safe primary keys per month', () => {
  assert.equal(buildSupabaseSnapshotId('Octobre 2026', false), 'snapshot_octobre_2026');
  assert.equal(buildSupabaseSnapshotId('Décembre 2026', false), 'snapshot_decembre_2026');
  assert.equal(buildSupabaseSnapshotId('Novembre 2026', true), 'snapshot_novembre_2026_modif');
  assert.equal(buildSupabaseSnapshotId('Novembre 2026 (Modificatif)', true), 'snapshot_novembre_2026_modificatif');
});

test('buildSupabaseConfigPayload includes all schema columns matching supabase/schema.sql', () => {
  const snapshot = objectBoxStore.getSnapshot();
  const payload = buildSupabaseConfigPayload(snapshot);

  assert.equal(payload.id, 1);
  assert.equal(typeof payload.guard_month_name, 'string');
  assert.ok(Array.isArray(payload.guard_rotation_order));
  assert.ok(Array.isArray(payload.days_columns));
  assert.ok(Array.isArray(payload.leave_types));
  assert.ok(typeof payload.column_widths === 'object');
  assert.ok(Array.isArray(payload.document_notes));
});

test('buildSupabaseStaffRows maps all staff entities cleanly with leaves array', () => {
  const snapshot = objectBoxStore.getSnapshot();
  const rows = buildSupabaseStaffRows(snapshot.staffBox);

  assert.equal(rows.length, snapshot.staffBox.length);
  assert.ok(rows.length > 0);
  for (const row of rows) {
    assert.equal(typeof row.id, 'number');
    assert.equal(typeof row.full_name, 'string');
    assert.ok(['medical', 'paramedical_day', 'paramedical_guard', 'hygiene'].includes(row.category));
    assert.ok(Array.isArray(row.leaves));
  }
});

test('isMissingTableError and buildLegacyPlanningConfigPayload handle existing Supabase schema cleanly', () => {
  assert.equal(isMissingTableError(404, '{"code":"PGRST205"}'), true);
  assert.equal(isMissingTableError(200, '[]'), false);

  const uuidA = buildDeterministicUuid('snapshot_octobre_2026');
  const uuidB = buildDeterministicUuid('snapshot_octobre_2026');
  const uuidC = buildDeterministicUuid('snapshot_novembre_2026');
  assert.equal(uuidA, uuidB);
  assert.notEqual(uuidA, uuidC);
  assert.match(uuidA, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  const snapshot = objectBoxStore.getSnapshot();
  const legacyPayload = buildLegacyPlanningConfigPayload(snapshot, 1);
  assert.equal(legacyPayload.branch_id, 1);
  assert.ok(legacyPayload.configuration_key.startsWith('web_snapshot:'));
  assert.equal(legacyPayload.payload.kind, 'objectbox_web_snapshot');
  assert.equal(legacyPayload.payload.snapshot_data, snapshot);
});

test('mapSupabaseLeaveRows normalizes snake_case staff_leaves rows into StaffLeaveRecord', () => {
  const mapped = mapSupabaseLeaveRows([
    {
      id: 'leave_15_1',
      staff_id: 15,
      staff_name: 'Bakhouche Kheira',
      leave_code: 'MAT',
      leave_label: 'Congé de Maternité',
      start_date: '2026-11-25T00:00:00Z',
      end_date: '2027-04-26',
      duration_days: 153,
      is_merged_span: true,
      dates_text: '25/11/2026 au 26/04/2027',
    },
    { invalid: true },
  ]);

  assert.equal(mapped.length, 1);
  assert.equal(mapped[0].id, 'leave_15_1');
  assert.equal(mapped[0].staffId, 15);
  assert.equal(mapped[0].staffName, 'Bakhouche Kheira');
  assert.equal(mapped[0].leaveCode, 'MAT');
  assert.equal(mapped[0].startDate, '2026-11-25');
  assert.equal(mapped[0].endDate, '2027-04-26');
  assert.equal(mapped[0].isMergedSpan, true);
  assert.equal(mapped[0].datesText, '25/11/2026 au 26/04/2027');
});

