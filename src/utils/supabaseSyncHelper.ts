/**
 * Helper de synchronisation automatique avec Supabase (PostgreSQL)
 * Établissement Hospitalier d'Aïn El Türck - Dr. Medjber Tami
 * Permet la sauvegarde transparente de tout mois ouvert en local et sur le Cloud Supabase.
 */

import { ObjectBoxDatabaseSnapshot, StaffEntity } from '../db/objectboxEngine';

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
    guard_month_name: cfg.guardMonthName || 'Octobre 2026',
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

/**
 * Sauvegarde le snapshot complet du mois actif dans Supabase si la configuration existe.
 * Ne bloque jamais l'application en cas d'échec réseau ou configuration manquante.
 */
export async function syncActiveMonthToSupabase(
  snapshot: ObjectBoxDatabaseSnapshot
): Promise<{ success: boolean; message: string; configured: boolean }> {
  const cfg = getSupabaseConfig();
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

  const monthName = snapshot.config.guardMonthName || 'Octobre 2026';
  const snapshotId = buildSupabaseSnapshotId(monthName, !!snapshot.config.isModificatif);

  try {
    // 1. Envoyer le snapshot complet dans objectbox_sync_snapshots (clé primaire déterministe par mois)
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
      throw new Error(`Snapshots HTTP ${snapRes.status}: ${errBody.slice(0, 180)}`);
    }

    // 2. Mettre à jour la configuration courante singleton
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

    // 4. Synchroniser les congés nominatifs dans staff_leaves si présents
    const leaves = snapshot.config.staffLeaves || [];
    if (leaves.length > 0) {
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
