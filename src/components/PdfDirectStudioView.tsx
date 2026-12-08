import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Download,
  Printer,
  Edit3,
  Lock,
  ZoomIn,
  ZoomOut,
  Maximize2,
  PaintBucket,
  FileText,
  FileSpreadsheet,
  Layers,
  CheckCircle2,
  ChevronDown,
  Sparkles,
} from 'lucide-react';
import {
  HospitalDocumentConfig,
  StaffEntity,
  DoctorWeeklySchedule,
  StaffCategory,
  TableModificatifKey,
} from '../db/objectboxEngine';
import { PortraitPdfSheets } from './PortraitPdfSheets';
import { LandscapePdfSheets } from './LandscapePdfSheets';
import { exportDirectPdf } from '../utils/pdfExportHelper';

export type PdfScopeFilter =
  | 'all'
  | 'portrait_all'
  | 'landscape_all'
  | 'p1'
  | 'p2'
  | 'p3'
  | 'l1'
  | 'l2'
  | 'l3'
  | 'l4';

interface PagePresetMeta {
  id: Exclude<PdfScopeFilter, 'all' | 'portrait_all' | 'landscape_all'>;
  shortLabel: string;
  label: string;
  orientation: 'portrait' | 'landscape';
  subPage: 'p1' | 'p2' | 'p3' | 'p4';
  sheetIdPrefix: string;
  filename: string;
}

const PDF_PAGES_META: PagePresetMeta[] = [
  {
    id: 'p1',
    shortLabel: 'P.1 Médecins',
    label: 'Portrait P.1 — Planning des Médecins (8h–16h)',
    orientation: 'portrait',
    subPage: 'p1',
    sheetIdPrefix: 'doc-sheet-p1',
    filename: 'EH_AinElTurck_Portrait_P1_Planning_Medecins.pdf',
  },
  {
    id: 'p2',
    shortLabel: 'P.2 Liste Méd.',
    label: 'Portrait P.2 — Liste du Personnel Médical',
    orientation: 'portrait',
    subPage: 'p2',
    sheetIdPrefix: 'doc-sheet-p2',
    filename: 'EH_AinElTurck_Portrait_P2_Liste_Medicale.pdf',
  },
  {
    id: 'p3',
    shortLabel: 'P.3 Paramédical',
    label: 'Portrait P.3 — Planning Paramédical (A–E)',
    orientation: 'portrait',
    subPage: 'p3',
    sheetIdPrefix: 'doc-sheet-p3',
    filename: 'EH_AinElTurck_Portrait_P3_Paramedical.pdf',
  },
  {
    id: 'l1',
    shortLabel: 'L.1 Act. Méd.',
    label: 'Paysage L.1 — Activité Personnel Médical (08h–16h)',
    orientation: 'landscape',
    subPage: 'p1',
    sheetIdPrefix: 'doc-sheet-l1',
    filename: 'EH_AinElTurck_Paysage_L1_Activite_Medicale.pdf',
  },
  {
    id: 'l2',
    shortLabel: 'L.2 Param. Jour',
    label: 'Paysage L.2 — Activité Paramédical Jour (08h–16h)',
    orientation: 'landscape',
    subPage: 'p2',
    sheetIdPrefix: 'doc-sheet-l2',
    filename: 'EH_AinElTurck_Paysage_L2_Paramedical_Jour.pdf',
  },
  {
    id: 'l3',
    shortLabel: 'L.3 Garde 16h',
    label: 'Paysage L.3 — Garde Paramédicale 16h (A–E)',
    orientation: 'landscape',
    subPage: 'p3',
    sheetIdPrefix: 'doc-sheet-l3',
    filename: 'EH_AinElTurck_Paysage_L3_Garde_16h.pdf',
  },
  {
    id: 'l4',
    shortLabel: 'L.4 Hygiène 12h',
    label: 'Paysage L.4 — Agents d\'Hygiène (12h)',
    orientation: 'landscape',
    subPage: 'p4',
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
  // Édition directe activée par défaut dans cet onglet dédié
  const [isDirectEditEnabled, setIsDirectEditEnabled] = useState<boolean>(true);
  const [scopeFilter, setScopeFilter] = useState<PdfScopeFilter>('all');
  const [focusedSheetId, setFocusedSheetId] = useState<string>('doc-sheet-p1-0');
  const [activePaintCode, setActivePaintCode] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(68);
  const [autoFitWidth, setAutoFitWidth] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [isPagePickerOpen, setIsPagePickerOpen] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sheetsRootRef = useRef<HTMLDivElement>(null);

  const showPortrait =
    scopeFilter === 'all' ||
    scopeFilter === 'portrait_all' ||
    scopeFilter === 'p1' ||
    scopeFilter === 'p2' ||
    scopeFilter === 'p3';

  const showLandscape =
    scopeFilter === 'all' ||
    scopeFilter === 'landscape_all' ||
    scopeFilter === 'l1' ||
    scopeFilter === 'l2' ||
    scopeFilter === 'l3' ||
    scopeFilter === 'l4';

  const portraitSubPage: 'all' | 'p1' | 'p2' | 'p3' =
    scopeFilter === 'p1' || scopeFilter === 'p2' || scopeFilter === 'p3'
      ? scopeFilter
      : 'all';

  const landscapeSubPage: 'all' | 'p1' | 'p2' | 'p3' | 'p4' =
    scopeFilter === 'l1'
      ? 'p1'
      : scopeFilter === 'l2'
      ? 'p2'
      : scopeFilter === 'l3'
      ? 'p3'
      : scopeFilter === 'l4'
      ? 'p4'
      : 'all';

  // Garde la page concernée synchronisée quand l'utilisateur sélectionne une page précise
  useEffect(() => {
    const matched = PDF_PAGES_META.find((p) => p.id === scopeFilter);
    if (matched) {
      const el = sheetsRootRef.current?.querySelector<HTMLElement>(
        `[id^="${matched.sheetIdPrefix}"]`
      );
      setFocusedSheetId(el?.id || `${matched.sheetIdPrefix}-0`);
    } else if (scopeFilter === 'landscape_all') {
      setFocusedSheetId('doc-sheet-l1-0');
    } else if (scopeFilter === 'portrait_all') {
      setFocusedSheetId('doc-sheet-p1-0');
    }
  }, [scopeFilter]);

  // Calcule un zoom responsive adapté à la largeur disponible
  const computeFitWidthZoom = (): number | null => {
    const el = stageRef.current;
    if (!el) return null;
    const widestMm = showLandscape ? 297 : 210;
    const mmToPx = 96 / 25.4;
    const availPx = Math.max(300, el.clientWidth - 32);
    const z = Math.round((availPx / (widestMm * mmToPx)) * 100);
    if (!Number.isFinite(z)) return null;
    return Math.min(160, Math.max(35, z));
  };

  useEffect(() => {
    if (!autoFitWidth) return;
    const apply = () => {
      const z = computeFitWidthZoom();
      if (z) setZoomLevel(z);
    };
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [autoFitWidth, showLandscape, showPortrait]);

  const applyManualZoom = (next: number | ((prev: number) => number)) => {
    setAutoFitWidth(false);
    setZoomLevel((prev) => (typeof next === 'function' ? next(prev) : next));
  };

  const handleFitWidth = () => {
    const z = computeFitWidthZoom();
    if (z) setZoomLevel(z);
    setAutoFitWidth(true);
  };

  // Met à jour la page concernée dès qu'on clique ou édite à l'intérieur d'une feuille A4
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

  // Exporter LA TOTALITÉ (toutes les pages Portrait + Paysage, ou le groupe affiché)
  const handleExportAllPdfs = async (mode: 'all_combined' | 'visible_only' = 'all_combined') => {
    setIsExporting(true);
    const previousScope = scopeFilter;
    const needsTemporaryExpand = mode === 'all_combined' && scopeFilter !== 'all';

    try {
      if (needsTemporaryExpand) {
        setScopeFilter('all');
        await new Promise((r) => setTimeout(r, 260));
      }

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

      const filename =
        mode === 'all_combined' || scopeFilter === 'all'
          ? `EH_AinElTurck_Totalite_Plannings_${monthSlug}.pdf`
          : `EH_AinElTurck_${scopeFilter.toUpperCase()}_${monthSlug}.pdf`;

      await exportDirectPdf({
        orientation: 'mixed',
        filename,
        customElements: elements,
        onProgress: (c, t) => setExportProgress({ current: c, total: t }),
      });

      onShowToast(`PDF complet exporté avec succès (${elements.length} pages) !`);
    } catch (err) {
      console.error(err);
      onShowToast("Erreur lors de l'exportation complète du PDF.");
    } finally {
      if (needsTemporaryExpand) {
        setScopeFilter(previousScope);
      }
      setIsExporting(false);
    }
  };

  // Exporter UNIQUEMENT la page concernée
  const handleExportSinglePage = async (pagePreset?: PagePresetMeta, exactSheetId?: string) => {
    setIsExporting(true);
    setIsPagePickerOpen(false);
    const previousScope = scopeFilter;
    let switchedTemporarily = false;

    try {
      let targetEl: HTMLElement | null = null;
      let targetFilename = `${focusedPageMeta.filename.replace('.pdf', '')}_${monthSlug}.pdf`;
      let targetLabel = focusedPageMeta.shortLabel;

      if (pagePreset) {
        targetFilename = `${pagePreset.filename.replace('.pdf', '')}_${monthSlug}.pdf`;
        targetLabel = pagePreset.shortLabel;
        targetEl =
          sheetsRootRef.current?.querySelector<HTMLElement>(
            `[id^="${pagePreset.sheetIdPrefix}"]`
          ) || null;

        if (!targetEl) {
          switchedTemporarily = true;
          setScopeFilter(pagePreset.id);
          await new Promise((r) => setTimeout(r, 240));
          targetEl =
            sheetsRootRef.current?.querySelector<HTMLElement>(
              `[id^="${pagePreset.sheetIdPrefix}"]`
            ) || null;
        }
      } else {
        const lookupId = exactSheetId || focusedSheetId;
        targetEl =
          (lookupId ? document.getElementById(lookupId) : null) ||
          sheetsRootRef.current?.querySelector<HTMLElement>(
            '.a4-portrait-sheet, .a4-landscape-sheet'
          ) ||
          null;
      }

      if (!targetEl) {
        onShowToast('Page concernée introuvable.');
        return;
      }

      const isLandscape = targetEl.classList.contains('a4-landscape-sheet');
      setExportProgress({ current: 1, total: 1 });
      onShowToast(`Export de la page concernée (${targetLabel}) en cours...`);

      await exportDirectPdf({
        orientation: isLandscape ? 'landscape' : 'portrait',
        filename: targetFilename,
        customElements: [targetEl],
        onProgress: (c, t) => setExportProgress({ current: c, total: t }),
      });

      onShowToast(`Page « ${targetLabel} » exportée en PDF !`);
    } catch (err) {
      console.error(err);
      onShowToast("Erreur lors de l'export de la page.");
    } finally {
      if (switchedTemporarily) {
        setScopeFilter(previousScope);
      }
      setIsExporting(false);
    }
  };

  // Synchronise @page orientation si l'utilisateur imprime une page unique
  const handlePrintCurrent = () => {
    const matched = PDF_PAGES_META.find((p) => p.id === scopeFilter);
    if (matched) {
      document.body.setAttribute('data-orientation', matched.orientation);
    } else if (scopeFilter === 'landscape_all') {
      document.body.setAttribute('data-orientation', 'landscape');
    } else if (scopeFilter === 'portrait_all') {
      document.body.setAttribute('data-orientation', 'portrait');
    }
    window.print();
  };

  // Si on est sur une vue filtrée à une seule page, "Exporter cette page" exporte cette page ;
  // sinon elle exporte la dernière page cliquée/éditée (focusedSheetId).
  const isSinglePageScope =
    scopeFilter === 'p1' ||
    scopeFilter === 'p2' ||
    scopeFilter === 'p3' ||
    scopeFilter === 'l1' ||
    scopeFilter === 'l2' ||
    scopeFilter === 'l3' ||
    scopeFilter === 'l4';

  const noopCategory = (_cat: StaffCategory) => {};

  return (
    <div className="space-y-4">
      {/* =====================================================================
          BARRE STUDIO PDF PUR — CONTRÔLES MINIMAUX & EXPORT CIBLÉ / TOTAL
         ===================================================================== */}
      <div className="no-print sticky top-0 z-30 bg-slate-950/95 backdrop-blur-md text-white rounded-2xl border border-slate-800 shadow-xl p-3 space-y-2.5">
        {/* Ligne 1 : Édition Directe + Export Totalité / Page concernée + Zoom */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Gauche : Badge + Mode Édition Directe */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-indigo-500/15 border border-indigo-400/30">
              <FileText className="w-4 h-4 text-indigo-300" />
              <span className="text-xs font-extrabold tracking-tight text-white">
                Studio PDF Direct
              </span>
              <span className="text-[10px] font-mono text-indigo-200 bg-indigo-950/80 px-1.5 py-0.5 rounded">
                {config.guardMonthName || 'Octobre 2026'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !isDirectEditEnabled;
                setIsDirectEditEnabled(next);
                onShowToast(
                  next
                    ? 'Édition directe sur le PDF activée — cliquez sur n’importe quel texte ou cellule.'
                    : 'Aperçu PDF verrouillé (lecture seule).'
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                isDirectEditEnabled
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                  : 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
              }`}
              title="Basculer entre l'édition directe sur le PDF et l'aperçu verrouillé"
            >
              {isDirectEditEnabled ? (
                <>
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Édition Directe : ON</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lecture Seule</span>
                </>
              )}
            </button>
          </div>

          {/* Droite : Zoom + Imprimer + Exporter Page Concernée + Exporter Totalité */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Zoom compact */}
            <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-1 rounded-xl border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => applyManualZoom((z) => Math.max(35, z - 10))}
                title="Zoom -"
                className="p-1 text-slate-300 hover:text-white rounded"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] font-bold min-w-[36px] text-center">
                {zoomLevel}%
              </span>
              <button
                type="button"
                onClick={() => applyManualZoom((z) => Math.min(160, z + 10))}
                title="Zoom +"
                className="p-1 text-slate-300 hover:text-white rounded"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFitWidth}
                title="Ajuster à la largeur"
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                  autoFitWidth
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Maximize2 className="w-3 h-3 inline mr-1" />
                Ajuster
              </button>
            </div>

            {/* Imprimer */}
            <button
              type="button"
              onClick={handlePrintCurrent}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-bold transition-colors"
              title="Imprimer la vue affichée"
            >
              <Printer className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden sm:inline">Imprimer</span>
            </button>

            {/* Bouton Exporter JUSTE LA PAGE CONCERNÉE (avec sélecteur rapide) */}
            <div className="relative flex items-center">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportSinglePage()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-l-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold border border-sky-500 shadow-sm transition-colors disabled:opacity-50"
                title={`Exporter uniquement : ${focusedPageMeta.label}`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  Exporter Page ({focusedPageMeta.shortLabel})
                </span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setIsPagePickerOpen((v) => !v)}
                className="px-2 py-1.5 rounded-r-xl bg-sky-700 hover:bg-sky-600 text-white border border-l-0 border-sky-500 text-xs transition-colors disabled:opacity-50"
                title="Choisir une autre page précise à exporter"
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
                      Exporter uniquement une page précise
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

            {/* Bouton Exporter LA TOTALITÉ */}
            <button
              type="button"
              disabled={isExporting}
              onClick={() => handleExportAllPdfs('all_combined')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold border border-rose-400/50 shadow-md transition-colors disabled:opacity-50"
              title="Exporter l'intégralité de tous les PDF (Portrait + Paysage réunis dans un seul fichier)"
            >
              {isExporting ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                  <span>
                    Export {exportProgress.current}/{exportProgress.total}…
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

        {/* Ligne 2 : Sélecteur de pages PDF (Tout afficher ou isoler une page) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80 text-[11px]">
          <button
            type="button"
            onClick={() => setScopeFilter('all')}
            className={`px-2.5 py-1 rounded-lg font-bold border transition-colors ${
              scopeFilter === 'all'
                ? 'bg-white text-slate-950 border-white shadow-sm'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
            }`}
          >
            Tous les PDF (Totalité)
          </button>
          <button
            type="button"
            onClick={() => setScopeFilter('portrait_all')}
            className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors flex items-center gap-1 ${
              scopeFilter === 'portrait_all'
                ? 'bg-indigo-600 text-white border-indigo-500'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
            }`}
          >
            <FileText className="w-3 h-3" />
            <span>Tout Portrait (P.1–P.3)</span>
          </button>
          <button
            type="button"
            onClick={() => setScopeFilter('landscape_all')}
            className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors flex items-center gap-1 ${
              scopeFilter === 'landscape_all'
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
            }`}
          >
            <FileSpreadsheet className="w-3 h-3" />
            <span>Tout Paysage (L.1–L.4)</span>
          </button>

          <span className="text-slate-600 px-1">|</span>

          {PDF_PAGES_META.map((page) => {
            const isActive = scopeFilter === page.id;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => setScopeFilter(page.id)}
                title={page.label}
                className={`px-2 py-1 rounded-lg font-semibold border transition-colors ${
                  isActive
                    ? 'bg-sky-600 text-white border-sky-400 shadow-sm'
                    : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                }`}
              >
                {page.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Ligne 3 : Pinceau rapide pour les cellules 31 jours (visible quand Paysage affiché & édition active) */}
        {showLandscape && isDirectEditEnabled && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 font-semibold flex items-center gap-1">
                <PaintBucket className="w-3.5 h-3.5 text-amber-400" />
                <span>Pinceau cellules (Paysage) :</span>
              </span>
              <button
                type="button"
                onClick={() => setActivePaintCode(null)}
                className={`px-2 py-0.5 rounded border font-semibold transition-colors ${
                  activePaintCode === null
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                Texte libre
              </button>
              {['N', 'RE', 'Jour', 'Nuit', 'C', 'CM', 'M', 'F'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setActivePaintCode(code)}
                  className={`px-2 py-0.5 rounded font-bold border transition-colors ${
                    activePaintCode === code
                      ? 'bg-sky-500 text-white border-sky-300 ring-1 ring-sky-300'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <div className="text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                {isSinglePageScope
                  ? `Page isolée : ${focusedPageMeta.shortLabel}`
                  : `Page active pour export ciblé : ${focusedPageMeta.shortLabel}`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          ZONE D'AFFICHAGE PURE DES FEUILLES PDF A4 (CLIC DIRECT POUR ÉDITER)
         ===================================================================== */}
      <div
        ref={stageRef}
        onClickCapture={handleDetectFocusedSheet}
        onFocusCapture={handleDetectFocusedSheet}
        className="pdf-print-stage w-full overflow-x-auto overflow-y-visible py-4 px-1 sm:px-4 flex flex-col items-center gap-8"
      >
        <div ref={sheetsRootRef} className="flex flex-col items-center gap-10 w-full">
          {/* PORTRAIT SHEETS */}
          {showPortrait && (
            <div className="w-full flex flex-col items-center">
              {scopeFilter === 'all' && (
                <div className="no-print mb-3 flex items-center justify-between gap-3 px-4 py-1.5 rounded-full bg-indigo-950/90 text-indigo-100 border border-indigo-700/60 text-xs font-bold shadow-sm">
                  <span>PDF 1 — Format Portrait (A4 Vertical)</span>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={async () => {
                      const portraitEls = Array.from(
                        sheetsRootRef.current?.querySelectorAll<HTMLElement>('.a4-portrait-sheet') ||
                          []
                      );
                      if (portraitEls.length === 0) return;
                      setIsExporting(true);
                      try {
                        await exportDirectPdf({
                          orientation: 'portrait',
                          filename: `EH_AinElTurck_Portrait_Complet_${monthSlug}.pdf`,
                          customElements: portraitEls,
                          onProgress: (c, t) => setExportProgress({ current: c, total: t }),
                        });
                        onShowToast('PDF Portrait complet exporté !');
                      } finally {
                        setIsExporting(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    <span>Exporter Portrait</span>
                  </button>
                </div>
              )}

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
                    activeSubPage={portraitSubPage}
                    config={config}
                    staffList={staffList}
                    readOnly={!isDirectEditEnabled}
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
            </div>
          )}

          {/* LANDSCAPE SHEETS */}
          {showLandscape && (
            <div className="w-full flex flex-col items-center">
              {scopeFilter === 'all' && (
                <div className="no-print mb-3 flex items-center justify-between gap-3 px-4 py-1.5 rounded-full bg-emerald-950/90 text-emerald-100 border border-emerald-700/60 text-xs font-bold shadow-sm">
                  <span>PDF 2 — Format Paysage (A4 Horizontal · 30/31 Jours)</span>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={async () => {
                      const landscapeEls = Array.from(
                        sheetsRootRef.current?.querySelectorAll<HTMLElement>('.a4-landscape-sheet') ||
                          []
                      );
                      if (landscapeEls.length === 0) return;
                      setIsExporting(true);
                      try {
                        await exportDirectPdf({
                          orientation: 'landscape',
                          filename: `EH_AinElTurck_Paysage_Complet_${monthSlug}.pdf`,
                          customElements: landscapeEls,
                          onProgress: (c, t) => setExportProgress({ current: c, total: t }),
                        });
                        onShowToast('PDF Paysage complet exporté !');
                      } finally {
                        setIsExporting(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    <span>Exporter Paysage</span>
                  </button>
                </div>
              )}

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
                    activeSubPage={landscapeSubPage}
                    config={config}
                    staffList={staffList}
                    readOnly={!isDirectEditEnabled}
                    purePdfMode={true}
                    activePaintCode={isDirectEditEnabled ? activePaintCode : null}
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
          )}
        </div>
      </div>
    </div>
  );
};
