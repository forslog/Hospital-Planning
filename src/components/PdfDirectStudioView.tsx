import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Download,
  Repeat,
  Layers,
  ChevronDown,
  Sparkles,
  Calendar,
  ZoomIn,
  ZoomOut,
  Maximize2,
  X,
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
    label: "Paysage L.4 — Agents d'Hygiène (12h)",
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
  const [fitPortraitPct, setFitPortraitPct] = useState<number>(85);
  const [fitLandscapePct, setFitLandscapePct] = useState<number>(75);
  const [userZoomMultiplier, setUserZoomMultiplier] = useState<number>(1);
  const [portraitRawHeight, setPortraitRawHeight] = useState<number>(0);
  const [landscapeRawHeight, setLandscapeRawHeight] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [isPagePickerOpen, setIsPagePickerOpen] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sheetsRootRef = useRef<HTMLDivElement>(null);
  const portraitInnerRef = useRef<HTMLDivElement>(null);
  const landscapeInnerRef = useRef<HTMLDivElement>(null);

  // Calcule séparément le zoom idéal Portrait (210mm) et Paysage (297mm) selon la largeur d'écran
  useEffect(() => {
    const computeFitScales = () => {
      const el = stageRef.current;
      if (!el) return;
      const mmToPx = 96 / 25.4;
      const availPx = Math.max(280, el.clientWidth - 16);

      const pZoom = Math.round((availPx / (210 * mmToPx)) * 100);
      const lZoom = Math.round((availPx / (297 * mmToPx)) * 100);

      if (Number.isFinite(pZoom)) {
        setFitPortraitPct(Math.min(125, Math.max(36, pZoom)));
      }
      if (Number.isFinite(lZoom)) {
        setFitLandscapePct(Math.min(125, Math.max(30, lZoom)));
      }
    };

    computeFitScales();
    const ro =
      typeof ResizeObserver !== 'undefined' && stageRef.current
        ? new ResizeObserver(computeFitScales)
        : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', computeFitScales);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', computeFitScales);
    };
  }, []);

  // Mesure la hauteur réelle non-scalée pour supprimer les grands espaces vides sous les feuilles sur mobile
  useEffect(() => {
    const measureHeights = () => {
      if (portraitInnerRef.current) {
        setPortraitRawHeight(portraitInnerRef.current.offsetHeight);
      }
      if (landscapeInnerRef.current) {
        setLandscapeRawHeight(landscapeInnerRef.current.offsetHeight);
      }
    };

    measureHeights();
    if (typeof ResizeObserver === 'undefined') return;

    const ro = new ResizeObserver(measureHeights);
    if (portraitInnerRef.current) ro.observe(portraitInnerRef.current);
    if (landscapeInnerRef.current) ro.observe(landscapeInnerRef.current);

    return () => ro.disconnect();
  }, [staffList, config]);

  const portraitScale = Math.min(1.8, Math.max(0.32, (fitPortraitPct / 100) * userZoomMultiplier));
  const landscapeScale = Math.min(1.8, Math.max(0.28, (fitLandscapePct / 100) * userZoomMultiplier));

  // Mémorise automatiquement la dernière feuille touchée/cliquée comme page concernée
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
    <div className="space-y-3 sm:space-y-4">
      {/* Ligne d'action minimale non-flottante (tactile >= 44px, ne cache aucun PDF) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenGuardRotationModal}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors flex-1 sm:flex-initial justify-center"
          >
            <Repeat className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Rotations des équipes</span>
          </button>

          <span className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-bold shadow-xs shrink-0">
            <Calendar className="w-3.5 h-3.5 text-rose-500" />
            <span>{config.guardMonthName || getCurrentCalendarMonthLabel()}</span>
          </span>

          {/* Contrôles de zoom compacts pour zoomer facilement sur mobile lors des modifications */}
          <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => setUserZoomMultiplier((m) => Math.max(0.75, +(m - 0.15).toFixed(2)))}
              aria-label="Dézoomer les feuilles PDF"
              title="Réduire le zoom"
              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-slate-700 hover:bg-slate-100 active:bg-slate-200 transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setUserZoomMultiplier(1)}
              title="Ajuster à la largeur de l'écran"
              className="min-h-[44px] px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 border-x border-slate-200 flex items-center gap-1"
            >
              <Maximize2 className="w-3 h-3 text-slate-500" />
              <span>{userZoomMultiplier === 1 ? 'Ajusté' : `${Math.round(userZoomMultiplier * 100)}%`}</span>
            </button>
            <button
              type="button"
              onClick={() => setUserZoomMultiplier((m) => Math.min(2.0, +(m + 0.15).toFixed(2)))}
              aria-label="Zoomer les feuilles PDF"
              title="Agrandir le zoom pour modifier facilement"
              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-slate-700 hover:bg-slate-100 active:bg-slate-200 transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          {/* Exporter juste la page concernée */}
          <div className="relative flex items-center flex-1 sm:flex-initial">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => handleExportSinglePage()}
              className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-l-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
              title={`Exporter uniquement : ${focusedPageMeta.label}`}
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Page ({focusedPageMeta.shortLabel})</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setIsPagePickerOpen((v) => !v)}
              aria-label="Choisir une page précise à exporter"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center px-2.5 py-2 rounded-r-xl bg-sky-700 hover:bg-sky-600 text-white border-l border-sky-500/60 text-xs transition-colors disabled:opacity-50"
              title="Choisir une page précise à exporter"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {isPagePickerOpen && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-slate-950/40 sm:bg-transparent backdrop-blur-[1px] sm:backdrop-blur-none"
                  onClick={() => setIsPagePickerOpen(false)}
                />
                <div className="fixed inset-x-3 bottom-20 sm:inset-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-80 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-2.5 z-50 space-y-1 max-h-[70vh] overflow-y-auto">
                  <div className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center justify-between">
                    <span>Exporter une page précise</span>
                    <button
                      type="button"
                      onClick={() => setIsPagePickerOpen(false)}
                      className="sm:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
                      aria-label="Fermer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {PDF_PAGES_META.map((page) => (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => handleExportSinglePage(page)}
                      className="w-full min-h-[44px] text-left px-3 py-2 rounded-xl hover:bg-slate-800 active:bg-slate-700 text-xs text-slate-100 flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="truncate font-medium">{page.label}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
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
            className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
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
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Totalité</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Indication tactile discrète uniquement sur mobile/tablette */}
      <p className="no-print lg:hidden px-1 text-[11px] font-medium text-slate-500">
        Touchez n'importe quelle case du planning pour la modifier facilement.
      </p>

      {/* Zone d'affichage pure des PDF A4 avec édition directe */}
      <div
        ref={stageRef}
        onClickCapture={handleDetectFocusedSheet}
        onFocusCapture={handleDetectFocusedSheet}
        className="pdf-print-stage w-full overflow-x-auto overflow-y-visible py-1 sm:py-2 px-0.5 sm:px-3 flex flex-col items-center gap-5 sm:gap-8"
      >
        <div ref={sheetsRootRef} className="flex flex-col items-center gap-5 sm:gap-8 w-full">
          {/* PORTRAIT SHEETS */}
          <div
            className="pdf-print-zoom shrink-0 mx-auto overflow-hidden"
            style={{
              width: `${210 * portraitScale}mm`,
              minWidth: `${210 * portraitScale}mm`,
              height: portraitRawHeight > 0 ? `${Math.ceil(portraitRawHeight * portraitScale)}px` : 'auto',
            }}
          >
            <div
              ref={portraitInnerRef}
              className="pdf-print-zoom"
              style={{
                transform: `scale(${portraitScale})`,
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
            className="pdf-print-zoom shrink-0 mx-auto overflow-hidden"
            style={{
              width: `${297 * landscapeScale}mm`,
              minWidth: `${297 * landscapeScale}mm`,
              height: landscapeRawHeight > 0 ? `${Math.ceil(landscapeRawHeight * landscapeScale)}px` : 'auto',
            }}
          >
            <div
              ref={landscapeInnerRef}
              className="pdf-print-zoom"
              style={{
                transform: `scale(${landscapeScale})`,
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
