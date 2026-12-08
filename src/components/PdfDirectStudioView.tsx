import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Download,
  Repeat,
  Layers,
  ChevronDown,
  Sparkles,
  Calendar,
} from 'lucide-react';
import {
  HospitalDocumentConfig,
  StaffEntity,
  DoctorWeeklySchedule,
  StaffCategory,
  TableModificatifKey,
  getCurrentCalendarMonthLabel,
} from '../db/objectboxEngine';
import { PortraitPdfSheets } from './PortraitPdfSheets';
import { LandscapePdfSheets } from './LandscapePdfSheets';
import { exportDirectPdf } from '../utils/pdfExportHelper';

interface PagePresetMeta {
  id: 'p1' | 'p2' | 'p3' | 'l1' | 'l2' | 'l3' | 'l4';
  shortLabel: string;
  label: string;
  orientation: 'portrait' | 'landscape';
  sheetIdPrefix: string;
  filename: string;
}

const PDF_PAGES_META: PagePresetMeta[] = [
  {
    id: 'p1',
    shortLabel: 'P.1 Médecins',
    label: 'Portrait P.1 — Planning des Médecins (8h–16h)',
    orientation: 'portrait',
    sheetIdPrefix: 'doc-sheet-p1',
    filename: 'EH_AinElTurck_Portrait_P1_Planning_Medecins.pdf',
  },
  {
    id: 'p2',
    shortLabel: 'P.2 Liste Méd.',
    label: 'Portrait P.2 — Liste du Personnel Médical',
    orientation: 'portrait',
    sheetIdPrefix: 'doc-sheet-p2',
    filename: 'EH_AinElTurck_Portrait_P2_Liste_Medicale.pdf',
  },
  {
    id: 'p3',
    shortLabel: 'P.3 Paramédical',
    label: 'Portrait P.3 — Planning Paramédical (A–E)',
    orientation: 'portrait',
    sheetIdPrefix: 'doc-sheet-p3',
    filename: 'EH_AinElTurck_Portrait_P3_Paramedical.pdf',
  },
  {
    id: 'l1',
    shortLabel: 'L.1 Act. Méd.',
    label: 'Paysage L.1 — Activité Personnel Médical (08h–16h)',
    orientation: 'landscape',
    sheetIdPrefix: 'doc-sheet-l1',
    filename: 'EH_AinElTurck_Paysage_L1_Activite_Medicale.pdf',
  },
  {
    id: 'l2',
    shortLabel: 'L.2 Param. Jour',
    label: 'Paysage L.2 — Activité Paramédical Jour (08h–16h)',
    orientation: 'landscape',
    sheetIdPrefix: 'doc-sheet-l2',
    filename: 'EH_AinElTurck_Paysage_L2_Paramedical_Jour.pdf',
  },
  {
    id: 'l3',
    shortLabel: 'L.3 Garde 16h',
    label: 'Paysage L.3 — Garde Paramédicale 16h (A–E)',
    orientation: 'landscape',
    sheetIdPrefix: 'doc-sheet-l3',
    filename: 'EH_AinElTurck_Paysage_L3_Garde_16h.pdf',
  },
  {
    id: 'l4',
    shortLabel: 'L.4 Hygiène 12h',
    label: 'Paysage L.4 — Agents d\'Hygiène (12h)',
    orientation: 'landscape',
    sheetIdPrefix: 'doc-sheet-l4',
    filename: 'EH_AinElTurck_Paysage_L4_Hygiene_12h.pdf',
  },
];

interface PdfDirectStudioViewProps {
  config: HospitalDocumentConfig;
  staffList: StaffEntity[];
  onUpdateConfig: (partial: Partial<HospitalDocumentConfig>) => void;
  onUpdateStaffField: <K extends keyof StaffEntity>(
    id: number,
    field: K,
    value: StaffEntity[K]
  ) => void;
  onUpdateDoctorWeekly: (
    id: number,
    dayKey: keyof DoctorWeeklySchedule,
    value: string
  ) => void;
  onUpdateStaffDayCell: (id: number, day: number, code: string) => void;
  onAddStaff: (entity: Omit<StaffEntity, 'id'>) => void;
  onDeleteStaff: (id: number) => void;
  onToggleTableModificatif: (key: TableModificatifKey) => void;
  onOpenGuardRotationModal: () => void;
  onOpenLeaveTypesModal: () => void;
  onOpenMaternityModal: (staff?: StaffEntity) => void;
  onOpenStaffLeaveModal: (staffId?: number) => void;
  onShowToast: (msg: string) => void;
}

export const PdfDirectStudioView: React.FC<PdfDirectStudioViewProps> = ({
  config,
  staffList,
  onUpdateConfig,
  onUpdateStaffField,
  onUpdateDoctorWeekly,
  onUpdateStaffDayCell,
  onAddStaff,
  onDeleteStaff,
  onToggleTableModificatif,
  onOpenGuardRotationModal,
  onOpenLeaveTypesModal,
  onOpenMaternityModal,
  onOpenStaffLeaveModal,
  onShowToast,
}) => {
  const [focusedSheetId, setFocusedSheetId] = useState<string>('doc-sheet-p1-0');
  const [zoomLevel, setZoomLevel] = useState<number>(78);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [isPagePickerOpen, setIsPagePickerOpen] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sheetsRootRef = useRef<HTMLDivElement>(null);

  // Calcule un zoom responsive adapté à la largeur disponible sans barre de contrôle encombrante
  useEffect(() => {
    const apply = () => {
      const el = stageRef.current;
      if (!el) return;
      const mmToPx = 96 / 25.4;
      const availPx = Math.max(300, el.clientWidth - 24);
      const z = Math.round((availPx / (297 * mmToPx)) * 100);
      if (Number.isFinite(z)) {
        setZoomLevel(Math.min(130, Math.max(35, z)));
      }
    };
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, []);

  // Mémorise automatiquement la dernière feuille cliquée/éditée comme page concernée
  const handleDetectFocusedSheet = (e: React.SyntheticEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const sheet = target?.closest?.<HTMLElement>('.a4-portrait-sheet, .a4-landscape-sheet');
    if (sheet?.id && sheet.id !== focusedSheetId) {
      setFocusedSheetId(sheet.id);
    }
  };

  const focusedPageMeta = useMemo(() => {
    const found = PDF_PAGES_META.find((p) => focusedSheetId.startsWith(p.sheetIdPrefix));
    return found || PDF_PAGES_META[0];
  }, [focusedSheetId]);

  const monthSlug = (config.guardMonthName || 'Planning_2026').replace(/\s+/g, '_');

  // Exporter LA TOTALITÉ (toutes les pages Portrait + Paysage)
  const handleExportAllPdfs = async () => {
    setIsExporting(true);
    try {
      const root = sheetsRootRef.current;
      const elements = root
        ? Array.from(
            root.querySelectorAll<HTMLElement>('.a4-portrait-sheet, .a4-landscape-sheet')
          )
        : [];

      if (elements.length === 0) {
        onShowToast('Aucune feuille PDF trouvée à exporter.');
        return;
      }

      setExportProgress({ current: 1, total: elements.length });
      onShowToast(`Exportation de la totalité (${elements.length} pages A4) en cours...`);

      await exportDirectPdf({
        orientation: 'mixed',
        filename: `EH_AinElTurck_Totalite_Plannings_${monthSlug}.pdf`,
        customElements: elements,
        onProgress: (c, t) => setExportProgress({ current: c, total: t }),
      });

      onShowToast(`PDF complet exporté avec succès (${elements.length} pages) !`);
    } catch (err) {
      console.error(err);
      onShowToast("Erreur lors de l'exportation complète du PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  // Exporter UNIQUEMENT la page concernée
  const handleExportSinglePage = async (pagePreset?: PagePresetMeta) => {
    setIsExporting(true);
    setIsPagePickerOpen(false);
    try {
      const meta = pagePreset || focusedPageMeta;
      const targetEl =
        (pagePreset
          ? sheetsRootRef.current?.querySelector<HTMLElement>(
              `[id^="${pagePreset.sheetIdPrefix}"]`
            )
          : document.getElementById(focusedSheetId)) ||
        sheetsRootRef.current?.querySelector<HTMLElement>(
          '.a4-portrait-sheet, .a4-landscape-sheet'
        ) ||
        null;

      if (!targetEl) {
        onShowToast('Page concernée introuvable.');
        return;
      }

      const isLandscape = targetEl.classList.contains('a4-landscape-sheet');
      setExportProgress({ current: 1, total: 1 });
      onShowToast(`Export de la page (${meta.shortLabel}) en cours...`);

      await exportDirectPdf({
        orientation: isLandscape ? 'landscape' : 'portrait',
        filename: `${meta.filename.replace('.pdf', '')}_${monthSlug}.pdf`,
        customElements: [targetEl],
        onProgress: (c, t) => setExportProgress({ current: c, total: t }),
      });

      onShowToast(`Page « ${meta.shortLabel} » exportée en PDF !`);
    } catch (err) {
      console.error(err);
      onShowToast("Erreur lors de l'export de la page.");
    } finally {
      setIsExporting(false);
    }
  };

  const noopCategory = (_cat: StaffCategory) => {};

  return (
    <div className="space-y-4">
      {/* Ligne d'action minimale (non flottante, ne cache aucun PDF) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenGuardRotationModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Repeat className="w-4 h-4 text-sky-400" />
            <span>Organiser les rotations des équipes</span>
          </button>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-bold shadow-xs">
            <Calendar className="w-3.5 h-3.5 text-rose-500" />
            <span>{config.guardMonthName || getCurrentCalendarMonthLabel()}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Exporter juste la page concernée */}
          <div className="relative flex items-center">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => handleExportSinglePage()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-l-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
              title={`Exporter uniquement : ${focusedPageMeta.label}`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exporter Page ({focusedPageMeta.shortLabel})</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setIsPagePickerOpen((v) => !v)}
              className="px-2 py-2 rounded-r-xl bg-sky-700 hover:bg-sky-600 text-white border-l border-sky-500/60 text-xs transition-colors disabled:opacity-50"
              title="Choisir une page précise à exporter"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {isPagePickerOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsPagePickerOpen(false)}
                />
                <div className="absolute right-0 top-full mt-1.5 w-72 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-2 z-50 space-y-1">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Exporter uniquement la page concernée
                  </div>
                  {PDF_PAGES_META.map((page) => (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => handleExportSinglePage(page)}
                      className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-slate-800 text-xs text-slate-200 flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="truncate font-medium">{page.label}</span>
                      <span
                        className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          page.orientation === 'portrait'
                            ? 'bg-indigo-950 text-indigo-300 border border-indigo-700'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                        }`}
                      >
                        {page.orientation === 'portrait' ? 'Portrait' : 'Paysage'}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Exporter la totalité */}
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportAllPdfs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
            title="Exporter la totalité des PDF (Portrait + Paysage)"
          >
            {isExporting ? (
              <>
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {exportProgress.current}/{exportProgress.total}…
                </span>
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5" />
                <span>Exporter la Totalité</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Zone d'affichage pure des PDF A4 avec édition directe par clic */}
      <div
        ref={stageRef}
        onClickCapture={handleDetectFocusedSheet}
        onFocusCapture={handleDetectFocusedSheet}
        className="pdf-print-stage w-full overflow-x-auto overflow-y-visible py-2 px-1 sm:px-3 flex flex-col items-center gap-8"
      >
        <div ref={sheetsRootRef} className="flex flex-col items-center gap-8 w-full">
          {/* PORTRAIT SHEETS */}
          <div
            className="pdf-print-zoom shrink-0 transition-all duration-150 mx-auto"
            style={{
              width: `${210 * (zoomLevel / 100)}mm`,
              minWidth: `${210 * (zoomLevel / 100)}mm`,
            }}
          >
            <div
              className="pdf-print-zoom"
              style={{
                transform: `scale(${zoomLevel / 100})`,
                transformOrigin: 'top left',
                width: '210mm',
                minWidth: '210mm',
              }}
            >
              <PortraitPdfSheets
                activeSubPage="all"
                config={config}
                staffList={staffList}
                readOnly={false}
                purePdfMode={true}
                onUpdateConfig={onUpdateConfig}
                onUpdateStaffField={onUpdateStaffField}
                onUpdateDoctorWeekly={onUpdateDoctorWeekly}
                onAddStaff={onAddStaff}
                onDeleteStaff={onDeleteStaff}
                onToggleTableModificatif={onToggleTableModificatif}
                onOpenGuardRotationModal={onOpenGuardRotationModal}
                onOpenLeaveTypesModal={onOpenLeaveTypesModal}
                onOpenMaternityModal={onOpenMaternityModal}
                onOpenStaffLeaveModal={onOpenStaffLeaveModal}
                onOpenOrganizer={noopCategory}
              />
            </div>
          </div>

          {/* LANDSCAPE SHEETS */}
          <div
            className="pdf-print-zoom shrink-0 transition-all duration-150 mx-auto"
            style={{
              width: `${297 * (zoomLevel / 100)}mm`,
              minWidth: `${297 * (zoomLevel / 100)}mm`,
            }}
          >
            <div
              className="pdf-print-zoom"
              style={{
                transform: `scale(${zoomLevel / 100})`,
                transformOrigin: 'top left',
                width: '297mm',
                minWidth: '297mm',
              }}
            >
              <LandscapePdfSheets
                activeSubPage="all"
                config={config}
                staffList={staffList}
                readOnly={false}
                purePdfMode={true}
                activePaintCode={null}
                onUpdateConfig={onUpdateConfig}
                onUpdateStaffField={onUpdateStaffField}
                onUpdateStaffDayCell={onUpdateStaffDayCell}
                onAddStaff={onAddStaff}
                onDeleteStaff={onDeleteStaff}
                onToggleTableModificatif={onToggleTableModificatif}
                onOpenGuardRotationModal={onOpenGuardRotationModal}
                onOpenLeaveTypesModal={onOpenLeaveTypesModal}
                onOpenMaternityModal={onOpenMaternityModal}
                onOpenStaffLeaveModal={onOpenStaffLeaveModal}
                onOpenOrganizer={noopCategory}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
