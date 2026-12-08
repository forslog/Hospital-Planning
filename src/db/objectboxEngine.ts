/**
 * ObjectBox Local Reactive Database Engine (Web IndexedDB/LocalStorage + Dart ObjectBox Parity)
 * Supports @Entity, @Id, @Index, Box<T>, QueryBuilder with .offset() and .limit() pagination,
 * and instant persistence for all PDF tables, headers, staff members, and 30/31-day schedules.
 */

export type StaffCategory = 'medical' | 'paramedical_day' | 'paramedical_guard' | 'hygiene';

export interface DayColumnMeta {
  day: number; // 1..31
  dow: string; // JEU, VEN, SAM, DIM, LUN, MAR, MER
  isBlackColumn: boolean; // True for VEN & SAM in PDF 2
  isHoliday?: boolean; // Jour férié (marqué via le modal Jours Fériés)
}

export interface DoctorWeeklySchedule {
  dimanche: string;
  lundi: string;
  mardi: string;
  mercredi: string;
  jeudi: string;
}

export interface MaternityLeaveConfig {
  startDay: number;
  endDay: number;
  label?: string; // e.g. "Congé de Maternité"
  datesText?: string; // e.g. "25/11/2025 au 26/04/2026"
}

export interface StaffEntity {
  id: number; // @Id() in ObjectBox
  fullName: string; // @Index()
  category: StaffCategory; // @Index()
  rolePortrait: string; // Fonction in PDF 1 (e.g. "Médecin Chef Rhumatologue")
  gradeLandscape: string; // Grade in PDF 2 (e.g. "Médecin Chef")
  obsPortrait: string; // O.B.S in PDF 1 Page 2 (e.g. "08h-16h", "CONGÉ de MATERNITÉ. 25/11/2025 au 26/04/2026")
  horaireBlock: string; // "08h-16h" | "16h" | "24h" | "12h"
  teamGroup: string; // "" | "A" | "B" | "C" | "D" | "E"
  portraitOrder: number; // @Index()
  landscapeOrder: number; // @Index()
  weeklySchedule: DoctorWeeklySchedule; // Used on PDF 1 Page 1 for doctors
  dailyActivity: Record<number, string>; // Days 1..31 -> "N" | "RE" | "G" | "Jour" | "Nuit" | "C" | "CM" | "Congé de Maternité"
  maternityLeave?: MaternityLeaveConfig; // Merged horizontal span in activity grid
  leaves?: StaffLeaveRecord[];
}

export interface StaffLeaveRecord {
  id: string;
  staffId: number;
  staffName?: string;
  category?: StaffCategory;
  leaveCode: string; // e.g. "CA", "CM", "MAT", "REC", etc.
  leaveLabel: string; // e.g. "Congé Annuel"
  startDate: string; // ISO format "YYYY-MM-DD" e.g. "2026-10-23"
  endDate: string; // ISO format "YYYY-MM-DD" e.g. "2026-11-22"
  durationDays: number;
  isMergedSpan: boolean;
  datesText: string;
  createdAt?: string;
}

export interface LeaveTypeItem {
  id: string;
  code: string;
  label: string;
  description?: string;
  color?: string;
  isSystem?: boolean;
}

export type TableModificatifKey =
  | 'pdf1Page1'
  | 'pdf1Page2'
  | 'pdf1Page3'
  | 'pdf2Page1'
  | 'pdf2Page2'
  | 'pdf2Page3'
  | 'pdf2Page5';

export const TABLE_MODIFICATIF_LABELS: Record<TableModificatifKey, string> = {
  pdf1Page1: 'Planning des Médecins (Portrait Page 1)',
  pdf1Page2: 'Liste du personnel médical (Portrait Page 2)',
  pdf1Page3: 'Planning du personnel paramédical (Portrait Page 3)',
  pdf2Page1: 'Tableau Activité Médical 08h-16h (Paysage Page 1)',
  pdf2Page2: 'Tableau Activité Paramédical 08h-16h (Paysage Page 2)',
  pdf2Page3: 'Tableau Activité Paramédical Garde 16h (Paysage Page 3)',
  pdf2Page5: "Tableau Activité Agents d'Hygiène 12h (Paysage Page 4/5)",
};

export function isTableModificatif(
  config: HospitalDocumentConfig,
  tableKey: TableModificatifKey
): boolean {
  if (config.modificatifOverrides && typeof config.modificatifOverrides[tableKey] === 'boolean') {
    return !!config.modificatifOverrides[tableKey];
  }
  return !!config.isModificatif;
}

export interface HospitalDocumentConfig {
  id: number; // @Id() singleton = 1
  republicHeader: string;
  ministryHeader: string;
  hospitalHeader: string;
  unitTitle: string;
  isModificatif?: boolean; // Toggles "(Modificatif)" in bold in document titles
  modificatifOverrides?: {
    pdf1Page1?: boolean;
    pdf1Page2?: boolean;
    pdf1Page3?: boolean;
    pdf2Page1?: boolean;
    pdf2Page2?: boolean;
    pdf2Page3?: boolean;
    pdf2Page5?: boolean;
  };
  currentPreset?: 'april_2026' | 'january_2026' | 'october_2026' | 'custom';
  // PDF 1 (Portrait) titles & metadata
  pdf1Page1Title: string;
  pdf1Page1Subtitle: string;
  pdf1Page1Columns: [string, string, string, string, string, string];
  pdf1Page1Obs: string;
  pdf1Page2Title: string;
  pdf1Page2Subtitle: string;
  pdf1Page2Columns: [string, string, string];
  pdf1Page3Title: string;
  pdf1Page3Columns: [string, string, string, string];
  pdf1Page3Obs08h16h: string;
  pdf1Page3Obs16h: string;
  pdf1Page3Obs12h: string;
  // PDF 2 (Landscape) titles & metadata
  pdf2Page1Title: string;
  pdf2Page2Title: string;
  pdf2Page3Title: string;
  pdf2Page5Title: string;
  pdf2NameColHeader: string;
  pdf2GradeColHeader: string;
  pdf2TeamColHeader: string;
  // Footers & Signatures
  cityDatePortrait: string;
  cityDateLandscape: string;
  legendItems: string[];
  leaveTypes?: LeaveTypeItem[];
  nbNotice: string;
  tableNotes?: Record<string, string>;
  documentNotes?: DocumentNoteItem[];
  signaturesPortrait: [string, string, string, string];
  signaturesLandscape: [string, string, string, string];
  daysColumns: DayColumnMeta[];
  guardRotationOrder?: string[];
  guardMonthName?: string;
  guardMonthOffsetDays?: number;
  columnWidths?: TableColumnWidthSettings;
  staffLeaves?: StaffLeaveRecord[];
}

export interface TableColumnWidthSettings {
  // Tableaux Paysage
  landscapeMedical?: { name: number; grade: number };
  landscapeParamedicalDay?: { name: number; grade: number };
  landscapeGuard?: { name: number; grade: number; team: number };
  landscapeHygiene?: { name: number; grade: number };

  // Tableaux Portrait
  portraitTable1?: { name: number };
  portraitTable2?: { name: number; grade: number; func: number };
  portraitTable3?: { num: number; name: number; func: number; obs: number };
}

export const DEFAULT_COLUMN_WIDTHS: Required<TableColumnWidthSettings> = {
  landscapeMedical: { name: 12.0, grade: 18.0 },
  landscapeParamedicalDay: { name: 11.0, grade: 12.5 },
  landscapeGuard: { name: 10.5, grade: 10.8, team: 4.2 },
  landscapeHygiene: { name: 11.0, grade: 12.5 },
  portraitTable1: { name: 27.0 },
  portraitTable2: { name: 28.0, grade: 50.0, func: 22.0 },
  portraitTable3: { num: 10.0, name: 25.0, func: 31.0, obs: 34.0 },
};

export function getColumnWidths(config: HospitalDocumentConfig): Required<TableColumnWidthSettings> {
  const cw = config.columnWidths;
  return {
    landscapeMedical: {
      name: cw?.landscapeMedical?.name ?? DEFAULT_COLUMN_WIDTHS.landscapeMedical.name,
      grade: cw?.landscapeMedical?.grade ?? DEFAULT_COLUMN_WIDTHS.landscapeMedical.grade,
    },
    landscapeParamedicalDay: {
      name: cw?.landscapeParamedicalDay?.name ?? DEFAULT_COLUMN_WIDTHS.landscapeParamedicalDay.name,
      grade: cw?.landscapeParamedicalDay?.grade ?? DEFAULT_COLUMN_WIDTHS.landscapeParamedicalDay.grade,
    },
    landscapeGuard: {
      name: cw?.landscapeGuard?.name ?? DEFAULT_COLUMN_WIDTHS.landscapeGuard.name,
      grade: cw?.landscapeGuard?.grade ?? DEFAULT_COLUMN_WIDTHS.landscapeGuard.grade,
      team: cw?.landscapeGuard?.team ?? DEFAULT_COLUMN_WIDTHS.landscapeGuard.team,
    },
    landscapeHygiene: {
      name: cw?.landscapeHygiene?.name ?? DEFAULT_COLUMN_WIDTHS.landscapeHygiene.name,
      grade: cw?.landscapeHygiene?.grade ?? DEFAULT_COLUMN_WIDTHS.landscapeHygiene.grade,
    },
    portraitTable1: {
      name: cw?.portraitTable1?.name ?? DEFAULT_COLUMN_WIDTHS.portraitTable1.name,
    },
    portraitTable2: {
      name: cw?.portraitTable2?.name ?? DEFAULT_COLUMN_WIDTHS.portraitTable2.name,
      grade: cw?.portraitTable2?.grade ?? DEFAULT_COLUMN_WIDTHS.portraitTable2.grade,
      func: cw?.portraitTable2?.func ?? DEFAULT_COLUMN_WIDTHS.portraitTable2.func,
    },
    portraitTable3: {
      num: cw?.portraitTable3?.num ?? DEFAULT_COLUMN_WIDTHS.portraitTable3.num,
      name: cw?.portraitTable3?.name ?? DEFAULT_COLUMN_WIDTHS.portraitTable3.name,
      func: cw?.portraitTable3?.func ?? DEFAULT_COLUMN_WIDTHS.portraitTable3.func,
      obs: cw?.portraitTable3?.obs ?? DEFAULT_COLUMN_WIDTHS.portraitTable3.obs,
    },
  };
}

export type TableTargetKey =
  | 'all'
  | 'pdf1Page1'
  | 'pdf1Page2'
  | 'pdf1Page3'
  | 'pdf2Page1'
  | 'pdf2Page2'
  | 'pdf2Page3'
  | 'pdf2Page5';

export interface DocumentNoteItem {
  id: string;
  prefix: string; // 'N.B. :' | 'NOTE :' | 'OBSERVATION :' | 'AVIS :'
  text: string;
  targetTables: TableTargetKey[]; // which tables to show on
  enabled: boolean;
  createdAt?: string;
}

export const TABLE_TARGET_LABELS: Record<TableTargetKey, string> = {
  all: 'Tous les tableaux (Global)',
  pdf1Page1: '1er Tableau : Planning des Médecins (Page 1)',
  pdf1Page2: '2ème Tableau : Liste du Personnel Médical (Page 2)',
  pdf1Page3: '3ème Tableau : Planning Paramédical (Page 3)',
  pdf2Page1: 'Tableau Activité Médicale Paysage (08h-16h)',
  pdf2Page2: 'Tableau Activité Paramédicale Jour (08h-16h)',
  pdf2Page3: 'Tableau Garde Paramédicale (16h)',
  pdf2Page5: 'Tableau Hygiène (12h)',
};

export function cleanNoteText(text: string, prefix?: string): string {
  if (!text) return '';
  let cleaned = text.trim();
  // Supprime tout préfixe N.B. ou similaire déjà présent au début du texte pour éviter qu'il soit doublé
  cleaned = cleaned.replace(/^(N\.?B\.?\s*:?|NOTE\s*:?|OBSERVATION\s*:?|AVIS\s*:?|RAPPEL\s*:?)\s*/i, '');
  if (prefix) {
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`^${escapedPrefix}\\s*`, 'i'), '');
  }
  return cleaned.trim();
}

export function getActiveNotesForTable(
  config: HospitalDocumentConfig,
  tableKey: TableTargetKey
): DocumentNoteItem[] {
  let notes: DocumentNoteItem[] = [];
  if (config.documentNotes && config.documentNotes.length > 0) {
    notes = config.documentNotes.filter(
      (n) => n.enabled && (n.targetTables.includes('all') || n.targetTables.includes(tableKey))
    );
  } else if (config.nbNotice) {
    if (tableKey === 'all' || tableKey === 'pdf1Page3' || tableKey === 'pdf2Page1') {
      const cleaned = cleanNoteText(config.nbNotice);
      if (cleaned) {
        notes = [
          {
            id: 'default-legacy-nb',
            prefix: 'N.B. :',
            text: cleaned,
            targetTables: ['all'],
            enabled: true,
          },
        ];
      }
    }
  }

  // Déduplication et nettoyage strict pour éviter tout doublon de NB
  const seen = new Set<string>();
  const deduped: DocumentNoteItem[] = [];
  for (const n of notes) {
    const cleanedText = cleanNoteText(n.text, n.prefix);
    const key = `${(n.prefix || '').trim().toLowerCase()}:::${cleanedText.toLowerCase()}`;
    if (!seen.has(key) && cleanedText) {
      seen.add(key);
      deduped.push({
        ...n,
        text: cleanedText,
      });
    }
  }
  return deduped;
}

export interface ObjectBoxDatabaseSnapshot {
  version: number;
  updatedAt: string;
  config: HospitalDocumentConfig;
  staffBox: StaffEntity[];
}

const STORAGE_KEY = 'eh_ain_el_turck_objectbox_store_v7';

const FRENCH_DOW_OCT_2026: string[] = [
  'JEU', 'VEN', 'SAM', 'DIM', 'LUN', 'MAR', 'MER'
];

export function buildOctober2026Days(): DayColumnMeta[] {
  const cols: DayColumnMeta[] = [];
  for (let d = 1; d <= 31; d++) {
    const dow = FRENCH_DOW_OCT_2026[(d - 1) % 7];
    const isBlackColumn = dow === 'VEN' || dow === 'SAM';
    cols.push({ day: d, dow, isBlackColumn });
  }
  return cols;
}

/**
 * Helper to retrieve maternity leave span for a staff entity
 */
export function getStaffMaternitySpan(
  staff: StaffEntity,
  daysColumns: DayColumnMeta[]
): { startDay: number; endDay: number; label: string } | null {
  // 1. Explicit configuration on the staff entity
  if (staff.maternityLeave && staff.maternityLeave.startDay > 0 && staff.maternityLeave.endDay >= staff.maternityLeave.startDay) {
    return {
      startDay: staff.maternityLeave.startDay,
      endDay: staff.maternityLeave.endDay,
      label: staff.maternityLeave.label || 'Congé de Maternité',
    };
  }

  // 2. Detection based on explicit maternity text in OBS
  const obsLower = (staff.obsPortrait || '').toLowerCase();
  if (obsLower.includes('maternité') || obsLower.includes('maternite')) {
    let endDay = 31;
    const match = staff.obsPortrait.match(/au\s*(\d{1,2})\//i);
    if (match) {
      endDay = parseInt(match[1], 10);
    }
    const maxDay = daysColumns.length > 0 ? daysColumns[daysColumns.length - 1].day : 31;
    return {
      startDay: 1,
      endDay: Math.min(endDay, maxDay),
      label: 'Congé de Maternité',
    };
  }

  // 3. Check for consecutive days marked with 'Congé de Maternité' or 'Maternité'
  let firstDay: number | null = null;
  let lastDay: number | null = null;
  for (const col of daysColumns) {
    const val = (staff.dailyActivity[col.day] || '').toLowerCase();
    if (val.includes('maternité') || val.includes('maternite')) {
      if (firstDay === null) firstDay = col.day;
      lastDay = col.day;
    } else if (firstDay !== null && lastDay !== null) {
      break;
    }
  }

  if (firstDay !== null && lastDay !== null && lastDay > firstDay) {
    return {
      startDay: firstDay,
      endDay: lastDay,
      label: 'Congé de Maternité',
    };
  }

  return null;
}

const WORKING_SHIFT_VALUES_LOWER = new Set(['jour', 'nuit', 're', 'g', 'n', 'f', '']);

/**
 * Indique si une valeur de cellule quotidienne correspond à un congé (CA, C, CM, MAT, Congé de Maternité, etc.)
 * plutôt qu'à un poste de travail normal (Jour, Nuit, RE, G, N, F).
 */
export function isLeaveShiftValue(val?: string, leaveTypes?: LeaveTypeItem[]): boolean {
  const trimmed = (val || '').trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (WORKING_SHIFT_VALUES_LOWER.has(lower)) return false;

  if (leaveTypes && leaveTypes.some((lt) => {
    const codeLower = (lt.code || '').trim().toLowerCase();
    return codeLower && !WORKING_SHIFT_VALUES_LOWER.has(codeLower) && (codeLower === lower || (lt.label || '').trim().toLowerCase() === lower);
  })) {
    return true;
  }

  return true;
}

/**
 * Extrait une plage de dates DD/MM/YYYY ... DD/MM/YYYY vers ISO YYYY-MM-DD depuis un texte OBS.
 */
export function parseFrenchDateRangeFromText(text?: string): { startDate: string; endDate: string } | null {
  if (!text) return null;
  const match = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(?:au|-|->)\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
  if (!match) return null;
  const sDay = match[1].padStart(2, '0');
  const sMonth = match[2].padStart(2, '0');
  const sYear = match[3];
  const eDay = match[4].padStart(2, '0');
  const eMonth = match[5].padStart(2, '0');
  const eYear = match[6];
  return {
    startDate: `${sYear}-${sMonth}-${sDay}`,
    endDate: `${eYear}-${eMonth}-${eDay}`,
  };
}

export function formatObsLeaveMention(leaveCode: string, leaveLabel: string, datesText: string): string {
  const isMaternity =
    /maternit/i.test(leaveLabel || '') ||
    /maternit/i.test(leaveCode || '') ||
    leaveCode === 'MAT' ||
    leaveCode === 'M';
  const cleanDates = (datesText || '').trim();
  if (isMaternity) {
    return cleanDates ? `CONGÉ de MATERNITÉ. ${cleanDates}` : 'CONGÉ de MATERNITÉ';
  }
  const title = (leaveLabel || leaveCode || 'Congé').trim();
  return cleanDates ? `${title}. ${cleanDates}` : title;
}

function normalizeStaffKey(name?: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function deduplicateLeaveRecords(records: StaffLeaveRecord[], deletedIds?: Set<string>): StaffLeaveRecord[] {
  const byId = new Map<string, StaffLeaveRecord>();
  for (const r of records) {
    if (!r || !r.id || deletedIds?.has(r.id)) continue;
    byId.set(r.id, r);
  }
  const byKey = new Map<string, StaffLeaveRecord>();
  for (const r of byId.values()) {
    const key = `${r.staffId || normalizeStaffKey(r.staffName)}::${r.startDate}::${r.endDate}::${r.leaveCode}`;
    const prev = byKey.get(key);
    if (!prev || (r.createdAt || '') >= (prev.createdAt || '')) {
      byKey.set(key, r);
    }
  }
  return Array.from(byKey.values());
}

/**
 * Applique l'ensemble des congés persistés (multi-mois, maternité, Supabase) sur un snapshot donné
 * en mettant à jour les cellules journalières (Paysage), les fusions maternité et la colonne OBS (Portrait).
 */
export function applyPersistedLeavesToSnapshot(
  snap: ObjectBoxDatabaseSnapshot,
  externalLeaves: StaffLeaveRecord[] = [],
  deletedIds?: Set<string>
): ObjectBoxDatabaseSnapshot {
  if (!snap || !snap.config || !Array.isArray(snap.staffBox)) return snap;

  const currentMonth = parseCurrentMonthYear(snap.config.guardMonthName);
  const daysColumns = snap.config.daysColumns || buildDaysColumnsForMonth(currentMonth.year, currentMonth.monthIndex);

  const staffEmbeddedLeaves: StaffLeaveRecord[] = [];
  for (const s of snap.staffBox) {
    if (Array.isArray(s.leaves)) {
      staffEmbeddedLeaves.push(...s.leaves);
    }
  }

  const allLeaves = deduplicateLeaveRecords(
    [...externalLeaves, ...(snap.config.staffLeaves || []), ...staffEmbeddedLeaves],
    deletedIds
  );

  const nextStaff = snap.staffBox.map((staff) => {
    const staffKey = normalizeStaffKey(staff.fullName);
    const staffLeaves = allLeaves.filter(
      (l) => l.staffId === staff.id || (l.staffName && normalizeStaffKey(l.staffName) === staffKey)
    );

    const nextDaily = { ...(staff.dailyActivity || {}) };
    let nextMaternity = staff.maternityLeave ? { ...staff.maternityLeave } : undefined;
    let nextObs = staff.obsPortrait || '';
    let changed = false;

    for (const leave of staffLeaves) {
      const overlap = calculateMonthDateOverlap(
        leave.startDate,
        leave.endDate,
        currentMonth.year,
        currentMonth.monthIndex
      );
      if (!overlap) continue;

      const isMat =
        leave.isMergedSpan ||
        /maternit/i.test(leave.leaveLabel || '') ||
        /maternit/i.test(leave.leaveCode || '') ||
        leave.leaveCode === 'MAT' ||
        leave.leaveCode === 'M';

      const cellValue =
        leave.leaveCode === 'MAT' || /maternit/i.test(leave.leaveLabel || '')
          ? leave.leaveLabel || 'Congé de Maternité'
          : leave.leaveCode || 'C';

      for (let d = overlap.startDay; d <= overlap.endDay; d++) {
        if (nextDaily[d] !== cellValue) {
          nextDaily[d] = cellValue;
          changed = true;
        }
      }

      if (isMat) {
        nextMaternity = {
          startDay: overlap.startDay,
          endDay: overlap.endDay,
          label: leave.leaveLabel || 'Congé de Maternité',
          datesText: leave.datesText || nextMaternity?.datesText || '',
        };
        changed = true;
      }

      const mention = formatObsLeaveMention(leave.leaveCode, leave.leaveLabel, leave.datesText);
      const obsLower = nextObs.toLowerCase();
      if (
        !nextObs.trim() ||
        obsLower === '08h-16h' ||
        (leave.datesText && !obsLower.includes(leave.datesText.toLowerCase()))
      ) {
        if (mention && nextObs !== mention) {
          nextObs = mention;
          changed = true;
        }
      }
    }

    // Assurer aussi que tout maternityLeave déjà défini sur l'agent reste appliqué sur dailyActivity & obsPortrait
    if (nextMaternity && nextMaternity.startDay > 0 && nextMaternity.endDay >= nextMaternity.startDay) {
      const maxDay = daysColumns.length > 0 ? daysColumns[daysColumns.length - 1].day : 31;
      const safeStart = Math.max(1, nextMaternity.startDay);
      const safeEnd = Math.min(maxDay, nextMaternity.endDay);
      const matLabel = nextMaternity.label || 'Congé de Maternité';
      for (let d = safeStart; d <= safeEnd; d++) {
        if (nextDaily[d] !== matLabel) {
          nextDaily[d] = matLabel;
          changed = true;
        }
      }
      if (!nextObs.trim() && nextMaternity.datesText) {
        nextObs = formatObsLeaveMention('MAT', matLabel, nextMaternity.datesText);
        changed = true;
      }
    }

    if (!changed && (!staffLeaves.length || (staff.leaves?.length || 0) === staffLeaves.length)) {
      return staff;
    }

    return {
      ...staff,
      dailyActivity: nextDaily,
      maternityLeave: nextMaternity,
      obsPortrait: nextObs,
      leaves: staffLeaves.length > 0 ? staffLeaves : staff.leaves,
    };
  });

  return {
    ...snap,
    config: {
      ...snap.config,
      staffLeaves: allLeaves,
    },
    staffBox: nextStaff,
  };
}

export const FRENCH_MONTH_NAMES = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export interface AlgerianHoliday {
  day: number;
  label: string;
}

export function getAlgerianHolidaysForMonth(year: number, monthIndex: number): AlgerianHoliday[] {
  // monthIndex 0..11
  const holidays: AlgerianHoliday[] = [];
  if (monthIndex === 0) {
    // Janvier
    holidays.push({ day: 1, label: 'Nouvel An' });
    holidays.push({ day: 12, label: 'Yennayer' });
  } else if (monthIndex === 4) {
    // Mai
    holidays.push({ day: 1, label: 'Fête du Travail' });
  } else if (monthIndex === 6) {
    // Juillet
    holidays.push({ day: 5, label: 'Fête de l\'Indépendance et de la Jeunesse' });
  } else if (monthIndex === 10) {
    // Novembre
    holidays.push({ day: 1, label: 'Fête de la Révolution (1er Novembre)' });
  }
  return holidays;
}

export function buildDaysColumnsForMonth(year: number, monthIndex: number): DayColumnMeta[] {
  const daysCount = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const DOW_SHORT = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'];
  const algerianHolidays = getAlgerianHolidaysForMonth(year, monthIndex);
  const holidayDays = new Set(algerianHolidays.map((h) => h.day));

  const cols: DayColumnMeta[] = [];
  for (let d = 1; d <= daysCount; d++) {
    const date = new Date(Date.UTC(year, monthIndex, d));
    const dow = DOW_SHORT[date.getUTCDay()];
    const isBlackColumn = dow === 'VEN' || dow === 'SAM';
    const isHoliday = holidayDays.has(d);
    cols.push({ day: d, dow, isBlackColumn, isHoliday });
  }
  return cols;
}

/**
 * Retourne dynamiquement l'année, l'index de mois (0..11) et le libellé français du mois réel actuel.
 */
export function getCurrentCalendarMonth(): { year: number; monthIndex: number; monthLabel: string } {
  const now = new Date();
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  return {
    year,
    monthIndex,
    monthLabel: `${FRENCH_MONTH_NAMES[monthIndex]} ${year}`,
  };
}

export function getCurrentCalendarMonthLabel(): string {
  return getCurrentCalendarMonth().monthLabel;
}

/**
 * Extrait l'année et l'index du mois (0..11) à partir d'un libellé comme "Décembre 2026" ou "Novembre 2026 (Modificatif)"
 */
export function parseCurrentMonthYear(guardMonthName?: string): { year: number; monthIndex: number; monthLabel: string } {
  const currentCal = getCurrentCalendarMonth();
  const name = (guardMonthName || '').trim() || currentCal.monthLabel;
  const yMatch = name.match(/\d{4}/);
  const year = yMatch ? parseInt(yMatch[0], 10) : currentCal.year;
  const foundIdx = FRENCH_MONTH_NAMES.findIndex((m) =>
    name.toLowerCase().includes(m.toLowerCase())
  );
  const monthIndex = foundIdx !== -1 ? foundIdx : currentCal.monthIndex;
  return { year, monthIndex, monthLabel: FRENCH_MONTH_NAMES[monthIndex] };
}

export interface MonthDateOverlapResult {
  startDay: number;
  endDay: number;
  overlapDays: number;
  totalDays: number;
  isEntireMonth: boolean;
  startsBeforeMonth: boolean;
  endsAfterMonth: boolean;
}

/**
 * Calcule l'intersection exacte entre une période de congé [startDate, endDate] (format YYYY-MM-DD)
 * et un mois cible (targetYear, targetMonthIndex 0..11).
 * Retourne null si le congé ne chevauche pas du tout ce mois.
 */
export function calculateMonthDateOverlap(
  startDateStr: string,
  endDateStr: string,
  targetYear: number,
  targetMonthIndex: number
): MonthDateOverlapResult | null {
  if (!startDateStr || !endDateStr) return null;
  const [sY, sM, sD] = startDateStr.split('-').map(Number);
  const [eY, eM, eD] = endDateStr.split('-').map(Number);
  if (!sY || !sM || !sD || !eY || !eM || !eD) return null;

  const startDate = new Date(Date.UTC(sY, sM - 1, sD));
  const endDate = new Date(Date.UTC(eY, eM - 1, eD));
  if (endDate.getTime() < startDate.getTime()) return null;

  const totalDays = Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1;

  const monthStart = new Date(Date.UTC(targetYear, targetMonthIndex, 1));
  const daysInMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const monthEnd = new Date(Date.UTC(targetYear, targetMonthIndex, daysInMonth, 23, 59, 59, 999));

  if (endDate.getTime() < monthStart.getTime() || startDate.getTime() > monthEnd.getTime()) {
    return null;
  }

  const effectiveStart = startDate.getTime() < monthStart.getTime() ? monthStart : startDate;
  const effectiveEnd = endDate.getTime() > monthEnd.getTime() ? monthEnd : endDate;

  const startDay = effectiveStart.getUTCDate();
  const endDay = effectiveEnd.getUTCDate();
  const overlapDays = Math.round((effectiveEnd.getTime() - effectiveStart.getTime()) / 86400000) + 1;

  return {
    startDay,
    endDay,
    overlapDays,
    totalDays,
    isEntireMonth: startDay === 1 && endDay === daysInMonth,
    startsBeforeMonth: startDate.getTime() < monthStart.getTime(),
    endsAfterMonth: endDate.getTime() > monthEnd.getTime(),
  };
}

/**
 * Standard 08h-16h schedule: F on jours fériés, RE on Ven-Sam, N on Dim-Jeu (sauf équipes de garde et hygiène)
 */
export function buildStandard08h16hActivity(daysInMonth = 31, daysColumns = buildOctober2026Days()): Record<number, string> {
  const map: Record<number, string> = {};
  for (const col of daysColumns) {
    if (col.isHoliday) {
      map[col.day] = 'F';
    } else {
      map[col.day] = col.isBlackColumn ? 'RE' : 'N';
    }
  }
  return map;
}

/**
 * Ordre de rotation des équipes de garde (16h / 24h) :
 * Cycle de 5 jours (Jour, Nuit, RE, RE, RE)
 */
export const DEFAULT_GUARD_ROTATION_ORDER = ['A', 'D', 'B', 'E', 'C'];

export interface TeamThemeConfig {
  letter: string;
  name: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  fullBadge: string;
  glow: string;
  pillColor: string;
  dotBg: string;
  cardBg: string;
  cardBorder: string;
  rowBorder: string;
  cycleButton: string;
  tagBg: string;
}

export const GUARD_TEAM_THEMES: Record<string, TeamThemeConfig> = {
  A: {
    letter: 'A',
    name: 'Équipe A',
    badgeBg: 'bg-emerald-950/80',
    badgeText: 'text-emerald-300',
    badgeBorder: 'border-emerald-600/80',
    fullBadge: 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/80 shadow-sm shadow-emerald-950/50',
    glow: 'rgba(16, 185, 129, 0.35)',
    pillColor: '#10b981',
    dotBg: 'bg-emerald-400',
    cardBg: 'bg-emerald-950/30 hover:bg-emerald-950/40',
    cardBorder: 'border-emerald-500/40 hover:border-emerald-500/80',
    rowBorder: 'border-l-4 border-l-emerald-500',
    cycleButton: 'bg-emerald-900/70 hover:bg-emerald-800 text-emerald-200 border-emerald-600 shadow-sm shadow-emerald-950/30',
    tagBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  B: {
    letter: 'B',
    name: 'Équipe B',
    badgeBg: 'bg-sky-950/80',
    badgeText: 'text-sky-300',
    badgeBorder: 'border-sky-600/80',
    fullBadge: 'bg-sky-950/90 text-sky-300 border border-sky-500/80 shadow-sm shadow-sky-950/50',
    glow: 'rgba(14, 165, 233, 0.35)',
    pillColor: '#0ea5e9',
    dotBg: 'bg-sky-400',
    cardBg: 'bg-sky-950/30 hover:bg-sky-950/40',
    cardBorder: 'border-sky-500/40 hover:border-sky-500/80',
    rowBorder: 'border-l-4 border-l-sky-500',
    cycleButton: 'bg-sky-900/70 hover:bg-sky-800 text-sky-200 border-sky-600 shadow-sm shadow-sky-950/30',
    tagBg: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  },
  C: {
    letter: 'C',
    name: 'Équipe C',
    badgeBg: 'bg-purple-950/80',
    badgeText: 'text-purple-300',
    badgeBorder: 'border-purple-600/80',
    fullBadge: 'bg-purple-950/90 text-purple-300 border border-purple-500/80 shadow-sm shadow-purple-950/50',
    glow: 'rgba(168, 85, 247, 0.35)',
    pillColor: '#a855f7',
    dotBg: 'bg-purple-400',
    cardBg: 'bg-purple-950/30 hover:bg-purple-950/40',
    cardBorder: 'border-purple-500/40 hover:border-purple-500/80',
    rowBorder: 'border-l-4 border-l-purple-500',
    cycleButton: 'bg-purple-900/70 hover:bg-purple-800 text-purple-200 border-purple-600 shadow-sm shadow-purple-950/30',
    tagBg: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
  },
  D: {
    letter: 'D',
    name: 'Équipe D',
    badgeBg: 'bg-amber-950/80',
    badgeText: 'text-amber-300',
    badgeBorder: 'border-amber-600/80',
    fullBadge: 'bg-amber-950/90 text-amber-300 border border-amber-500/80 shadow-sm shadow-amber-950/50',
    glow: 'rgba(245, 158, 11, 0.35)',
    pillColor: '#f59e0b',
    dotBg: 'bg-amber-400',
    cardBg: 'bg-amber-950/30 hover:bg-amber-950/40',
    cardBorder: 'border-amber-500/40 hover:border-amber-500/80',
    rowBorder: 'border-l-4 border-l-amber-500',
    cycleButton: 'bg-amber-900/70 hover:bg-amber-800 text-amber-200 border-amber-600 shadow-sm shadow-amber-950/30',
    tagBg: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  },
  E: {
    letter: 'E',
    name: 'Équipe E',
    badgeBg: 'bg-rose-950/80',
    badgeText: 'text-rose-300',
    badgeBorder: 'border-rose-600/80',
    fullBadge: 'bg-rose-950/90 text-rose-300 border border-rose-500/80 shadow-sm shadow-rose-950/50',
    glow: 'rgba(244, 63, 94, 0.35)',
    pillColor: '#f43f5e',
    dotBg: 'bg-rose-400',
    cardBg: 'bg-rose-950/30 hover:bg-rose-950/40',
    cardBorder: 'border-rose-500/40 hover:border-rose-500/80',
    rowBorder: 'border-l-4 border-l-rose-500',
    cycleButton: 'bg-rose-900/70 hover:bg-rose-800 text-rose-200 border-rose-600 shadow-sm shadow-rose-950/30',
    tagBg: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  },
};

export function getTeamBadgeClass(team: string): string {
  const t = team.trim().toUpperCase();
  return GUARD_TEAM_THEMES[t]?.fullBadge || 'bg-slate-800 text-slate-300 border border-slate-700';
}

export function getTeamTheme(team: string): TeamThemeConfig {
  const t = team.trim().toUpperCase();
  return (
    GUARD_TEAM_THEMES[t] || {
      letter: t,
      name: t ? `Équipe ${t}` : 'Non assigné',
      badgeBg: 'bg-slate-900',
      badgeText: 'text-slate-300',
      badgeBorder: 'border-slate-700',
      fullBadge: 'bg-slate-900 text-slate-300 border border-slate-700',
      glow: 'rgba(148, 163, 184, 0.2)',
      pillColor: '#94a3b8',
      dotBg: 'bg-slate-400',
      cardBg: 'bg-slate-900/40',
      cardBorder: 'border-slate-800',
      rowBorder: 'border-l-4 border-l-slate-700',
      cycleButton: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700',
      tagBg: 'bg-slate-800 text-slate-300 border-slate-700',
    }
  );
}

export interface GuardMonthPreset {
  name: string;
  daysCount: number;
  cumulativeOffsetDays: number;
}

export const GUARD_MONTHS_PRESETS: GuardMonthPreset[] = [
  { name: 'Octobre 2026', daysCount: 31, cumulativeOffsetDays: 0 },
  { name: 'Novembre 2026', daysCount: 30, cumulativeOffsetDays: 31 },
  { name: 'Décembre 2026', daysCount: 31, cumulativeOffsetDays: 61 },
  { name: 'Janvier 2027', daysCount: 31, cumulativeOffsetDays: 92 },
  { name: 'Février 2027', daysCount: 28, cumulativeOffsetDays: 123 },
  { name: 'Mars 2027', daysCount: 31, cumulativeOffsetDays: 151 },
  { name: 'Avril 2027', daysCount: 30, cumulativeOffsetDays: 182 },
  { name: 'Mai 2027', daysCount: 31, cumulativeOffsetDays: 212 },
  { name: 'Juin 2027', daysCount: 30, cumulativeOffsetDays: 243 },
  { name: 'Juillet 2027', daysCount: 31, cumulativeOffsetDays: 273 },
  { name: 'Août 2027', daysCount: 31, cumulativeOffsetDays: 304 },
  { name: 'Septembre 2027', daysCount: 30, cumulativeOffsetDays: 335 },
  { name: 'Octobre 2027', daysCount: 31, cumulativeOffsetDays: 365 },
];

export function buildContinuousGuard16hActivity(
  team: string,
  rotationOrder: string[] = DEFAULT_GUARD_ROTATION_ORDER,
  cumulativeOffsetDays = 0,
  daysInMonth = 31,
  specialBouazizOverride = false
): Record<number, string> {
  const teamIndex = rotationOrder.indexOf(team);
  if (teamIndex === -1) {
    return buildGuard16hActivity(team, specialBouazizOverride);
  }

  const cycle = ['Jour', 'Nuit', 'RE', 'RE', 'RE'];
  const map: Record<number, string> = {};

  for (let d = 1; d <= daysInMonth; d++) {
    const absoluteDay = d - 1 + cumulativeOffsetDays;
    const phase = ((absoluteDay - teamIndex) % 5 + 5) % 5;
    map[d] = cycle[phase];
  }

  if (specialBouazizOverride && cumulativeOffsetDays === 0) {
    map[9] = 'RE';
    map[10] = 'RE';
    map[11] = 'RE';
    map[12] = 'RE';
    map[13] = 'RE';
  }

  return map;
}

export function buildGuard16hActivity(team: string, specialBouazizOverride = false): Record<number, string> {
  return buildContinuousGuard16hActivity(
    team,
    DEFAULT_GUARD_ROTATION_ORDER,
    0,
    30,
    specialBouazizOverride
  );
}

/**
 * 12h Hygiene Agents alternating schedule with continuous monthly rollover:
 * - Alternance Jour (N) / Récupération (RE)
 * - startWithN = true (Mohand Fatiha): Starts on N on Oct 1st
 */
export function buildContinuousHygiene12hActivity(
  startWithN: boolean,
  cumulativeOffsetDays = 0,
  daysCount = 30
): Record<number, string> {
  const map: Record<number, string> = {};
  for (let d = 1; d <= daysCount; d++) {
    const absoluteDay = d - 1 + cumulativeOffsetDays;
    const isShift = absoluteDay % 2 === 0;
    if (startWithN) {
      map[d] = isShift ? 'N' : 'RE';
    } else {
      map[d] = isShift ? 'RE' : 'N';
    }
  }
  return map;
}

export function buildHygiene12hActivity(startWithN: boolean, daysCount = 30): Record<number, string> {
  return buildContinuousHygiene12hActivity(startWithN, 0, daysCount);
}

export interface MonthHistoryItem {
  id: string;
  name: string;
  year: number;
  monthIndex: number;
  daysCount: number;
  isModificatif: boolean;
  createdAt: string;
  updatedAt: string;
  config: HospitalDocumentConfig;
  staffBox: StaffEntity[];
}

export const DEFAULT_LEAVE_TYPES: LeaveTypeItem[] = [
  { id: 'g', code: 'G', label: 'Garde', isSystem: true, color: '#0284c7' },
  { id: 're', code: 'RE', label: 'Récupération', isSystem: true, color: '#059669' },
  { id: 'c', code: 'C', label: 'Congé Annuel', isSystem: false, color: '#d97706' },
  { id: 'f', code: 'F', label: 'Férié', isSystem: true, color: '#dc2626' },
  { id: 'cm', code: 'CM', label: 'Congé Maladie', isSystem: false, color: '#e11d48' },
  { id: 'm', code: 'Congé de Maternité', label: 'Congé de Maternité (fusionné)', isSystem: false, color: '#ec4899' },
  { id: 'n', code: 'N', label: 'Normal', isSystem: true, color: '#475569' },
];

export function buildLegendFromLeaveTypes(leaveTypes: LeaveTypeItem[]): string[] {
  return leaveTypes.map((item) => {
    if (item.code === 'G' || item.code === 'RE' || item.code === 'N' || item.code === 'F') return `${item.code} : ${item.label}`;
    if (item.code === 'Congé de Maternité') return item.label;
    return `${item.code} : ${item.label}`;
  });
}

export interface GuardLeaveConflict {
  teamGroup: string;
  day: number;
  conflictingStaff: { id: number; fullName: string; leaveCode: string }[];
}

export interface GuardTeamConflictsResult {
  conflicts: GuardLeaveConflict[];
  conflictsByStaffId: Record<number, { day: number; teamGroup: string; conflictingWith: string[] }[]>;
  conflictsByDayAndTeam: Record<string, GuardLeaveConflict>; // key: `${teamGroup}_${day}`
  conflictedTeamGroups: Set<string>;
  totalConflictDays: number;
}

/**
 * Détermine si un membre du personnel est en congé un jour donné
 */
export function isStaffOnLeaveOnDay(staff: StaffEntity, day: number): { onLeave: boolean; leaveCode: string } {
  // 1. Congé de maternité fusionné
  if (staff.maternityLeave && day >= staff.maternityLeave.startDay && day <= staff.maternityLeave.endDay) {
    return { onLeave: true, leaveCode: staff.maternityLeave.label || 'MAT' };
  }
  // 2. Cellule quotidienne
  const val = staff.dailyActivity ? staff.dailyActivity[day] : undefined;
  if (!val) return { onLeave: false, leaveCode: '' };
  const trimmed = val.trim();
  // Services actifs de travail hospitalier normal ou garde
  const workingShifts = ['Jour', 'Nuit', 'RE', 'G', 'N', 'F', ''];
  if (workingShifts.includes(trimmed)) {
    return { onLeave: false, leaveCode: '' };
  }
  // Codes de congé reconnus (C, CA, CM, MAT, REC, CSS, MIS, AT, AA, CP, etc.)
  return { onLeave: true, leaveCode: trimmed };
}

/**
 * Détection automatique des chevauchements de congés au sein d'une même équipe de garde
 * (ex: deux ou plusieurs membres de l'Équipe A en congé le même jour).
 */
export function detectGuardTeamLeaveConflicts(
  staffList: StaffEntity[],
  daysColumns: DayColumnMeta[]
): GuardTeamConflictsResult {
  const conflicts: GuardLeaveConflict[] = [];
  const conflictsByStaffId: Record<number, { day: number; teamGroup: string; conflictingWith: string[] }[]> = {};
  const conflictsByDayAndTeam: Record<string, GuardLeaveConflict> = {};
  const conflictedTeamGroups = new Set<string>();

  // Filtrer le personnel de garde ayant une équipe définie (A, B, C, D, E...)
  const guardStaff = staffList.filter(
    (s) => (s.category === 'paramedical_guard' || !!s.teamGroup) && (s.teamGroup || '').trim() !== ''
  );

  // Regrouper par équipe
  const teamStaffMap: Record<string, StaffEntity[]> = {};
  for (const s of guardStaff) {
    const tg = s.teamGroup.trim().toUpperCase();
    if (!teamStaffMap[tg]) teamStaffMap[tg] = [];
    teamStaffMap[tg].push(s);
  }

  // Pour chaque équipe et chaque jour du mois
  for (const [tg, members] of Object.entries(teamStaffMap)) {
    if (members.length < 2) continue; // Minimum 2 agents pour qu'il y ait chevauchement

    for (const col of daysColumns) {
      const d = col.day;
      const leaveMembers: { id: number; fullName: string; leaveCode: string }[] = [];

      for (const m of members) {
        const leaveCheck = isStaffOnLeaveOnDay(m, d);
        if (leaveCheck.onLeave) {
          leaveMembers.push({
            id: m.id,
            fullName: m.fullName,
            leaveCode: leaveCheck.leaveCode,
          });
        }
      }

      // Si deux ou plusieurs membres de la même équipe sont en congé simultanément ce jour
      if (leaveMembers.length >= 2) {
        const conflict: GuardLeaveConflict = {
          teamGroup: tg,
          day: d,
          conflictingStaff: leaveMembers,
        };
        conflicts.push(conflict);
        conflictedTeamGroups.add(tg);
        conflictsByDayAndTeam[`${tg}_${d}`] = conflict;

        // Indexer par id d'agent pour affichage direct d'icône d'avertissement dans le tableau
        for (const lm of leaveMembers) {
          if (!conflictsByStaffId[lm.id]) {
            conflictsByStaffId[lm.id] = [];
          }
          conflictsByStaffId[lm.id].push({
            day: d,
            teamGroup: tg,
            conflictingWith: leaveMembers.filter((o) => o.id !== lm.id).map((o) => o.fullName),
          });
        }
      }
    }
  }

  return {
    conflicts,
    conflictsByStaffId,
    conflictsByDayAndTeam,
    conflictedTeamGroups,
    totalConflictDays: conflicts.length,
  };
}

/**
 * Create official October 2026 snapshot matching the user's provided PDF documents
 */
export function createOctober2026Snapshot(): ObjectBoxDatabaseSnapshot {
  const daysColumns = buildOctober2026Days();

  const config: HospitalDocumentConfig = {
    id: 1,
    republicHeader: 'RÉPUBLIQUE ALGÉRIENNE DÉMOCRATIQUE ET POPULAIRE',
    ministryHeader: 'MINISTÈRE DE LA SANTÉ, DE LA POPULATION ET DE LA RÉFORME HOSPITALIÈRE',
    hospitalHeader: "Établissement Hospitalier d'Aïn El Türck - Dr. Medjber Tami",
    unitTitle: 'Unité : Service de Rhumatologie',
    isModificatif: false,
    modificatifOverrides: {
      pdf1Page1: false,
      pdf1Page2: false,
      pdf1Page3: false,
      pdf2Page1: false,
      pdf2Page2: false,
      pdf2Page3: false,
      pdf2Page5: false,
    },
    currentPreset: 'october_2026',
    // PDF 1 (Portrait)
    pdf1Page1Title: "Planning des Médecins « Mois d'Octobre 2026 »",
    pdf1Page1Subtitle: 'DE 8H À 16H',
    pdf1Page1Columns: ['Nom et Prénom', 'Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi'],
    pdf1Page1Obs: 'OBS : Journée de RCP tous les Mardis à 11 h',
    pdf1Page2Title: "La liste du personnel médical du mois d'Octobre 2026",
    pdf1Page2Subtitle: 'DE 8H À 16H',
    pdf1Page2Columns: ['Nom et Prénom', 'Fonction', 'O.B.S'],
    pdf1Page3Title: "Planning du Personnel Paramédical du Mois d'Octobre 2026",
    pdf1Page3Columns: ['Horaire', 'Nom et Prénom', 'Fonction', 'OBS'],
    pdf1Page3Obs08h16h: '',
    pdf1Page3Obs16h: '',
    pdf1Page3Obs12h: '',
    // PDF 2 (Landscape)
    pdf2Page1Title: "TABLEAU D'ACTIVITÉ DU MOIS D'OCTOBRE 2026 | 08h–16h — Personnel Médical",
    pdf2Page2Title: "TABLEAU D'ACTIVITÉ DU MOIS D'OCTOBRE 2026 | 08h–16h",
    pdf2Page3Title: "TABLEAU D'ACTIVITÉ DU MOIS D'OCTOBRE 2026 | 16h",
    pdf2Page5Title: "TABLEAU D'ACTIVITÉ DU MOIS D'OCTOBRE 2026 | Agents d'Hygiène — 12h",
    pdf2NameColHeader: 'Nom et Prénom',
    pdf2GradeColHeader: 'Grade',
    pdf2TeamColHeader: 'Équipe',
    cityDatePortrait: 'fait à Aïn el Türck le : 26/09/2026',
    cityDateLandscape: 'Fait à Aïn el Türck le : 26/09/2026',
    legendItems: [
      'Jour',
      'Nuit',
      'RE : Récupération',
      'C : Congé Annuel',
      'CM : Congé Maladie',
      'M : Maternité',
      'N : Normal',
      'F : Jour Férié',
    ],
    leaveTypes: [...DEFAULT_LEAVE_TYPES],
    guardRotationOrder: ['A', 'D', 'B', 'E', 'C'],
    guardMonthName: 'Octobre 2026',
    guardMonthOffsetDays: 0,
    nbNotice: "Toutes modifications de programme ne doivent se faire qu'après accord de la direction",
    signaturesPortrait: ['Le Médecin chef', 'Le Surveillant Médical', 'DAPM', 'Le Directeur Général'],
    signaturesLandscape: ['Le Médecin Chef', 'Le Surveillant Médical', 'DAPM', 'Le Directeur Général'],
    daysColumns,
    staffLeaves: [],
  };

  const emptyWeekly: DoctorWeeklySchedule = {
    dimanche: 'SERVICE',
    lundi: 'SERVICE',
    mardi: 'SERVICE',
    mercredi: 'SERVICE',
    jeudi: 'SERVICE',
  };

  const octNormal = buildStandard08h16hActivity(31, daysColumns);

  const staffBox: StaffEntity[] = [
    // 1. PERSONNEL MÉDICAL (6 Médecins)
    {
      id: 1,
      fullName: 'Medjadi Mohsine',
      category: 'medical',
      rolePortrait: 'Médecin Chef Rhumatologue',
      gradeLandscape: 'Médecin Chef Rhumatologue',
      obsPortrait: '08h-16h',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 1,
      landscapeOrder: 1,
      weeklySchedule: {
        dimanche: 'Service Biothérapie',
        lundi: 'DMO',
        mardi: 'Visite Générale',
        mercredi: 'Consultation\nE.P.S.P BenSmir',
        jeudi: 'Journée\nPédagogique',
      },
      dailyActivity: { ...octNormal },
    },
    {
      id: 2,
      fullName: 'Ouadah Souad',
      category: 'medical',
      rolePortrait: 'Médecin Principal en Rhumatologie',
      gradeLandscape: 'Médecin Principal en Rhumatologie',
      obsPortrait: '08h-16h',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 2,
      landscapeOrder: 2,
      weeklySchedule: {
        dimanche: 'Journée\nPédagogique',
        lundi: 'Consultation\nE.P.S.P Mers El Kebir',
        mardi: 'Visite Générale',
        mercredi: 'DMO',
        jeudi: 'Service Biothérapie',
      },
      dailyActivity: { ...octNormal },
    },
    {
      id: 3,
      fullName: 'Tlemsani Naziha',
      category: 'medical',
      rolePortrait: 'Médecin Généraliste Principal',
      gradeLandscape: 'Médecin Généraliste',
      obsPortrait: '08h-16h',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 3,
      landscapeOrder: 3,
      weeklySchedule: {
        dimanche: 'SERVICE',
        lundi: 'SERVICE',
        mardi: 'Consultation\nE.P.S.P BenSmir',
        mercredi: 'SERVICE',
        jeudi: 'SERVICE',
      },
      dailyActivity: { ...octNormal },
    },
    {
      id: 4,
      fullName: 'Boumazouzi Hind',
      category: 'medical',
      rolePortrait: 'Médecin Généraliste Principal',
      gradeLandscape: 'Médecin Généraliste',
      obsPortrait: '08h-16h',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 4,
      landscapeOrder: 4,
      weeklySchedule: {
        dimanche: 'SERVICE',
        lundi: 'SERVICE',
        mardi: 'Visite Générale',
        mercredi: 'SERVICE',
        jeudi: 'SERVICE',
      },
      dailyActivity: { ...octNormal },
    },
    {
      id: 5,
      fullName: 'Benrahal Yasmina',
      category: 'medical',
      rolePortrait: 'Médecin Généraliste',
      gradeLandscape: 'Médecin Généraliste',
      obsPortrait: '08h-16h',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 5,
      landscapeOrder: 5,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 6,
      fullName: 'Chouchelamane Soumia',
      category: 'medical',
      rolePortrait: 'Médecin Généraliste',
      gradeLandscape: 'Médecin Généraliste',
      obsPortrait: '08h-16h',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 6,
      landscapeOrder: 6,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },

    // 2. PERSONNEL PARAMÉDICAL 08h-16h (10 Agents)
    {
      id: 7,
      fullName: 'Kerarma Djelloul',
      category: 'paramedical_day',
      rolePortrait: 'I.SSP Surveillant Médical',
      gradeLandscape: 'I.SSP Surveillant Médical',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 1,
      landscapeOrder: 1,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 8,
      fullName: 'Meddah Fadela',
      category: 'paramedical_day',
      rolePortrait: 'Psychologue',
      gradeLandscape: 'Psychologue',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 2,
      landscapeOrder: 2,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 9,
      fullName: 'Behloul Zahra',
      category: 'paramedical_day',
      rolePortrait: 'Administrateur',
      gradeLandscape: 'Administrateur',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 3,
      landscapeOrder: 3,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 10,
      fullName: 'Baoud Kholoud',
      category: 'paramedical_day',
      rolePortrait: 'Agent de bureau',
      gradeLandscape: 'Agent de bureau',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 5,
      landscapeOrder: 4,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 11,
      fullName: 'Zalegh Fatima',
      category: 'paramedical_day',
      rolePortrait: 'Agent de bureau',
      gradeLandscape: 'Agent de bureau',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 4,
      landscapeOrder: 5,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 12,
      fullName: 'Naamoun Sarra',
      category: 'paramedical_day',
      rolePortrait: 'Chargée de pharmacie',
      gradeLandscape: 'Chargée de pharmacie',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 6,
      landscapeOrder: 6,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 13,
      fullName: 'Djaziri Cherifa',
      category: 'paramedical_day',
      rolePortrait: 'Chargé de pharmacie',
      gradeLandscape: 'Chargé de pharmacie',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 9,
      landscapeOrder: 7,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 14,
      fullName: 'Rahmani Ibtissem',
      category: 'paramedical_day',
      rolePortrait: 'ATS principal',
      gradeLandscape: 'ATS principal',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 7,
      landscapeOrder: 8,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 15,
      fullName: 'Kassab Hichem',
      category: 'paramedical_day',
      rolePortrait: 'ATS principal',
      gradeLandscape: 'ATS principal',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 8,
      landscapeOrder: 9,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },
    {
      id: 16,
      fullName: 'Hellal Merouane',
      category: 'paramedical_day',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '08h-16h',
      teamGroup: '',
      portraitOrder: 10,
      landscapeOrder: 10,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: { ...octNormal },
    },

    // 3. PARAMÉDICAL GARDE 16h (16 Agents, Groupes A, B, C, D, E)
    // Groupe A
    {
      id: 17,
      fullName: 'Bakhouche Sarra',
      category: 'paramedical_guard',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'A',
      portraitOrder: 1,
      landscapeOrder: 1,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('A', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 18,
      fullName: 'Behloul Sihem',
      category: 'paramedical_guard',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'A',
      portraitOrder: 2,
      landscapeOrder: 2,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('A', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 19,
      fullName: 'Bouabida Ikram',
      category: 'paramedical_guard',
      rolePortrait: 'ATS principal',
      gradeLandscape: 'ATS principal',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'A',
      portraitOrder: 3,
      landscapeOrder: 3,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('A', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 20,
      fullName: 'Ben Kara Ahmed',
      category: 'paramedical_guard',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'A',
      portraitOrder: 4,
      landscapeOrder: 4,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('A', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },

    // Groupe B
    {
      id: 21,
      fullName: 'Kadri Karima',
      category: 'paramedical_guard',
      rolePortrait: 'ATS principal',
      gradeLandscape: 'ATS principal',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'B',
      portraitOrder: 5,
      landscapeOrder: 5,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('B', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 22,
      fullName: 'Hiadsi Souad',
      category: 'paramedical_guard',
      rolePortrait: 'ATS principal',
      gradeLandscape: 'ATS principal',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'B',
      portraitOrder: 6,
      landscapeOrder: 6,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('B', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 23,
      fullName: 'Belhadj kacem fatima',
      category: 'paramedical_guard',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'B',
      portraitOrder: 7,
      landscapeOrder: 7,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('B', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },

    // Groupe C
    {
      id: 24,
      fullName: 'Chaabane Abdelhamid',
      category: 'paramedical_guard',
      rolePortrait: 'infirmier major',
      gradeLandscape: 'infirmier major',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'C',
      portraitOrder: 8,
      landscapeOrder: 8,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('C', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 25,
      fullName: 'Mahdjoubi Sami',
      category: 'paramedical_guard',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'C',
      portraitOrder: 9,
      landscapeOrder: 9,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('C', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 26,
      fullName: 'Belarbi Mohamed',
      category: 'paramedical_guard',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'C',
      portraitOrder: 10,
      landscapeOrder: 10,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('C', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 27,
      fullName: 'Bouderouez Fatiha',
      category: 'paramedical_guard',
      rolePortrait: 'IDE',
      gradeLandscape: 'IDE',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'C',
      portraitOrder: 11,
      landscapeOrder: 11,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('C', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },

    // Groupe D
    {
      id: 28,
      fullName: 'Hamdi Souad',
      category: 'paramedical_guard',
      rolePortrait: 'IDE',
      gradeLandscape: 'IDE',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'D',
      portraitOrder: 12,
      landscapeOrder: 12,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('D', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },
    {
      id: 29,
      fullName: 'Moussa Hadjar',
      category: 'paramedical_guard',
      rolePortrait: 'ATS principal',
      gradeLandscape: 'ATS principal',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'D',
      portraitOrder: 13,
      landscapeOrder: 13,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('D', ['A', 'D', 'B', 'E', 'C'], 0, 31),
    },

    // Groupe E
    {
      id: 30,
      fullName: 'Guerle Mohamed Yacine',
      category: 'paramedical_guard',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'E',
      portraitOrder: 16,
      landscapeOrder: 14,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('E', ['A', 'D', 'B', 'E', 'C'], 0, 31, false),
    },
    {
      id: 31,
      fullName: 'Isselma Mohamed Nabi',
      category: 'paramedical_guard',
      rolePortrait: 'ATS',
      gradeLandscape: 'ATS',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'E',
      portraitOrder: 15,
      landscapeOrder: 15,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('E', ['A', 'D', 'B', 'E', 'C'], 0, 31, false),
    },
    {
      id: 32,
      fullName: 'Bouaziz Nacer',
      category: 'paramedical_guard',
      rolePortrait: 'ATS principal',
      gradeLandscape: 'ATS principal',
      obsPortrait: '',
      horaireBlock: '16h',
      teamGroup: 'E',
      portraitOrder: 14,
      landscapeOrder: 16,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildContinuousGuard16hActivity('E', ['A', 'D', 'B', 'E', 'C'], 0, 31, true),
    },

    // 4. AGENTS D'HYGIÈNE 12h (2 Agents)
    {
      id: 33,
      fullName: 'Mohand Fatiha',
      category: 'hygiene',
      rolePortrait: "Agent d'hygiène",
      gradeLandscape: "Agent d'hygiène",
      obsPortrait: '',
      horaireBlock: '12h',
      teamGroup: '',
      portraitOrder: 1,
      landscapeOrder: 1,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildHygiene12hActivity(false, 31),
    },
    {
      id: 34,
      fullName: 'Touati Fatima',
      category: 'hygiene',
      rolePortrait: "Agent d'hygiène",
      gradeLandscape: "Agent d'hygiène",
      obsPortrait: '',
      horaireBlock: '12h',
      teamGroup: '',
      portraitOrder: 2,
      landscapeOrder: 2,
      weeklySchedule: { ...emptyWeekly },
      dailyActivity: buildHygiene12hActivity(true, 31),
    },
  ];

  return {
    version: 7,
    updatedAt: new Date().toISOString(),
    config,
    staffBox,
  };
}

export function createInitialSeedSnapshot(): ObjectBoxDatabaseSnapshot {
  return createOctober2026Snapshot();
}

/**
 * Paginated Query Builder matching ObjectBox best practices:
 * Uses lazy filter evaluation with .offset() and .limit() and indexed property sorting.
 */
export class ObjectBoxQueryBuilder<T> {
  private items: T[];
  private predicate?: (item: T) => boolean;
  private comparator?: (a: T, b: T) => number;

  constructor(items: T[]) {
    this.items = items;
  }

  where(predicate: (item: T) => boolean): this {
    this.predicate = predicate;
    return this;
  }

  orderBy(comparator: (a: T, b: T) => number): this {
    this.comparator = comparator;
    return this;
  }

  find(options?: { offset?: number; limit?: number }): { results: T[]; totalCount: number } {
    let filtered = this.predicate ? this.items.filter(this.predicate) : [...this.items];
    if (this.comparator) {
      filtered.sort(this.comparator);
    }
    const totalCount = filtered.length;
    const offset = Math.max(0, options?.offset ?? 0);
    const limit = options?.limit !== undefined ? Math.max(1, options.limit) : totalCount;
    return {
      results: filtered.slice(offset, offset + limit),
      totalCount,
    };
  }
}

export function getGradeRank(roleOrGrade: string = '', category: StaffCategory): number {
  const s = roleOrGrade.toLowerCase();
  if (category === 'medical') {
    if (s.includes('chef')) return 1;
    if (s.includes('prof') || s.includes('maître') || s.includes('docent')) return 2;
    if (s.includes('spécialiste') || s.includes('praticien')) return 3;
    if (s.includes('résident')) return 4;
    if (s.includes('généraliste')) return 5;
    return 6;
  }
  // Paramedical & hygiene
  if (s.includes('surveillant') || s.includes('cadre') || s.includes('chef')) return 1;
  if (s.includes('isp') || s.includes('spécialisé') || s.includes('sage-femme')) return 2;
  if (s.includes('ide') || s.includes('diplômé')) return 3;
  if (s.includes('ats') || s.includes('aide-soignant') || s.includes('aide soignant')) return 4;
  if (s.includes('hygiène') || s.includes('agent')) return 5;
  return 6;
}

export class ObjectBoxLocalStore {
  private snapshot: ObjectBoxDatabaseSnapshot;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.snapshot = this.loadFromStorage();
    this.ensureCurrentMonthActive();
  }

  private loadFromStorage(): ObjectBoxDatabaseSnapshot {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ObjectBoxDatabaseSnapshot;
        if (parsed && parsed.config && Array.isArray(parsed.staffBox)) {
          // If stored version is older than 7, refresh to October 2026 official PDF baseline
          if (!parsed.version || parsed.version < 7) {
            const seed = createOctober2026Snapshot();
            this.persistAsync(seed);
            return seed;
          }

          // Normalize BenSmir and Mers El Kebir in weekly schedules per requirements
          let hasNormalized = false;
          parsed.staffBox.forEach((staff) => {
            if (staff.weeklySchedule) {
              const days = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi'] as const;
              days.forEach((d) => {
                if (typeof staff.weeklySchedule[d] === 'string') {
                  const val = staff.weeklySchedule[d];
                  if (
                    /Consultation.*Ben\s*Smir/i.test(val) ||
                    /Consultation.*BenSmir/i.test(val) ||
                    (/BenSmir/i.test(val) && /E\.?P\.?S\.?P/i.test(val))
                  ) {
                    if (staff.weeklySchedule[d] !== 'Consultation\nE.P.S.P BenSmir') {
                      staff.weeklySchedule[d] = 'Consultation\nE.P.S.P BenSmir';
                      hasNormalized = true;
                    }
                  } else if (
                    /Consultation.*Mers\s*El\s*Kebir/i.test(val) ||
                    (/Mers\s*El\s*Kebir/i.test(val) && /E\.?P\.?S\.?P/i.test(val))
                  ) {
                    if (staff.weeklySchedule[d] !== 'Consultation\nE.P.S.P Mers El Kebir') {
                      staff.weeklySchedule[d] = 'Consultation\nE.P.S.P Mers El Kebir';
                      hasNormalized = true;
                    }
                  }
                }
              });
            }
            // Ensure gradeLandscape has no newlines
            if (staff.gradeLandscape && /\r?\n/.test(staff.gradeLandscape)) {
              staff.gradeLandscape = staff.gradeLandscape.replace(/\r?\n+/g, ' ').trim();
              hasNormalized = true;
            }
            // Preserve explicit Octobre 2026 baseline behavior only when no persisted leave record exists
            if (
              staff.fullName.toLowerCase().includes('bakhouche') &&
              parsed.config?.guardMonthName?.includes('Octobre') &&
              !(parsed.config?.staffLeaves || []).some(
                (l) => l.staffId === staff.id && l.startDate <= '2026-10-31' && l.endDate >= '2026-10-01'
              )
            ) {
              delete staff.maternityLeave;
              staff.obsPortrait = '';
            }
          });

          // Assurer qu'aucun préfixe N.B. n'est doublé dans la config stockée
          if (parsed.config) {
            if (parsed.config.nbNotice) {
              const cleanedNb = cleanNoteText(parsed.config.nbNotice);
              if (cleanedNb !== parsed.config.nbNotice) {
                parsed.config.nbNotice = cleanedNb;
                hasNormalized = true;
              }
            }
            if (parsed.config.documentNotes && Array.isArray(parsed.config.documentNotes)) {
              const seenNotes = new Set<string>();
              const dedupedNotes: DocumentNoteItem[] = [];
              parsed.config.documentNotes.forEach((n) => {
                const cleanedText = cleanNoteText(n.text, n.prefix);
                const key = `${(n.prefix || '').trim().toLowerCase()}:::${cleanedText.toLowerCase()}`;
                if (!seenNotes.has(key) && cleanedText) {
                  seenNotes.add(key);
                  if (cleanedText !== n.text) {
                    hasNormalized = true;
                  }
                  dedupedNotes.push({ ...n, text: cleanedText });
                } else {
                  hasNormalized = true;
                }
              });
              parsed.config.documentNotes = dedupedNotes;
            }
          }

          if (hasNormalized) {
            this.persistAsync(parsed);
          }
          return parsed;
        }
      }
    } catch {
      // Fallback to seed snapshot
    }
    const seed = createInitialSeedSnapshot();
    this.persistAsync(seed);
    return seed;
  }

  private persistAsync(snap: ObjectBoxDatabaseSnapshot): void {
    queueMicrotask(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
      } catch {
        // Ignore quota errors in sandboxes
      }
      this.updateActiveMonthInHistorySilently(snap);
    });
  }

  private notify(): void {
    this.snapshot = {
      ...this.snapshot,
      updatedAt: new Date().toISOString(),
    };
    this.persistAsync(this.snapshot);
    this.listeners.forEach((fn) => fn());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSnapshot(): ObjectBoxDatabaseSnapshot {
    return this.snapshot;
  }

  getConfig(): HospitalDocumentConfig {
    return this.snapshot.config;
  }

  updateConfig(partial: Partial<HospitalDocumentConfig>): void {
    this.snapshot.config = {
      ...this.snapshot.config,
      ...partial,
    };
    this.notify();
  }

  toggleModificatif(enable?: boolean): void {
    const nextVal = enable !== undefined ? enable : !this.snapshot.config.isModificatif;
    this.updateConfig({ isModificatif: nextVal });
  }

  queryStaff(): ObjectBoxQueryBuilder<StaffEntity> {
    return new ObjectBoxQueryBuilder<StaffEntity>(this.snapshot.staffBox);
  }

  putStaff(entity: Omit<StaffEntity, 'id'> & { id?: number }): StaffEntity {
    if (entity.id && entity.id > 0) {
      const idx = this.snapshot.staffBox.findIndex((s) => s.id === entity.id);
      if (idx !== -1) {
        const updated: StaffEntity = { ...(entity as StaffEntity) };
        const nextBox = [...this.snapshot.staffBox];
        nextBox[idx] = updated;
        this.snapshot.staffBox = nextBox;
        this.notify();
        return updated;
      }
    }
    const maxId = this.snapshot.staffBox.reduce((max, item) => Math.max(max, item.id), 0);
    const created: StaffEntity = {
      ...(entity as Omit<StaffEntity, 'id'>),
      id: maxId + 1,
    };
    this.snapshot.staffBox = [...this.snapshot.staffBox, created];
    this.notify();
    return created;
  }

  restoreStaffList(staffList: StaffEntity[]): void {
    this.snapshot = {
      ...this.snapshot,
      staffBox: staffList.map((s) => ({ ...s })),
    };
    this.notify();
  }

  updateStaffField<K extends keyof StaffEntity>(id: number, field: K, value: StaffEntity[K]): void {
    const idx = this.snapshot.staffBox.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const nextBox = [...this.snapshot.staffBox];
    nextBox[idx] = {
      ...nextBox[idx],
      [field]: value,
    };
    this.snapshot.staffBox = nextBox;
    this.notify();
  }

  updateStaffDayCell(id: number, day: number, code: string): void {
    const idx = this.snapshot.staffBox.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const nextBox = [...this.snapshot.staffBox];
    nextBox[idx] = {
      ...nextBox[idx],
      dailyActivity: {
        ...nextBox[idx].dailyActivity,
        [day]: code,
      },
    };
    this.snapshot.staffBox = nextBox;
    this.notify();
  }

  setMaternityLeave(
    staffId: number,
    startDay: number,
    endDay: number,
    datesText: string,
    label = 'Congé de Maternité'
  ): void {
    const idx = this.snapshot.staffBox.findIndex((s) => s.id === staffId);
    if (idx === -1) return;
    const staff = this.snapshot.staffBox[idx];
    const currentMonth = parseCurrentMonthYear(this.snapshot.config.guardMonthName);

    const nextActivity = { ...staff.dailyActivity };
    for (let d = startDay; d <= endDay; d++) {
      nextActivity[d] = label;
    }

    const obsString = formatObsLeaveMention('MAT', label, datesText);
    const parsedRange = parseFrenchDateRangeFromText(datesText);
    const fallbackStartDate = `${currentMonth.year}-${String(currentMonth.monthIndex + 1).padStart(2, '0')}-${String(Math.max(1, startDay)).padStart(2, '0')}`;
    const fallbackEndDate = `${currentMonth.year}-${String(currentMonth.monthIndex + 1).padStart(2, '0')}-${String(Math.max(startDay, endDay)).padStart(2, '0')}`;
    const startDate = parsedRange?.startDate || fallbackStartDate;
    const endDate = parsedRange?.endDate || fallbackEndDate;
    const durationDays = Math.max(
      1,
      Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86400000) + 1
    );

    const updated: StaffEntity = {
      ...staff,
      obsPortrait: obsString,
      maternityLeave: {
        startDay,
        endDay,
        label,
        datesText,
      },
      dailyActivity: nextActivity,
    };

    const nextBox = [...this.snapshot.staffBox];
    nextBox[idx] = updated;
    this.snapshot.staffBox = nextBox;

    // Persister également en tant que StaffLeaveRecord pour survie aux rotations et changements de mois
    this.saveStaffLeaveRecord({
      staffId,
      staffName: staff.fullName,
      category: staff.category,
      leaveCode: label || 'Congé de Maternité',
      leaveLabel: label || 'Congé de Maternité',
      startDate,
      endDate,
      durationDays,
      isMergedSpan: true,
      datesText,
    });
  }

  removeMaternityLeave(staffId: number): void {
    const idx = this.snapshot.staffBox.findIndex((s) => s.id === staffId);
    if (idx === -1) return;
    const staff = this.snapshot.staffBox[idx];

    const nextActivity = { ...staff.dailyActivity };
    if (staff.maternityLeave) {
      for (let d = staff.maternityLeave.startDay; d <= staff.maternityLeave.endDay; d++) {
        nextActivity[d] = staff.horaireBlock === '08h-16h' ? 'N' : 'RE';
      }
    }

    // Supprimer les enregistrements maternité associés
    const allLeaves = this.getAllStaffLeaves();
    const matIds = new Set(
      allLeaves
        .filter(
          (l) =>
            (l.staffId === staffId || (l.staffName && normalizeStaffKey(l.staffName) === normalizeStaffKey(staff.fullName))) &&
            (l.isMergedSpan || /maternit/i.test(l.leaveLabel || '') || /maternit/i.test(l.leaveCode || '') || l.leaveCode === 'MAT' || l.leaveCode === 'M')
        )
        .map((l) => l.id)
    );
    if (matIds.size > 0) {
      this.markLeavesDeleted(Array.from(matIds));
      const remaining = allLeaves.filter((l) => !matIds.has(l.id));
      this.saveGlobalLeavesList(remaining);
      this.snapshot.config = {
        ...this.snapshot.config,
        staffLeaves: remaining,
      };
    }

    const updated: StaffEntity = {
      ...staff,
      obsPortrait: '',
      maternityLeave: undefined,
      leaves: (staff.leaves || []).filter((l) => !matIds.has(l.id)),
      dailyActivity: nextActivity,
    };

    const nextBox = [...this.snapshot.staffBox];
    nextBox[idx] = updated;
    this.snapshot.staffBox = nextBox;
    this.notify();
  }

  updateDoctorWeeklyCell(id: number, dayKey: keyof DoctorWeeklySchedule, value: string): void {
    const idx = this.snapshot.staffBox.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const nextBox = [...this.snapshot.staffBox];
    nextBox[idx] = {
      ...nextBox[idx],
      weeklySchedule: {
        ...nextBox[idx].weeklySchedule,
        [dayKey]: value,
      },
    };
    this.snapshot.staffBox = nextBox;
    this.notify();
  }

  removeStaff(id: number): void {
    this.snapshot.staffBox = this.snapshot.staffBox.filter((s) => s.id !== id);
    this.notify();
  }

  reorderStaffCategory(orderedIds: number[], target: 'both' | 'portrait' | 'landscape' = 'both'): void {
    const idToOrder = new Map<number, number>();
    orderedIds.forEach((id, idx) => {
      idToOrder.set(id, idx + 1);
    });
    const nextBox = this.snapshot.staffBox.map((s) => {
      if (idToOrder.has(s.id)) {
        const orderNum = idToOrder.get(s.id)!;
        return {
          ...s,
          portraitOrder: target === 'landscape' ? s.portraitOrder : orderNum,
          landscapeOrder: target === 'portrait' ? s.landscapeOrder : orderNum,
        };
      }
      return s;
    });
    this.snapshot.staffBox = nextBox;
    this.notify();
  }

  sortStaffByCategory(
    category: StaffCategory,
    criteria: 'team' | 'name' | 'grade',
    direction: 'asc' | 'desc' = 'asc',
    target: 'both' | 'portrait' | 'landscape' = 'both'
  ): void {
    const items = this.snapshot.staffBox.filter((s) => s.category === category);
    if (items.length <= 1) return;

    const sorted = [...items].sort((a, b) => {
      let cmp = 0;
      if (criteria === 'team') {
        const teamA = (a.teamGroup || '').trim();
        const teamB = (b.teamGroup || '').trim();
        if (teamA && !teamB) cmp = -1;
        else if (!teamA && teamB) cmp = 1;
        else if (teamA && teamB) {
          cmp = teamA.localeCompare(teamB, 'fr');
        }
        if (cmp === 0) {
          const rankA = getGradeRank(a.gradeLandscape || a.rolePortrait, a.category);
          const rankB = getGradeRank(b.gradeLandscape || b.rolePortrait, b.category);
          cmp = rankA - rankB || a.fullName.localeCompare(b.fullName, 'fr');
        }
      } else if (criteria === 'name') {
        cmp = a.fullName.localeCompare(b.fullName, 'fr', { sensitivity: 'base' });
      } else if (criteria === 'grade') {
        const rankA = getGradeRank(a.gradeLandscape || a.rolePortrait, a.category);
        const rankB = getGradeRank(b.gradeLandscape || b.rolePortrait, b.category);
        cmp = rankA - rankB;
        if (cmp === 0) {
          const titleA = (a.gradeLandscape || a.rolePortrait || '').trim();
          const titleB = (b.gradeLandscape || b.rolePortrait || '').trim();
          cmp = titleA.localeCompare(titleB, 'fr') || a.fullName.localeCompare(b.fullName, 'fr');
        }
      }
      return direction === 'desc' ? -cmp : cmp;
    });

    const orderedIds = sorted.map((s) => s.id);
    this.reorderStaffCategory(orderedIds, target);
  }

  moveStaffItem(
    category: StaffCategory,
    sourceId: number,
    targetId: number,
    target: 'both' | 'portrait' | 'landscape' = 'both'
  ): void {
    if (sourceId === targetId) return;
    const currentList = this.snapshot.staffBox
      .filter((s) => s.category === category)
      .sort((a, b) => (target === 'landscape' ? a.landscapeOrder - b.landscapeOrder : a.portraitOrder - b.portraitOrder) || a.id - b.id);

    const sourceIdx = currentList.findIndex((s) => s.id === sourceId);
    const targetIdx = currentList.findIndex((s) => s.id === targetId);
    if (sourceIdx === -1 || targetIdx === -1) return;

    const nextList = [...currentList];
    const [moved] = nextList.splice(sourceIdx, 1);
    nextList.splice(targetIdx, 0, moved);

    const orderedIds = nextList.map((s) => s.id);
    this.reorderStaffCategory(orderedIds, target);
  }

  updateStaffEntity(staff: StaffEntity): void {
    const idx = this.snapshot.staffBox.findIndex((s) => s.id === staff.id);
    if (idx === -1) return;
    const nextBox = [...this.snapshot.staffBox];
    nextBox[idx] = { ...staff };
    this.snapshot.staffBox = nextBox;
    this.notify();
  }

  addLeaveType(item: Omit<LeaveTypeItem, 'id'>): void {
    const existing = this.snapshot.config.leaveTypes ?? [...DEFAULT_LEAVE_TYPES];
    const newId = item.code.toLowerCase().replace(/[^a-z0-9]/g, '') || `leave_${Date.now()}`;
    const newItem: LeaveTypeItem = {
      ...item,
      id: newId,
    };
    const nextList = [...existing, newItem];
    this.snapshot.config = {
      ...this.snapshot.config,
      leaveTypes: nextList,
      legendItems: buildLegendFromLeaveTypes(nextList),
    };
    this.notify();
  }

  updateLeaveType(id: string, updates: Partial<LeaveTypeItem>): void {
    const existing = this.snapshot.config.leaveTypes ?? [...DEFAULT_LEAVE_TYPES];
    const nextList = existing.map((lt) => (lt.id === id ? { ...lt, ...updates } : lt));
    this.snapshot.config = {
      ...this.snapshot.config,
      leaveTypes: nextList,
      legendItems: buildLegendFromLeaveTypes(nextList),
    };
    this.notify();
  }

  deleteLeaveType(id: string): void {
    const existing = this.snapshot.config.leaveTypes ?? [...DEFAULT_LEAVE_TYPES];
    const nextList = existing.filter((lt) => lt.id !== id);
    this.snapshot.config = {
      ...this.snapshot.config,
      leaveTypes: nextList,
      legendItems: buildLegendFromLeaveTypes(nextList),
    };
    this.notify();
  }

  toggleTableModificatif(tableKey: TableModificatifKey): void {
    const current = isTableModificatif(this.snapshot.config, tableKey);
    this.updateConfig({
      modificatifOverrides: {
        ...(this.snapshot.config.modificatifOverrides || {}),
        [tableKey]: !current,
      },
    });
  }

  setAllTablesModificatif(enabled: boolean): void {
    this.updateConfig({
      isModificatif: enabled,
      modificatifOverrides: {
        pdf1Page1: enabled,
        pdf1Page2: enabled,
        pdf1Page3: enabled,
        pdf2Page1: enabled,
        pdf2Page2: enabled,
        pdf2Page3: enabled,
        pdf2Page5: enabled,
      },
    });
  }

  applyContinuousGuardRotation(
    rotationOrder: string[] = DEFAULT_GUARD_ROTATION_ORDER,
    cumulativeOffsetDays = 0,
    daysInMonth = 31,
    includeBouazizOverride = true,
    periodRange?: { startDay: number; endDay: number } | null,
    customOverrides?: Record<string, Record<number, string>>,
    repeatCycleAcrossMonth = true,
    targetMonthName?: string
  ): void {
    const leaveTypes = this.snapshot.config.leaveTypes;
    const nextStaff = this.snapshot.staffBox.map((staff) => {
      if (staff.category !== 'paramedical_guard' || !staff.teamGroup) {
        return staff;
      }

      // Préserver tous les congés actifs (maternité + C/CA/CM/MAT/REC/etc.)
      const matSpan = getStaffMaternitySpan(staff, this.snapshot.config.daysColumns);

      const isBouaziz = staff.fullName.toLowerCase().includes('bouaziz');
      const shouldApplyBouazizOverride = includeBouazizOverride && isBouaziz;

      const teamActivity = buildContinuousGuard16hActivity(
        staff.teamGroup,
        rotationOrder,
        cumulativeOffsetDays,
        daysInMonth,
        shouldApplyBouazizOverride
      );

      const newActivity = { ...staff.dailyActivity };
      const start = periodRange ? periodRange.startDay : 1;
      const end = periodRange ? periodRange.endDay : daysInMonth;

      const isProtectedLeaveDay = (d: number): boolean => {
        if (matSpan && d >= matSpan.startDay && d <= matSpan.endDay) return true;
        return isLeaveShiftValue(staff.dailyActivity?.[d], leaveTypes);
      };

      for (let d = start; d <= end; d++) {
        if (matSpan && d >= matSpan.startDay && d <= matSpan.endDay) {
          newActivity[d] = matSpan.label || 'Congé de Maternité';
          continue;
        }
        if (isLeaveShiftValue(staff.dailyActivity?.[d], leaveTypes)) {
          newActivity[d] = staff.dailyActivity[d];
          continue;
        }
        if (teamActivity[d]) {
          newActivity[d] = teamActivity[d];
        }
      }

      // Application des modifications manuelles de cellules issues de l'aperçu du roulement (cycle 10 jours)
      const teamEdits = customOverrides?.[staff.teamGroup];
      if (teamEdits) {
        Object.entries(teamEdits).forEach(([dayStr, shift]) => {
          const dayNum = Number(dayStr);
          if (!dayNum || isNaN(dayNum)) return;

          if (periodRange) {
            if (dayNum >= periodRange.startDay && dayNum <= periodRange.endDay) {
              if (!isProtectedLeaveDay(dayNum)) {
                newActivity[dayNum] = shift;
              }
            }
          } else if (repeatCycleAcrossMonth && dayNum <= 10) {
            // Répète sur l'ensemble des cycles de 10 jours du mois (d, d+10, d+20, d+30) pour le PDF
            for (let d = dayNum; d <= daysInMonth; d += 10) {
              if (!isProtectedLeaveDay(d)) {
                newActivity[d] = shift;
              }
            }
          } else {
            if (dayNum <= daysInMonth) {
              if (!isProtectedLeaveDay(dayNum)) {
                newActivity[dayNum] = shift;
              }
            }
          }
        });
      }

      return {
        ...staff,
        dailyActivity: newActivity,
      };
    });

    const updatedConfig: HospitalDocumentConfig = {
      ...this.snapshot.config,
      guardRotationOrder: rotationOrder,
      guardMonthOffsetDays: cumulativeOffsetDays,
    };

    if (targetMonthName && !this.snapshot.config.guardMonthName?.toLowerCase().includes(targetMonthName.toLowerCase())) {
      updatedConfig.guardMonthName = targetMonthName;
    }

    // Réappliquer systématiquement tous les congés persistés sur le mois après réorganisation de rotation
    const withLeaves = applyPersistedLeavesToSnapshot(
      {
        ...this.snapshot,
        config: updatedConfig,
        staffBox: nextStaff,
      },
      this.getAllStaffLeaves(),
      this.getDeletedLeaveIds()
    );

    this.snapshot = withLeaves;
    this.notify();
  }

  private getDeletedLeaveIds(): Set<string> {
    try {
      const raw = localStorage.getItem('eh_ain_el_turck_deleted_leaves_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return new Set(parsed);
      }
    } catch {
      // ignore
    }
    return new Set();
  }

  private markLeavesDeleted(ids: string[]): void {
    if (ids.length === 0) return;
    const current = this.getDeletedLeaveIds();
    ids.forEach((id) => current.add(id));
    try {
      localStorage.setItem('eh_ain_el_turck_deleted_leaves_v1', JSON.stringify(Array.from(current)));
    } catch {
      // ignore
    }
  }

  private unmarkLeaveDeleted(id: string): void {
    const current = this.getDeletedLeaveIds();
    if (current.delete(id)) {
      try {
        localStorage.setItem('eh_ain_el_turck_deleted_leaves_v1', JSON.stringify(Array.from(current)));
      } catch {
        // ignore
      }
    }
  }

  private saveGlobalLeavesList(leaves: StaffLeaveRecord[]): void {
    try {
      localStorage.setItem('eh_ain_el_turck_global_leaves_v1', JSON.stringify(leaves));
    } catch {
      // ignore
    }
  }

  /**
   * Récupère tous les congés enregistrés dans l'application (config, stockage global, fiches agents et historique multi-mois)
   */
  getAllStaffLeaves(): StaffLeaveRecord[] {
    const deletedIds = this.getDeletedLeaveIds();
    const collected: StaffLeaveRecord[] = [];

    try {
      const raw = localStorage.getItem('eh_ain_el_turck_global_leaves_v1');
      if (raw) {
        const stored = JSON.parse(raw) as StaffLeaveRecord[];
        if (Array.isArray(stored)) collected.push(...stored);
      }
    } catch {
      // ignore
    }

    if (Array.isArray(this.snapshot.config.staffLeaves)) {
      collected.push(...this.snapshot.config.staffLeaves);
    }

    for (const s of this.snapshot.staffBox || []) {
      if (Array.isArray(s.leaves)) collected.push(...s.leaves);
    }

    for (const h of this.getMonthHistory()) {
      if (Array.isArray(h.config?.staffLeaves)) {
        collected.push(...h.config.staffLeaves);
      }
      for (const s of h.staffBox || []) {
        if (Array.isArray(s.leaves)) collected.push(...s.leaves);
      }
    }

    return deduplicateLeaveRecords(collected, deletedIds);
  }

  /**
   * Fusionne des congés externes (ex: récupérés depuis Supabase ou d'autres snapshots)
   * et les applique immédiatement au mois actif.
   */
  mergeExternalStaffLeaves(externalLeaves: StaffLeaveRecord[]): void {
    if (!Array.isArray(externalLeaves) || externalLeaves.length === 0) return;
    const deletedIds = this.getDeletedLeaveIds();
    const merged = deduplicateLeaveRecords([...this.getAllStaffLeaves(), ...externalLeaves], deletedIds);
    this.saveGlobalLeavesList(merged);
    this.snapshot = applyPersistedLeavesToSnapshot(this.snapshot, merged, deletedIds);
    this.notify();
  }

  /**
   * Réapplique tous les congés persistés sur le mois actuellement affiché.
   */
  applyPersistedLeavesToActiveMonth(): void {
    const deletedIds = this.getDeletedLeaveIds();
    const allLeaves = this.getAllStaffLeaves();
    this.snapshot = applyPersistedLeavesToSnapshot(this.snapshot, allLeaves, deletedIds);
    this.persistAsync(this.snapshot);
    this.notify();
  }

  /**
   * Récupère les congés enregistrés pour un agent spécifique ou tous les agents
   */
  getStaffLeaves(staffId?: number): StaffLeaveRecord[] {
    const all = this.getAllStaffLeaves();
    if (typeof staffId === 'number') {
      const target = this.snapshot.staffBox.find((s) => s.id === staffId);
      const targetKey = normalizeStaffKey(target?.fullName);
      return all.filter((l) => l.staffId === staffId || (targetKey && l.staffName && normalizeStaffKey(l.staffName) === targetKey));
    }
    return all;
  }

  /**
   * Enregistre un congé persistant défini de date à date ou date + nombre de jours.
   * L'applique automatiquement au mois actuellement affiché s'il y a intersection.
   */
  saveStaffLeaveRecord(leaveData: Omit<StaffLeaveRecord, 'id' | 'createdAt'>): StaffLeaveRecord {
    const id = `leave_${leaveData.staffId}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const record: StaffLeaveRecord = {
      ...leaveData,
      id,
      createdAt: new Date().toISOString(),
    };
    this.unmarkLeaveDeleted(id);

    const currentLeaves = this.getAllStaffLeaves();
    const existingIdx = currentLeaves.findIndex(
      (l) => l.staffId === record.staffId && l.startDate === record.startDate && l.endDate === record.endDate
    );
    let nextLeaves: StaffLeaveRecord[];
    if (existingIdx !== -1) {
      nextLeaves = [...currentLeaves];
      nextLeaves[existingIdx] = record;
    } else {
      nextLeaves = [record, ...currentLeaves];
    }

    this.saveGlobalLeavesList(nextLeaves);

    this.snapshot = applyPersistedLeavesToSnapshot(
      {
        ...this.snapshot,
        config: {
          ...this.snapshot.config,
          staffLeaves: nextLeaves,
        },
      },
      nextLeaves,
      this.getDeletedLeaveIds()
    );

    this.persistAsync(this.snapshot);
    this.notify();
    return record;
  }

  /**
   * Supprime un congé persistant par son identifiant unique
   */
  removeStaffLeaveRecord(leaveId: string): boolean {
    const currentLeaves = this.getAllStaffLeaves();
    const target = currentLeaves.find((l) => l.id === leaveId);
    if (!target) return false;

    this.markLeavesDeleted([leaveId]);
    const nextLeaves = currentLeaves.filter((l) => l.id !== leaveId);
    this.saveGlobalLeavesList(nextLeaves);

    this.snapshot = {
      ...this.snapshot,
      config: {
        ...this.snapshot.config,
        staffLeaves: nextLeaves,
      },
      staffBox: this.snapshot.staffBox.map((s) =>
        Array.isArray(s.leaves)
          ? { ...s, leaves: s.leaves.filter((l) => l.id !== leaveId) }
          : s
      ),
    };

    const currentMonth = parseCurrentMonthYear(this.snapshot.config.guardMonthName);
    const overlap = calculateMonthDateOverlap(target.startDate, target.endDate, currentMonth.year, currentMonth.monthIndex);
    if (overlap) {
      this.removeStaffLeave(target.staffId, overlap.startDay, overlap.endDay);
    } else {
      this.persistAsync(this.snapshot);
      this.notify();
    }
    return true;
  }

  assignStaffLeave(
    staffId: number,
    leaveCode: string,
    leaveLabel: string,
    startDay: number,
    endDay: number,
    isMergedSpan = false,
    datesText?: string,
    dateRange?: { startDate: string; endDate: string; durationDays: number }
  ): void {
    const currentMonth = parseCurrentMonthYear(this.snapshot.config.guardMonthName);
    const staff = this.snapshot.staffBox.find((s) => s.id === staffId);
    const sD = Math.min(startDay, endDay);
    const eD = Math.max(startDay, endDay);
    const startDate = dateRange?.startDate || `${currentMonth.year}-${String(currentMonth.monthIndex + 1).padStart(2, '0')}-${String(sD).padStart(2, '0')}`;
    const endDate = dateRange?.endDate || `${currentMonth.year}-${String(currentMonth.monthIndex + 1).padStart(2, '0')}-${String(eD).padStart(2, '0')}`;
    const durationDays = dateRange?.durationDays || (eD - sD + 1);

    this.saveStaffLeaveRecord({
      staffId,
      staffName: staff?.fullName,
      category: staff?.category,
      leaveCode,
      leaveLabel,
      startDate,
      endDate,
      durationDays,
      isMergedSpan,
      datesText: datesText || `du ${String(sD).padStart(2, '0')}/${String(currentMonth.monthIndex + 1).padStart(2, '0')}/${currentMonth.year} au ${String(eD).padStart(2, '0')}/${String(currentMonth.monthIndex + 1).padStart(2, '0')}/${currentMonth.year}`,
    });
  }

  removeStaffLeave(
    staffId: number,
    startDay: number,
    endDay: number,
    restoreDefaultShift?: string
  ): void {
    const nextStaff = this.snapshot.staffBox.map((staff) => {
      if (staff.id !== staffId) return staff;

      const newDaily = { ...staff.dailyActivity };
      for (let d = startDay; d <= endDay; d++) {
        if (restoreDefaultShift) {
          newDaily[d] = restoreDefaultShift;
        } else if (staff.category === 'paramedical_guard') {
          newDaily[d] = 'RE';
        } else if (staff.category === 'hygiene') {
          newDaily[d] = 'RE';
        } else {
          const isWeekend = this.snapshot.config.daysColumns.find((c) => c.day === d)?.isBlackColumn;
          newDaily[d] = isWeekend ? 'RE' : 'N';
        }
      }

      let maternityConfig = staff.maternityLeave;
      if (maternityConfig && maternityConfig.startDay >= startDay && maternityConfig.endDay <= endDay) {
        maternityConfig = undefined;
      }

      let obsPortrait = staff.obsPortrait;
      if (obsPortrait && (obsPortrait.includes('Congé') || obsPortrait.includes('CONGÉ') || obsPortrait.includes('Maternité'))) {
        obsPortrait = staff.horaireBlock || '08h-16h';
      }

      return {
        ...staff,
        dailyActivity: newDaily,
        maternityLeave: maternityConfig,
        obsPortrait,
      };
    });

    this.snapshot.staffBox = nextStaff;
    this.persistAsync(this.snapshot);
    this.notify();
  }

  resetToOriginalPdfs(): void {
    this.snapshot = createOctober2026Snapshot();
    this.persistAsync(this.snapshot);
    this.saveCurrentToHistory('Octobre 2026', false);
    this.notify();
  }

  loadOctoberPreset(): void {
    this.snapshot = createOctober2026Snapshot();
    this.persistAsync(this.snapshot);
    this.saveCurrentToHistory('Octobre 2026', false);
    this.notify();
  }

  private monthHistory: MonthHistoryItem[] = [];

  private loadHistoryFromStorage(): MonthHistoryItem[] {
    const STORAGE_HISTORY_KEY = 'eh_ain_el_turck_month_history_v3';
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    const seed = createOctober2026Snapshot();
    const initialItem: MonthHistoryItem = {
      id: 'month_2026_9_normal',
      name: 'Octobre 2026',
      year: 2026,
      monthIndex: 9,
      daysCount: 31,
      isModificatif: false,
      createdAt: new Date().toLocaleDateString('fr-FR'),
      updatedAt: new Date().toLocaleDateString('fr-FR'),
      config: seed.config,
      staffBox: seed.staffBox,
    };
    this.persistHistoryAsync([initialItem]);
    return [initialItem];
  }

  private persistHistoryAsync(items: MonthHistoryItem[]): void {
    this.monthHistory = items;
    queueMicrotask(() => {
      try {
        localStorage.setItem('eh_ain_el_turck_month_history_v3', JSON.stringify(items));
      } catch {
        // storage quota
      }
    });
  }

  getMonthHistory(): MonthHistoryItem[] {
    if (!this.monthHistory || this.monthHistory.length === 0) {
      this.monthHistory = this.loadHistoryFromStorage();
    }
    return [...this.monthHistory];
  }

  saveCurrentToHistory(customName?: string, isModificatifOverride?: boolean): MonthHistoryItem {
    const isModif =
      typeof isModificatifOverride === 'boolean'
        ? isModificatifOverride
        : !!this.snapshot.config.isModificatif;
    const baseMonthName = this.snapshot.config.guardMonthName || getCurrentCalendarMonthLabel();
    const finalName =
      customName ||
      (isModif && !baseMonthName.toLowerCase().includes('modificatif')
        ? `${baseMonthName} (Modificatif)`
        : baseMonthName);

    const yMatch = baseMonthName.match(/\d{4}/);
    const year = yMatch ? parseInt(yMatch[0], 10) : 2026;
    const mIdx = FRENCH_MONTH_NAMES.findIndex((m) =>
      baseMonthName.toLowerCase().includes(m.toLowerCase())
    );
    const monthIndex = mIdx !== -1 ? mIdx : 9;

    const record: MonthHistoryItem = {
      id: `month_${year}_${monthIndex}_${isModif ? 'modif' : 'normal'}`,
      name: finalName,
      year,
      monthIndex,
      daysCount: this.snapshot.config.daysColumns.length,
      isModificatif: isModif,
      createdAt:
        new Date().toLocaleDateString('fr-FR') +
        ' ' +
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      updatedAt:
        new Date().toLocaleDateString('fr-FR') +
        ' ' +
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      config: JSON.parse(JSON.stringify(this.snapshot.config)),
      staffBox: JSON.parse(JSON.stringify(this.snapshot.staffBox)),
    };

    const current = this.getMonthHistory();
    const existingIdx = current.findIndex(
      (h) => (h.id === record.id) || (h.year === year && h.monthIndex === monthIndex && h.isModificatif === isModif)
    );
    let next: MonthHistoryItem[];
    if (existingIdx !== -1) {
      next = [...current];
      next[existingIdx] = record;
    } else {
      next = [record, ...current];
    }
    this.persistHistoryAsync(next);
    return record;
  }

  /**
   * Sauvegarde silencieuse et automatique de toutes les modifications du mois actif dans l'historique
   */
  updateActiveMonthInHistorySilently(snap: ObjectBoxDatabaseSnapshot): void {
    if (!snap || !snap.config) return;
    const baseMonthName = snap.config.guardMonthName || getCurrentCalendarMonthLabel();
    const isModif = !!snap.config.isModificatif;
    const { year, monthIndex } = parseCurrentMonthYear(baseMonthName);
    const id = `month_${year}_${monthIndex}_${isModif ? 'modif' : 'normal'}`;

    const record: MonthHistoryItem = {
      id,
      name: baseMonthName,
      year,
      monthIndex,
      daysCount: snap.config.daysColumns ? snap.config.daysColumns.length : 31,
      isModificatif: isModif,
      createdAt: new Date().toLocaleDateString('fr-FR'),
      updatedAt:
        new Date().toLocaleDateString('fr-FR') +
        ' ' +
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      config: JSON.parse(JSON.stringify(snap.config)),
      staffBox: JSON.parse(JSON.stringify(snap.staffBox)),
    };

    const current = this.getMonthHistory();
    const existingIdx = current.findIndex(
      (h) => (h.id === id) || (h.year === year && h.monthIndex === monthIndex && h.isModificatif === isModif)
    );
    let next: MonthHistoryItem[];
    if (existingIdx !== -1) {
      next = [...current];
      next[existingIdx] = record;
    } else {
      next = [record, ...current];
    }
    this.persistHistoryAsync(next);
  }

  /**
   * Recherche un mois dans l'historique par année, index de mois et mode modificatif
   */
  findMonthInHistory(year: number, monthIndex: number, isModificatif?: boolean): MonthHistoryItem | undefined {
    const list = this.getMonthHistory();
    return list.find((h) => {
      if (h.year !== year || h.monthIndex !== monthIndex) return false;
      if (typeof isModificatif === 'boolean' && h.isModificatif !== isModificatif) return false;
      return true;
    });
  }

  /**
   * Ouvre un mois : s'il existe déjà dans l'historique, récupère l'intégralité des tableaux
   * (rotations, noms, ordres, cellules, notes, entêtes...). S'il n'existe pas encore, le crée
   * et l'enregistre immédiatement en local et prêt pour Supabase.
   */
  openOrCreateMonth(
    year: number,
    monthIndex: number,
    isModificatif = false
  ): { isExisting: boolean; monthName: string; recordId: string } {
    // 1. Sauvegarder immédiatement l'état complet du mois actuel
    this.updateActiveMonthInHistorySilently(this.snapshot);

    // 2. Vérifier si ce mois cible a déjà été ouvert et sauvegardé
    const existing = this.findMonthInHistory(year, monthIndex, isModificatif);
    if (existing) {
      this.loadMonthFromHistory(existing.id);
      return {
        isExisting: true,
        monthName: existing.name,
        recordId: existing.id,
      };
    }

    // 3. Nouveau mois : créer avec continuité perpétuelle des gardes et sauvegarder
    this.createNewMonth(year, monthIndex, isModificatif);
    const monthName = `${FRENCH_MONTH_NAMES[monthIndex]} ${year}${isModificatif ? ' (Modificatif)' : ''}`;
    return {
      isExisting: false,
      monthName,
      recordId: `month_${year}_${monthIndex}_${isModificatif ? 'modif' : 'normal'}`,
    };
  }

  /**
   * Garantit que le mois affiché correspond toujours au mois calendrier actuel réel.
   */
  ensureCurrentMonthActive(): { switched: boolean; monthName: string } {
    const currentCal = getCurrentCalendarMonth();
    const loadedCal = parseCurrentMonthYear(this.snapshot.config?.guardMonthName);
    if (loadedCal.year !== currentCal.year || loadedCal.monthIndex !== currentCal.monthIndex) {
      const res = this.openOrCreateMonth(currentCal.year, currentCal.monthIndex, false);
      return { switched: true, monthName: res.monthName };
    }
    this.snapshot = applyPersistedLeavesToSnapshot(
      this.snapshot,
      this.getAllStaffLeaves(),
      this.getDeletedLeaveIds()
    );
    this.persistAsync(this.snapshot);
    return {
      switched: false,
      monthName: this.snapshot.config?.guardMonthName || currentCal.monthLabel,
    };
  }

  /**
   * Marque ou démarque les jours fériés ('F') :
   * Appliqué comme 'F' pour le personnel médical et paramédical jour (08h-16h) sauf s'ils sont déjà en congé (C, CM, Maternité...),
   * et SAUF pour les équipes de garde (16h) et d'hygiène (12h) qui conservent leur roulement continu de garde.
   */
  setHolidays(days: number[], isHoliday: boolean): void {
    const updatedDaysColumns = this.snapshot.config.daysColumns.map((col) =>
      days.includes(col.day) ? { ...col, isHoliday } : col
    );
    const leaveCodes = ['C', 'CA', 'CM', 'MAT', 'REC', 'CSS', 'MIS', 'AT', 'AA', 'CP', 'Congé de Maternité'];

    const nextStaff = this.snapshot.staffBox.map((staff) => {
      // SAUF les équipes de garde et d'hygiène !
      if (staff.category === 'paramedical_guard' || staff.category === 'hygiene' || (staff.teamGroup && staff.teamGroup.trim() !== '')) {
        return staff;
      }

      // Personnel médical (08h-16h) et paramédical jour (08h-16h)
      const nextDaily = { ...staff.dailyActivity };
      for (const day of days) {
        const currentVal = (nextDaily[day] || '').trim();
        const col = updatedDaysColumns.find((c) => c.day === day);
        const isBlack = !!col?.isBlackColumn;

        if (isHoliday) {
          // Jour férié marqué comme F sauf si déjà en congé (C, CM, Maternité...)
          const isLeave =
            leaveCodes.includes(currentVal) ||
            /congé|maternité/i.test(currentVal) ||
            (staff.maternityLeave && day >= staff.maternityLeave.startDay && day <= staff.maternityLeave.endDay);
          if (!isLeave) {
            nextDaily[day] = 'F';
          }
        } else {
          // Si on retire le statut férié, F redevient N (ou RE pour les week-ends)
          if (currentVal === 'F') {
            nextDaily[day] = isBlack ? 'RE' : 'N';
          }
        }
      }

      return {
        ...staff,
        dailyActivity: nextDaily,
      };
    });

    this.snapshot = {
      ...this.snapshot,
      config: {
        ...this.snapshot.config,
        daysColumns: updatedDaysColumns,
      },
      staffBox: nextStaff,
    };
    this.notify();
  }

  clearAllHolidays(): void {
    const holidayDays = this.snapshot.config.daysColumns.filter((c) => c.isHoliday).map((c) => c.day);
    if (holidayDays.length > 0) {
      this.setHolidays(holidayDays, false);
    }
  }

  loadMonthFromHistory(id: string): boolean {
    const item = this.getMonthHistory().find((h) => h.id === id);
    if (!item) return false;
    const rawSnap: ObjectBoxDatabaseSnapshot = {
      version: 7,
      updatedAt: new Date().toISOString(),
      config: JSON.parse(JSON.stringify(item.config)),
      staffBox: JSON.parse(JSON.stringify(item.staffBox)),
    };
    this.snapshot = applyPersistedLeavesToSnapshot(
      rawSnap,
      this.getAllStaffLeaves(),
      this.getDeletedLeaveIds()
    );
    this.persistAsync(this.snapshot);
    this.notify();
    return true;
  }

  deleteMonthFromHistory(id: string): boolean {
    const current = this.getMonthHistory();
    if (current.length <= 1) return false;
    const updated = current.filter((h) => h.id !== id);
    this.persistHistoryAsync(updated);
    this.notify();
    return true;
  }

  duplicateMonthAsModificatif(id: string): MonthHistoryItem | null {
    const item = this.getMonthHistory().find((h) => h.id === id);
    if (!item) return null;
    const newConfig: HospitalDocumentConfig = {
      ...JSON.parse(JSON.stringify(item.config)),
      isModificatif: true,
      modificatifOverrides: {
        pdf1Page1: true,
        pdf1Page2: true,
        pdf1Page3: true,
        pdf2Page1: true,
        pdf2Page2: true,
        pdf2Page3: true,
        pdf2Page5: true,
      },
    };
    const modifRecord: MonthHistoryItem = {
      id: `month_${item.year}_${item.monthIndex}_modif_${Date.now()}`,
      name: `${item.name.replace(/\(Modificatif\)/i, '').trim()} (Modificatif)`,
      year: item.year,
      monthIndex: item.monthIndex,
      daysCount: item.daysCount,
      isModificatif: true,
      createdAt:
        new Date().toLocaleDateString('fr-FR') +
        ' ' +
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      updatedAt:
        new Date().toLocaleDateString('fr-FR') +
        ' ' +
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      config: newConfig,
      staffBox: JSON.parse(JSON.stringify(item.staffBox)),
    };
    const nextHistory = [modifRecord, ...this.getMonthHistory()];
    this.persistHistoryAsync(nextHistory);
    this.snapshot = {
      version: 7,
      updatedAt: new Date().toISOString(),
      config: newConfig,
      staffBox: JSON.parse(JSON.stringify(item.staffBox)),
    };
    this.persistAsync(this.snapshot);
    this.notify();
    return modifRecord;
  }

  /**
   * Crée un mois donné (ex: Novembre 2026, Décembre 2026, Janvier 2027...) en préservant
   * la continuité mathématique parfaite des gardes et du personnel à partir d'Octobre 2026.
   */
  createNewMonth(year: number, monthIndex: number, isModificatif = false): void {
    const monthName = `${FRENCH_MONTH_NAMES[monthIndex]} ${year}`;
    const daysColumns = buildDaysColumnsForMonth(year, monthIndex);
    const daysInMonth = daysColumns.length;

    // Calcul de la continuité à partir de la référence 1er Octobre 2026 (base offset 0)
    const baseTime = Date.UTC(2026, 9, 1);
    const targetFirstDayTime = Date.UTC(year, monthIndex, 1);
    const daysDiffFromBase = Math.round((targetFirstDayTime - baseTime) / 86400000);
    const cumulativeOffsetDays = daysDiffFromBase;

    const order = this.snapshot.config.guardRotationOrder || DEFAULT_GUARD_ROTATION_ORDER;

    const modifSuffix = isModificatif ? ' (Modificatif)' : '';

    const updatedConfig: HospitalDocumentConfig = {
      ...this.snapshot.config,
      guardMonthName: `${monthName}${modifSuffix}`,
      guardMonthOffsetDays: ((cumulativeOffsetDays % 5) + 5) % 5,
      daysColumns,
      pdf1Page1Title: `Planning des Médecins « Mois de ${monthName} »`,
      pdf1Page2Title: `La liste du personnel médical du mois de ${monthName}`,
      pdf1Page3Title: `Planning du Personnel Paramédical du Mois de ${monthName}`,
      pdf2Page1Title: `TABLEAU D'ACTIVITÉ DU MOIS DE ${monthName.toUpperCase()} | 08h–16h — Personnel Médical`,
      pdf2Page2Title: `TABLEAU D'ACTIVITÉ DU MOIS DE ${monthName.toUpperCase()} | 08h–16h`,
      pdf2Page3Title: `TABLEAU D'ACTIVITÉ DU MOIS DE ${monthName.toUpperCase()} 16h`,
      pdf2Page5Title: `TABLEAU D'ACTIVITÉ DU MOIS DE ${monthName.toUpperCase()} Agents d'Hygiène — 12h`,
      cityDateLandscape: `Fait à Aïn el Türck le : 01/${String(monthIndex + 1).padStart(2, '0')}/${year}`,
      cityDatePortrait: `fait à Aïn el Türck le : 01/${String(monthIndex + 1).padStart(2, '0')}/${year}`,
      isModificatif: isModificatif,
      modificatifOverrides: {
        pdf1Page1: isModificatif,
        pdf1Page2: isModificatif,
        pdf1Page3: isModificatif,
        pdf2Page1: isModificatif,
        pdf2Page2: isModificatif,
        pdf2Page3: isModificatif,
        pdf2Page5: isModificatif,
      },
    };

    const nextStaff = this.snapshot.staffBox.map((staff) => {
      // Paramedical Guard: rotation continue 16h
      if (staff.category === 'paramedical_guard' && staff.teamGroup) {
        const teamAct = buildContinuousGuard16hActivity(
          staff.teamGroup,
          order,
          cumulativeOffsetDays,
          daysInMonth,
          false
        );
        return {
          ...staff,
          dailyActivity: teamAct,
        };
      }
      // Medical & Paramedical Day (08h-16h)
      if (staff.category === 'medical' || staff.category === 'paramedical_day') {
        return {
          ...staff,
          dailyActivity: buildStandard08h16hActivity(daysInMonth, daysColumns),
        };
      }
      // Hygiene (12h) continue sans double garde
      if (staff.category === 'hygiene') {
        const isOdd = (staff.landscapeOrder || 1) % 2 === 1;
        return {
          ...staff,
          dailyActivity: buildContinuousHygiene12hActivity(isOdd, cumulativeOffsetDays, daysInMonth),
        };
      }
      return staff;
    });

    // Applique automatiquement tous les congés enregistrés qui chevauchent ce nouveau mois
    const allLeaves = this.getAllStaffLeaves();
    this.snapshot = applyPersistedLeavesToSnapshot(
      {
        ...this.snapshot,
        updatedAt: new Date().toISOString(),
        config: updatedConfig,
        staffBox: nextStaff,
      },
      allLeaves,
      this.getDeletedLeaveIds()
    );
    this.persistAsync(this.snapshot);
    this.saveCurrentToHistory(`${monthName}${modifSuffix}`, isModificatif);
    this.notify();
  }

  importJsonSnapshot(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString) as ObjectBoxDatabaseSnapshot;
      if (parsed && parsed.config && Array.isArray(parsed.staffBox)) {
        const deletedIds = this.getDeletedLeaveIds();
        const combinedLeaves = deduplicateLeaveRecords(
          [
            ...this.getAllStaffLeaves(),
            ...(parsed.config.staffLeaves || []),
            ...parsed.staffBox.flatMap((s) => (Array.isArray(s.leaves) ? s.leaves : [])),
          ],
          deletedIds
        );
        this.saveGlobalLeavesList(combinedLeaves);

        this.snapshot = applyPersistedLeavesToSnapshot(
          {
            ...parsed,
            version: parsed.version || 7,
            updatedAt: new Date().toISOString(),
          },
          combinedLeaves,
          deletedIds
        );
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(this.snapshot));
        } catch {
          // ignore storage quota errors
        }
        this.updateActiveMonthInHistorySilently(this.snapshot);
        this.notify();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Crée directement le mois suivant (+1 mois) en continuité perpétuelle
   */
  createNextMonth(isModificatif = false): { year: number; monthIndex: number; monthName: string } {
    const currentCal = getCurrentCalendarMonth();
    const currentName = this.snapshot.config.guardMonthName || currentCal.monthLabel;
    let year = currentCal.year;
    let monthIdx = currentCal.monthIndex;
    const yMatch = currentName.match(/\d{4}/);
    if (yMatch) year = parseInt(yMatch[0], 10);
    const foundIdx = FRENCH_MONTH_NAMES.findIndex((m) =>
      currentName.toLowerCase().includes(m.toLowerCase())
    );
    if (foundIdx !== -1) monthIdx = foundIdx;

    let nextMonthIdx = monthIdx + 1;
    let nextYear = year;
    if (nextMonthIdx > 11) {
      nextMonthIdx = 0;
      nextYear += 1;
    }
    this.createNewMonth(nextYear, nextMonthIdx, isModificatif);
    return {
      year: nextYear,
      monthIndex: nextMonthIdx,
      monthName: `${FRENCH_MONTH_NAMES[nextMonthIdx]} ${nextYear}`,
    };
  }

  /**
   * Ajoute une nouvelle NB ou Note ciblant un ou plusieurs tableaux
   */
  addDocumentNote(note: Omit<DocumentNoteItem, 'id'>): DocumentNoteItem {
    const newNote: DocumentNoteItem = {
      ...note,
      id: `nb-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    const currentNotes = this.snapshot.config.documentNotes || [];
    const nextNotes = [...currentNotes, newNote];
    this.snapshot.config = {
      ...this.snapshot.config,
      documentNotes: nextNotes,
    };
    this.notify();
    return newNote;
  }

  /**
   * Met à jour une NB ou Note existante
   */
  updateDocumentNote(id: string, updates: Partial<DocumentNoteItem>): void {
    const currentNotes = this.snapshot.config.documentNotes || [];
    const nextNotes = currentNotes.map((n) => (n.id === id ? { ...n, ...updates } : n));
    this.snapshot.config = {
      ...this.snapshot.config,
      documentNotes: nextNotes,
    };
    this.notify();
  }

  /**
   * Supprime une NB ou Note
   */
  deleteDocumentNote(id: string): void {
    const currentNotes = this.snapshot.config.documentNotes || [];
    this.snapshot.config = {
      ...this.snapshot.config,
      documentNotes: currentNotes.filter((n) => n.id !== id),
    };
    this.notify();
  }

  /**
   * Active ou désactive une NB ou Note
   */
  toggleDocumentNote(id: string): void {
    const currentNotes = this.snapshot.config.documentNotes || [];
    this.snapshot.config = {
      ...this.snapshot.config,
      documentNotes: currentNotes.map((n) => (n.id === id ? { ...n, enabled: !n.enabled } : n)),
    };
    this.notify();
  }

  /**
   * Met à jour les largeurs personnalisées des colonnes des tableaux
   */
  updateColumnWidths(partial: Partial<TableColumnWidthSettings>): void {
    const current = getColumnWidths(this.snapshot.config);
    const merged: Required<TableColumnWidthSettings> = {
      landscapeMedical: { ...current.landscapeMedical, ...(partial.landscapeMedical || {}) },
      landscapeParamedicalDay: { ...current.landscapeParamedicalDay, ...(partial.landscapeParamedicalDay || {}) },
      landscapeGuard: { ...current.landscapeGuard, ...(partial.landscapeGuard || {}) },
      landscapeHygiene: { ...current.landscapeHygiene, ...(partial.landscapeHygiene || {}) },
      portraitTable1: { ...current.portraitTable1, ...(partial.portraitTable1 || {}) },
      portraitTable2: { ...current.portraitTable2, ...(partial.portraitTable2 || {}) },
      portraitTable3: { ...current.portraitTable3, ...(partial.portraitTable3 || {}) },
    };
    this.snapshot.config = {
      ...this.snapshot.config,
      columnWidths: merged,
    };
    this.persistAsync(this.snapshot);
    this.notify();
  }

  /**
   * Rétablit les largeurs par défaut recommandées
   */
  resetColumnWidths(): void {
    this.snapshot.config = {
      ...this.snapshot.config,
      columnWidths: { ...DEFAULT_COLUMN_WIDTHS },
    };
    this.persistAsync(this.snapshot);
    this.notify();
  }
}

export const objectBoxStore = new ObjectBoxLocalStore();
