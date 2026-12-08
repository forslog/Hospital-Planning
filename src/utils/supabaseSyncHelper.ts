/**
 * Helper de synchronisation automatique avec Supabase (PostgreSQL)
 * Établissement Hospitalier d'Aïn El Türck - Dr. Medjber Tami
 * Permet la sauvegarde transparente de tout mois ouvert en local et sur le Cloud Supabase.
 */

import {
  ObjectBoxDatabaseSnapshot,
  StaffEntity,
  StaffLeaveRecord,
  getCurrentCalendarMonthLabel,
} from '../db/objectboxEngine';

export function mapSupabaseLeaveRows(rows: any[]): StaffLeaveRecord[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((l) => l && (l.staff_id || l.staffId) && (l.start_date || l.startDate) && (l.end_date || l.endDate))
    .map((l) => ({
      id: String(l.id || `leave_${l.staff_id || l.staffId}_${l.start_date || l.startDate}`),
      staffId: Number(l.staff_id ?? l.staffId),
      staffName: l.staff_name ?? l.staffName ?? '',
      category: l.category ?? undefined,
      leaveCode: String(l.leave_code ?? l.leaveCode ?? 'C'),
      leaveLabel: String(l.leave_label ?? l.leaveLabel ?? 'Congé'),
      startDate: String(l.start_date ?? l.startDate).slice(0, 10),
      endDate: String(l.end_date ?? l.endDate).slice(0, 10),
      durationDays: Number(l.duration_days ?? l.durationDays ?? 1),
      isMergedSpan: Boolean(l.is_merged_span ?? l.isMergedSpan),
      datesText: String(l.dates_text ?? l.datesText ?? ''),
      createdAt: l.created_at ?? l.createdAt ?? undefined,
    }));
}

async function fetchCloudStaffLeaves(
  cleanUrl: string,
  headers: Record<string, string>,
  staffTableName = 'staff_members'
): Promise<any[]> {
  try {
    const res = await fetch(`${cleanUrl}/rest/v1/staff_leaves?select=*`, { headers });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    }
  } catch {
    // ignore if staff_leaves table is not present
  }

  // Fallback: collect embedded leaves inside staff_members if available
  try {
    const staffRes = await fetch(
      `${cleanUrl}/rest/v1/${staffTableName}?select=id,full_name,category,leaves`,
      { headers }
    );
    if (staffRes.ok) {
      const rows = await staffRes.json();
      if (Array.isArray(rows)) {
        const extracted: any[] = [];
        for (const r of rows) {
          if (Array.isArray(r?.leaves)) {
            for (const l of r.leaves) {
              extracted.push({
                ...l,
                staff_id: l.staffId ?? r.id,
                staff_name: l.staffName ?? r.full_name,
              });
            }
          }
        }
        return extracted;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export const STORAGE_KEY_SUPABASE = 'eh_ain_el_turck_supabase_config_v2';
export const DEFAULT_SUPABASE_URL = 'https://yeswhmhlyjzjqcpawxbm.supabase.co';
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_KkYy32_VZUGq5vp8Qarllw_amgLEnli';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  tableNameConfig: string;
  tableNameStaff: string;
  tableNameSnapshots: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
}

export function isSecretSupabaseKey(apiKey: string): boolean {
  const k = (apiKey || '').trim();
  return k.startsWith('sb_secret_');
}

export function isJwtKey(apiKey: string): boolean {
  const k = (apiKey || '').trim();
  return k.startsWith('eyJ') && k.split('.').length === 3;
}

/**
 * Construit les en-têtes PostgREST corrects selon le type de clé Supabase :
 * - Clés Publishable (`sb_publishable_...`) : utilisent UNIQUEMENT `apikey` (ce ne sont pas des JWT,
 *   donc ne jamais les mettre dans `Authorization: Bearer`).
 * - Clés legacy `anon` (`eyJ...`) : utilisent `apikey` + `Authorization: Bearer`.
 */
export function buildSupabaseHeaders(
  apiKey: string,
  extra: Record<string, string> = {}
): Record<string, string> {
  const cleanKey = (apiKey || '').trim();
  const headers: Record<string, string> = {
    apikey: cleanKey,
    ...extra,
  };
  if (isJwtKey(cleanKey)) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  return headers;
}

export function buildSupabaseSnapshotId(monthName: string, isModificatif = false): string {
  const normalized = (monthName || 'mois_hospitalier')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const suffix = isModificatif ? '_modif' : '';
  const base =
    normalized.endsWith('_modif') || normalized.endsWith('_modificatif')
      ? normalized
      : `${normalized}${suffix}`;
  return `snapshot_${base || 'octobre_2026'}`;
}

export function buildSupabaseConfigPayload(snapshot: ObjectBoxDatabaseSnapshot) {
  const cfg = snapshot.config;
  return {
    id: 1,
    republic_header: cfg.republicHeader,
    ministry_header: cfg.ministryHeader,
    hospital_header: cfg.hospitalHeader,
    unit_title: cfg.unitTitle,
    guard_month_name: cfg.guardMonthName || getCurrentCalendarMonthLabel(),
    guard_month_offset_days: cfg.guardMonthOffsetDays || 0,
    is_modificatif: !!cfg.isModificatif,
    city_date_portrait: cfg.cityDatePortrait,
    city_date_landscape: cfg.cityDateLandscape,
    signatures_portrait: cfg.signaturesPortrait,
    signatures_landscape: cfg.signaturesLandscape,
    legend_items: cfg.legendItems || [],
    leave_types: cfg.leaveTypes || [],
    days_columns: cfg.daysColumns || [],
    modificatif_overrides: cfg.modificatifOverrides || {},
    guard_rotation_order: cfg.guardRotationOrder || ['A', 'B', 'C', 'D', 'E'],
    column_widths: cfg.columnWidths || {},
    document_notes: cfg.documentNotes || [],
    table_notes: cfg.tableNotes || {},
    nb_notice: cfg.nbNotice || '',
    updated_at: new Date().toISOString(),
  };
}

export function buildSupabaseStaffRows(staffBox: StaffEntity[]) {
  const nowIso = new Date().toISOString();
  return (staffBox || []).map((s) => ({
    id: s.id,
    full_name: s.fullName,
    category: s.category,
    role_portrait: s.rolePortrait || '',
    grade_landscape: s.gradeLandscape || '',
    obs_portrait: s.obsPortrait || '',
    horaire_block: s.horaireBlock || '08h-16h',
    team_group: s.teamGroup || '',
    portrait_order: s.portraitOrder ?? 0,
    landscape_order: s.landscapeOrder ?? 0,
    weekly_schedule: s.weeklySchedule || {},
    daily_activity: s.dailyActivity || {},
    maternity_leave: s.maternityLeave || null,
    leaves: s.leaves || [],
    updated_at: nowIso,
  }));
}

export function isMissingTableError(status: number, bodyText: string): boolean {
  const lower = (bodyText || '').toLowerCase();
  return (
    status === 404 ||
    bodyText.includes('PGRST205') ||
    lower.includes('could not find the table') ||
    lower.includes('does not exist')
  );
}

/**
 * Génère un UUID v4 déterministe (128 bits) à partir d'une chaîne clé (ex: snapshot_octobre_2026)
 * afin d'assurer des upserts idempotents dans `planning_configurations.id`.
 */
export function buildDeterministicUuid(seed: string): string {
  const input = seed || 'snapshot_octobre_2026';
  const hash32 = (str: string, init: number): number => {
    let h = init >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  };
  const p1 = hash32(`a:${input}`, 0x811c9dc5);
  const p2 = hash32(`b:${input}`, 0x9e3779b9);
  const p3 = hash32(`c:${input}`, 0x85ebca6b);
  const p4 = hash32(`d:${input}`, 0xc2b2ae35);

  const hex =
    p1.toString(16).padStart(8, '0') +
    p2.toString(16).padStart(8, '0') +
    p3.toString(16).padStart(8, '0') +
    p4.toString(16).padStart(8, '0');

  const chars = hex.split('');
  chars[12] = '4'; // UUID v4 version nibble
  const variantNibble = (parseInt(chars[16], 16) & 0x3) | 0x8;
  chars[16] = variantNibble.toString(16);

  const u = chars.join('');
  return `${u.slice(0, 8)}-${u.slice(8, 12)}-${u.slice(12, 16)}-${u.slice(16, 20)}-${u.slice(20, 32)}`;
}

export function buildLegacyPlanningConfigPayload(
  snapshot: ObjectBoxDatabaseSnapshot,
  branchId = 1
) {
  const monthName = snapshot.config.guardMonthName || getCurrentCalendarMonthLabel();
  const snapshotId = buildSupabaseSnapshotId(monthName, !!snapshot.config.isModificatif);
  const updatedAt = new Date().toISOString();

  return {
    id: buildDeterministicUuid(snapshotId),
    branch_id: branchId,
    configuration_key: `web_snapshot:${snapshotId}`,
    version: snapshot.version || 7,
    name: monthName,
    team_order_json: JSON.stringify(snapshot.config.guardRotationOrder || ['A', 'B', 'C', 'D', 'E']),
    cycle_json: JSON.stringify([]),
    policy: 0,
    reference_date: null,
    reference_phase_index: 0,
    active: true,
    payload: {
      kind: 'objectbox_web_snapshot',
      snapshot_id: snapshotId,
      month_name: monthName,
      is_modificatif: !!snapshot.config.isModificatif,
      staff_count: snapshot.staffBox?.length || 0,
      updated_at: updatedAt,
      snapshot_data: snapshot,
    },
  };
}

async function resolveDefaultBranchId(
  cleanUrl: string,
  apiKey: string
): Promise<number> {
  try {
    const res = await fetch(`${cleanUrl}/rest/v1/branches?select=id,branch_nom&order=id.asc`, {
      method: 'GET',
      headers: buildSupabaseHeaders(apiKey),
    });
    if (res.ok) {
      const branches = await res.json();
      if (Array.isArray(branches) && branches.length > 0) {
        const rhumato = branches.find(
          (b: any) =>
            typeof b?.branch_nom === 'string' &&
            b.branch_nom.toLowerCase().includes('rhumat')
        );
        if (rhumato && typeof rhumato.id === 'number') return rhumato.id;
        if (typeof branches[0]?.id === 'number') return branches[0].id;
      }
    }
  } catch {
    // ignore and fallback
  }
  return 1;
}

export function getSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env?.VITE_SUPABASE_URL as string) || DEFAULT_SUPABASE_URL;
  const envAnon =
    (import.meta.env?.VITE_SUPABASE_ANON_KEY as string) ||
    (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY as string) ||
    (import.meta.env?.VITE_SUPABASE_PUBLISH_KEY as string) ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY;

  try {
    const raw = localStorage.getItem(STORAGE_KEY_SUPABASE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!parsed.url && envUrl) parsed.url = envUrl;
      if (!parsed.anonKey && envAnon) parsed.anonKey = envAnon;
      return parsed;
    }
  } catch {
    // ignore
  }
  return {
    url: envUrl,
    anonKey: envAnon,
    tableNameConfig: 'hospital_config',
    tableNameStaff: 'staff_members',
    tableNameSnapshots: 'objectbox_sync_snapshots',
    autoSync: false,
    lastSyncedAt: null,
  };
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(
    cfg.url &&
      cfg.url.trim() &&
      cfg.anonKey &&
      cfg.anonKey.trim() &&
      !isSecretSupabaseKey(cfg.anonKey)
  );
}

export async function testSupabaseConnection(cfgOverride?: SupabaseConfig): Promise<{
  success: boolean;
  message: string;
  statusText?: string;
  details?: string;
  schemaMode?: 'dedicated' | 'existing_hospital_schema';
}> {
  const cfg = cfgOverride || getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) {
    return {
      success: false,
      message: 'Veuillez saisir votre URL de projet Supabase et votre clé API (sb_publishable_... ou anon key).',
    };
  }

  if (isSecretSupabaseKey(cfg.anonKey)) {
    return {
      success: false,
      message: 'Clé secrète (sb_secret_...) interdite dans le navigateur.',
      details: 'Utilisez uniquement la clé publique (sb_publishable_... ou anon public).',
    };
  }

  const cleanUrl = cfg.url.trim().replace(/\/+$/, '');
  const targetTable = cfg.tableNameConfig || 'hospital_config';

  try {
    const response = await fetch(`${cleanUrl}/rest/v1/${targetTable}?select=id&limit=1`, {
      method: 'GET',
      headers: buildSupabaseHeaders(cfg.anonKey),
    });

    if (response.ok) {
      return {
        success: true,
        schemaMode: 'dedicated',
        message: `Connexion réussie à Supabase ! La table « ${targetTable} » répond parfaitement.`,
        statusText: `Code HTTP ${response.status} (${response.statusText || 'OK'})`,
      };
    }

    const errorText = await response.text();
    if (isMissingTableError(response.status, errorText)) {
      // Vérifier si le schéma existant Hospital-Planning (planning_configurations / staffs) est présent
      const legacyRes = await fetch(
        `${cleanUrl}/rest/v1/planning_configurations?select=id&limit=1`,
        {
          method: 'GET',
          headers: buildSupabaseHeaders(cfg.anonKey),
        }
      );

      if (legacyRes.ok) {
        return {
          success: true,
          schemaMode: 'existing_hospital_schema',
          message:
            'Connexion réussie à Supabase ! Schéma existant détecté (« planning_configurations » & « staffs ») — synchronisation prête automatiquement.',
          statusText: `Code HTTP ${legacyRes.status} — Mode compatibilité schéma existant actif`,
        };
      }

      return {
        success: false,
        message: `Clé API et URL valides, mais la table « ${targetTable} » n'existe pas encore dans Supabase.`,
        statusText: `Code HTTP ${response.status} — Exécutez d'abord le script SQL (onglet « Générateur SQL & Tables ») dans Supabase SQL Editor.`,
        details: errorText.slice(0, 300),
      };
    }

    return {
      success: false,
      message: `L'API Supabase a renvoyé une erreur (Code HTTP ${response.status}). Vérifiez l'URL et la clé publique.`,
      details: errorText.slice(0, 300),
    };
  } catch (err: any) {
    return {
      success: false,
      message: "Impossible de joindre le serveur Supabase. Vérifiez l'URL ou l'accès réseau.",
      details: err?.message || String(err),
    };
  }
}

/**
 * Sauvegarde le snapshot complet du mois actif dans Supabase si la configuration existe.
 * Bascule automatiquement sur `planning_configurations` si les tables dédiées ne sont pas encore créées.
 */
export async function syncActiveMonthToSupabase(
  snapshot: ObjectBoxDatabaseSnapshot,
  cfgOverride?: SupabaseConfig,
  onProgress?: (msg: string) => void
): Promise<{
  success: boolean;
  message: string;
  configured: boolean;
  lastSyncedAt?: string;
  schemaMode?: 'dedicated' | 'existing_hospital_schema';
}> {
  const cfg = cfgOverride || getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) {
    return {
      success: true,
      configured: false,
      message: 'Sauvegardé localement (IndexedDB/LocalStorage). Configurez Supabase pour la synchronisation Cloud.',
    };
  }

  if (isSecretSupabaseKey(cfg.anonKey)) {
    return {
      success: false,
      configured: true,
      message: 'Clé secrète détectée dans le navigateur : utilisez la clé publique sb_publishable_... ou anon.',
    };
  }

  const cleanUrl = cfg.url.trim().replace(/\/+$/, '');
  const headers = buildSupabaseHeaders(cfg.anonKey, {
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  });

  const monthName = snapshot.config.guardMonthName || getCurrentCalendarMonthLabel();
  const snapshotId = buildSupabaseSnapshotId(monthName, !!snapshot.config.isModificatif);

  try {
    onProgress?.("Envoi de l'instantané complet du mois...");
    const snapPayload = {
      id: snapshotId,
      month_name: monthName,
      is_modificatif: !!snapshot.config.isModificatif,
      version: snapshot.version || 7,
      staff_count: snapshot.staffBox?.length || 0,
      snapshot_data: snapshot,
      updated_at: new Date().toISOString(),
    };

    const snapRes = await fetch(
      `${cleanUrl}/rest/v1/${cfg.tableNameSnapshots || 'objectbox_sync_snapshots'}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(snapPayload),
      }
    );

    if (!snapRes.ok) {
      const errBody = await snapRes.text();

      // Si les tables dédiées (objectbox_sync_snapshots, etc.) n'existent pas,
      // utiliser automatiquement la table `planning_configurations` du schéma Supabase existant
      if (isMissingTableError(snapRes.status, errBody)) {
        onProgress?.('Schéma Supabase existant détecté — sauvegarde dans planning_configurations...');
        const branchId = await resolveDefaultBranchId(cleanUrl, cfg.anonKey);
        const legacyPayload = buildLegacyPlanningConfigPayload(snapshot, branchId);
        const legacyRes = await fetch(`${cleanUrl}/rest/v1/planning_configurations`, {
          method: 'POST',
          headers,
          body: JSON.stringify(legacyPayload),
        });

        if (legacyRes.ok) {
          const nowStr = new Date().toLocaleString('fr-FR');
          try {
            const updatedCfg = { ...cfg, lastSyncedAt: nowStr };
            localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify(updatedCfg));
          } catch {
            // ignore
          }
          return {
            success: true,
            configured: true,
            lastSyncedAt: nowStr,
            schemaMode: 'existing_hospital_schema',
            message: `✅ « ${monthName} » synchronisé sur Supabase via planning_configurations (${nowStr}) !`,
          };
        }

        const legacyErr = await legacyRes.text();
        throw new Error(
          `Snapshots HTTP ${snapRes.status} (${errBody.slice(0, 100)}) | Fallback planning_configurations HTTP ${legacyRes.status}: ${legacyErr.slice(0, 140)}`
        );
      }

      throw new Error(`Snapshots HTTP ${snapRes.status}: ${errBody.slice(0, 180)}`);
    }

    // 2. Mettre à jour la configuration courante singleton
    onProgress?.('Envoi de la configuration du service...');
    const configPayload = buildSupabaseConfigPayload(snapshot);
    const cfgRes = await fetch(`${cleanUrl}/rest/v1/${cfg.tableNameConfig || 'hospital_config'}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(configPayload),
    });

    if (!cfgRes.ok) {
      const errBody = await cfgRes.text();
      throw new Error(`Config HTTP ${cfgRes.status}: ${errBody.slice(0, 180)}`);
    }

    // 3. Synchroniser les agents dans staff_members
    const staffRows = buildSupabaseStaffRows(snapshot.staffBox || []);
    if (staffRows.length > 0) {
      onProgress?.(`Envoi des ${staffRows.length} membres du personnel...`);
      const staffRes = await fetch(`${cleanUrl}/rest/v1/${cfg.tableNameStaff || 'staff_members'}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(staffRows),
      });
      if (!staffRes.ok) {
        const errBody = await staffRes.text();
        throw new Error(`Staff HTTP ${staffRes.status}: ${errBody.slice(0, 180)}`);
      }
    }

    // 4. Synchroniser les congés nominatifs dans staff_leaves si présents (config + embedded staff.leaves)
    const leafMap = new Map<string, StaffLeaveRecord>();
    for (const s of snapshot.staffBox || []) {
      for (const l of s.leaves || []) {
        if (l?.id) leafMap.set(l.id, l);
      }
    }
    for (const l of snapshot.config.staffLeaves || []) {
      if (l?.id) leafMap.set(l.id, l);
    }
    const leaves = Array.from(leafMap.values());
    if (leaves.length > 0) {
      onProgress?.(`Envoi des ${leaves.length} congés nominatifs...`);
      const leaveRows = leaves.map((l) => ({
        id: l.id,
        staff_id: l.staffId,
        staff_name: l.staffName || '',
        category: l.category || 'paramedical_guard',
        leave_code: l.leaveCode,
        leave_label: l.leaveLabel,
        start_date: l.startDate,
        end_date: l.endDate,
        duration_days: l.durationDays,
        is_merged_span: !!l.isMergedSpan,
        dates_text: l.datesText || '',
        updated_at: new Date().toISOString(),
      }));
      await fetch(`${cleanUrl}/rest/v1/staff_leaves`, {
        method: 'POST',
        headers,
        body: JSON.stringify(leaveRows),
      });
    }

    const nowStr = new Date().toLocaleString('fr-FR');
    try {
      const updatedCfg = { ...cfg, lastSyncedAt: nowStr };
      localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify(updatedCfg));
    } catch {
      // ignore
    }

    return {
      success: true,
      configured: true,
      lastSyncedAt: nowStr,
      schemaMode: 'dedicated',
      message: `✅ « ${monthName} » sauvegardé localement et synchronisé sur Supabase (${nowStr}) !`,
    };
  } catch (err: any) {
    console.warn('[Supabase Sync Warning]', err);
    return {
      success: false,
      configured: true,
      message: `Sauvegardé localement. Avertissement Supabase : ${err.message || 'Problème de connexion'}`,
    };
  }
}

export async function pullSnapshotFromSupabase(
  cfgOverride?: SupabaseConfig,
  onProgress?: (msg: string) => void,
  options?: { preferredMonthName?: string }
): Promise<{
  success: boolean;
  message: string;
  snapshotData?: any;
  additionalSnapshots?: any[];
  staffRows?: any[];
  configRow?: any;
  leaveRows?: any[];
  matchedPreferredMonth?: boolean;
  lastSyncedAt?: string;
}> {
  const cfg = cfgOverride || getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) {
    return {
      success: false,
      message: "Veuillez configurer l'URL et la clé Supabase avant la synchronisation.",
    };
  }

  if (isSecretSupabaseKey(cfg.anonKey)) {
    return {
      success: false,
      message: 'Clé secrète interdite dans le navigateur. Utilisez la clé publique sb_publishable_...',
    };
  }

  const cleanUrl = cfg.url.trim().replace(/\/+$/, '');
  const headers = buildSupabaseHeaders(cfg.anonKey);
  const preferredId = options?.preferredMonthName
    ? buildSupabaseSnapshotId(options.preferredMonthName, false)
    : null;
  const preferredModifId = options?.preferredMonthName
    ? buildSupabaseSnapshotId(options.preferredMonthName, true)
    : null;

  try {
    onProgress?.('Téléchargement des données distantes depuis Supabase...');
    const staffTable = cfg.tableNameStaff || 'staff_members';
    // Récupérer les congés nominatifs en parallèle pour garantir leur présence quel que soit le snapshot restauré
    const cloudLeavesPromise = fetchCloudStaffLeaves(cleanUrl, headers, staffTable);

    // 1. Vérifier objectbox_sync_snapshots (récupère les derniers instantanés disponibles)
    const snapUrl = `${cleanUrl}/rest/v1/${cfg.tableNameSnapshots || 'objectbox_sync_snapshots'}?select=*&order=updated_at.desc&limit=12`;
    const [snapRes, cloudLeaveRows] = await Promise.all([
      fetch(snapUrl, { headers }),
      cloudLeavesPromise,
    ]);

    if (snapRes.ok) {
      const snapData = await snapRes.json();
      if (Array.isArray(snapData) && snapData.length > 0) {
        const validSnaps = snapData.filter((s: any) => Boolean(s?.snapshot_data));
        if (validSnaps.length > 0) {
          const preferredRow = preferredId
            ? validSnaps.find(
                (s: any) => s.id === preferredId || s.id === preferredModifId
              )
            : undefined;
          const chosen = preferredRow || validSnaps[0];
          const nowStr = new Date().toLocaleString('fr-FR');
          return {
            success: true,
            snapshotData: chosen.snapshot_data,
            additionalSnapshots: validSnaps.map((s: any) => s.snapshot_data),
            leaveRows: cloudLeaveRows,
            matchedPreferredMonth: Boolean(preferredRow),
            lastSyncedAt: nowStr,
            message: '✅ Données distantes Supabase chargées et synchronisées dans ObjectBox !',
          };
        }
      }
    }

    // 2. Vérifier les instantanés stockés dans le schéma existant `planning_configurations`
    const legacySnapUrl = `${cleanUrl}/rest/v1/planning_configurations?configuration_key=like.web_snapshot:*&select=*`;
    const legacySnapRes = await fetch(legacySnapUrl, { headers });
    if (legacySnapRes.ok) {
      const rows = await legacySnapRes.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const validRows = rows
          .filter((r: any) => r?.payload?.kind === 'objectbox_web_snapshot' && r?.payload?.snapshot_data)
          .sort((a: any, b: any) => {
            const ta = Date.parse(a?.payload?.updated_at || '') || 0;
            const tb = Date.parse(b?.payload?.updated_at || '') || 0;
            return tb - ta;
          });
        if (validRows.length > 0) {
          const preferredRow = preferredId
            ? validRows.find(
                (r: any) =>
                  r.configuration_key === `web_snapshot:${preferredId}` ||
                  r.configuration_key === `web_snapshot:${preferredModifId}` ||
                  r?.payload?.snapshot_id === preferredId
              )
            : undefined;
          const chosen = preferredRow || validRows[0];
          const nowStr = new Date().toLocaleString('fr-FR');
          return {
            success: true,
            snapshotData: chosen.payload.snapshot_data,
            additionalSnapshots: validRows.map((r: any) => r.payload.snapshot_data),
            leaveRows: cloudLeaveRows,
            matchedPreferredMonth: Boolean(preferredRow),
            lastSyncedAt: nowStr,
            message: `✅ Instantané « ${chosen.name || 'Planning'} » restauré depuis Supabase (planning_configurations) !`,
          };
        }
      }
    }

    // 3. Fallback tables relationnelles (staff_members, hospital_config, staff_leaves)
    const staffUrl = `${cleanUrl}/rest/v1/${cfg.tableNameStaff || 'staff_members'}?select=*`;
    const staffRes = await fetch(staffUrl, { headers });
    if (staffRes.ok) {
      const staffData = await staffRes.json();
      if (Array.isArray(staffData) && staffData.length > 0) {
        let configRow: any = undefined;
        let leaveRows: any[] = [];
        try {
          const [cfgRes, leavesRes] = await Promise.all([
            fetch(`${cleanUrl}/rest/v1/${cfg.tableNameConfig || 'hospital_config'}?select=*&limit=1`, { headers }),
            fetch(`${cleanUrl}/rest/v1/staff_leaves?select=*`, { headers }),
          ]);
          if (cfgRes.ok) {
            const cfgList = await cfgRes.json();
            if (Array.isArray(cfgList) && cfgList.length > 0) configRow = cfgList[0];
          }
          if (leavesRes.ok) {
            const lvList = await leavesRes.json();
            if (Array.isArray(lvList)) leaveRows = lvList;
          }
        } catch {
          // optional relational tables
        }

        const nowStr = new Date().toLocaleString('fr-FR');
        return {
          success: true,
          staffRows: staffData,
          configRow,
          leaveRows,
          lastSyncedAt: nowStr,
          message: `✅ ${staffData.length} membres du personnel synchronisés depuis Supabase !`,
        };
      }
    }

    return {
      success: false,
      message:
        "Aucun instantané web trouvé sur Supabase pour le moment. Cliquez d'abord sur « Envoyer vers Supabase » pour enregistrer ce mois.",
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Erreur réseau lors du téléchargement depuis Supabase.',
    };
  }
}
