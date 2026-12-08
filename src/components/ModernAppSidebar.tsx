import React from 'react';
import {
  LayoutGrid,
  FileSpreadsheet,
  Users,
  Calendar,
  Activity,
  SlidersHorizontal,
  ShieldCheck,
  Database,
  Cloud,
  FileText,
} from 'lucide-react';
import { SupportedLocale } from '../i18n/translations';
import avatarChief from '../assets/images/doctor_chief_avatar_1791546807017.jpg';

const AVATAR_CHIEF = avatarChief;
const FALLBACK_AVATAR =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='32' fill='%230F172A'/%3E%3Cpath d='M32 16a10 10 0 100 20 10 10 0 000-20zm0 24c-11 0-20 6.7-20 15v1h40v-1c0-8.3-9-15-20-15z' fill='%2394A3B8'/%3E%3C/svg%3E";

export type ActiveTab = 'dashboard' | 'documents' | 'pdf_direct' | 'staff' | 'objectbox' | 'supabase' | 'flutter' | 'privacy';

interface ModernAppSidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenColumnWidths: () => void;
  onOpenCreateMonth: () => void;
  onOpenServiceSettings: () => void;
  onOpenRegulatoryAlerts: () => void;
  onOpenGuardStats: () => void;
  locale: SupportedLocale;
  onToggleLocale: () => void;
  staffCount: number;
}

export const ModernAppSidebar: React.FC<ModernAppSidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenColumnWidths,
  onOpenCreateMonth,
  onOpenServiceSettings,
  onOpenRegulatoryAlerts,
  onOpenGuardStats,
  locale,
  onToggleLocale,
  staffCount,
}) => {
  return (
    <>
      {/* Desktop Left Vertical Pill Sidebar */}
      <aside className="no-print hidden lg:flex w-[82px] bg-[#1A1C29] m-4 rounded-[32px] py-5 flex-col items-center justify-between shrink-0 shadow-2xl border border-white/5 select-none z-30">
        {/* Top Brand Medical Plus Icon */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectTab('pdf_direct')}
            title="Accueil PDF Direct"
            className="group relative w-11 h-11 rounded-full bg-[#27293A] hover:bg-[#303348] border border-white/10 flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
          >
            <div className="relative flex items-center justify-center">
              <span className="w-5 h-2 bg-[#FF758F] rounded-full absolute shadow-sm" />
              <span className="h-5 w-2 bg-[#FF758F] rounded-full absolute shadow-sm" />
            </div>
          </button>

          <div className="w-7 h-[1px] bg-white/10 my-1" />
        </div>

        {/* Main Navigation Icons */}
        <nav className="flex flex-col items-center gap-3">
          {/* 1. Page d'accueil : Vue PDF Seule & Édition Directe */}
          <button
            type="button"
            onClick={() => onSelectTab('pdf_direct')}
            title="PDF Seul & Édition Directe sur le PDF (Page d'accueil)"
            className={`relative group w-11 h-11 rounded-full flex items-center justify-center transition-all ${
              activeTab === 'pdf_direct'
                ? 'bg-[#FFB3BA] text-[#9F1239] shadow-lg font-bold scale-105'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <FileText className="w-5 h-5" />
            {activeTab === 'pdf_direct' && (
              <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-1.5 h-4 bg-[#FF758F] rounded-l-full shadow-sm" />
            )}
          </button>

          {/* 2. Dashboard (Vue d'ensemble) */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            title="Tableau de bord (Vue d'ensemble)"
            className={`relative group w-11 h-11 rounded-full flex items-center justify-center transition-all ${
              activeTab === 'dashboard'
                ? 'bg-[#FFB3BA] text-[#9F1239] shadow-lg font-bold scale-105'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            {activeTab === 'dashboard' && (
              <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-1.5 h-4 bg-[#FF758F] rounded-l-full shadow-sm" />
            )}
          </button>

          {/* 3. Documents & Plannings PDF (A4) */}
          <button
            type="button"
            onClick={() => onSelectTab('documents')}
            title="Tableaux d'Activité & Plannings PDF A4"
            className={`relative group w-11 h-11 rounded-full flex items-center justify-center transition-all ${
              activeTab === 'documents'
                ? 'bg-[#FFB3BA] text-[#9F1239] shadow-lg font-bold scale-105'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <FileSpreadsheet className="w-5 h-5" />
            {activeTab === 'documents' && (
              <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-1.5 h-4 bg-[#FF758F] rounded-l-full shadow-sm" />
            )}
          </button>

          {/* 4. Personnel & Équipes */}
          <button
            type="button"
            onClick={() => onSelectTab('staff')}
            title={`Personnel Hospitalier (${staffCount} membres)`}
            className={`relative group w-11 h-11 rounded-full flex items-center justify-center transition-all ${
              activeTab === 'staff'
                ? 'bg-[#FFB3BA] text-[#9F1239] shadow-lg font-bold scale-105'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Users className="w-5 h-5" />
            {activeTab === 'staff' && (
              <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-1.5 h-4 bg-[#FF758F] rounded-l-full shadow-sm" />
            )}
          </button>

          {/* 5. Calendrier & Création Mois */}
          <button
            type="button"
            onClick={onOpenCreateMonth}
            title="Changer de mois ou créer un nouveau mois"
            className="group w-11 h-11 rounded-full text-slate-400 hover:text-white hover:bg-white/5 flex items-center justify-center transition-all"
          >
            <Calendar className="w-5 h-5" />
          </button>

          {/* 6. Activité & Statistiques de Gardes */}
          <button
            type="button"
            onClick={onOpenGuardStats}
            title="Statistiques de gardes & rotations"
            className="group w-11 h-11 rounded-full text-slate-400 hover:text-white hover:bg-white/5 flex items-center justify-center transition-all"
          >
            <Activity className="w-5 h-5" />
          </button>

          {/* 7. Alertes & Normes */}
          <button
            type="button"
            onClick={onOpenRegulatoryAlerts}
            title="Alertes réglementaires hospitalières"
            className="group w-11 h-11 rounded-full text-slate-400 hover:text-white hover:bg-white/5 flex items-center justify-center transition-all"
          >
            <ShieldCheck className="w-5 h-5" />
          </button>

          {/* 8. Réglage en direct des largeurs de colonnes PDF */}
          <button
            type="button"
            onClick={onOpenColumnWidths}
            title="Régler les largeurs des colonnes (Nom, Grade, Équipe, etc.)"
            className="group w-11 h-11 rounded-full text-amber-400/90 hover:text-amber-300 hover:bg-amber-400/10 flex items-center justify-center transition-all"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>

          {/* 9. Cloud & Base de Données */}
          <button
            type="button"
            onClick={() => onSelectTab('supabase')}
            title="Synchronisation Supabase Cloud"
            className={`relative group w-11 h-11 rounded-full flex items-center justify-center transition-all ${
              activeTab === 'supabase'
                ? 'bg-[#FFB3BA] text-[#9F1239] shadow-lg font-bold'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Cloud className="w-5 h-5" />
          </button>

          {/* 10. ObjectBox Studio */}
          <button
            type="button"
            onClick={() => onSelectTab('objectbox')}
            title="Moteur ObjectBox Réactif"
            className={`relative group w-11 h-11 rounded-full flex items-center justify-center transition-all ${
              activeTab === 'objectbox'
                ? 'bg-[#FFB3BA] text-[#9F1239] shadow-lg font-bold'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Database className="w-5 h-5" />
          </button>
        </nav>

        {/* Bottom Profile & Actions */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onToggleLocale}
            title={`Langue: ${locale.toUpperCase()} (Cliquer pour changer)`}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] font-bold flex items-center justify-center border border-white/10 transition-colors"
          >
            {locale.toUpperCase()}
          </button>

          <div
            onClick={onOpenServiceSettings}
            className="cursor-pointer relative group w-10 h-10 rounded-full overflow-hidden ring-2 ring-rose-400/60 hover:ring-rose-300 shadow-md transition-all hover:scale-105"
            title="Dr. Medjber Tami · Médecin Chef en Rhumatologie"
          >
            <img
              src={AVATAR_CHIEF}
              alt="Dr. Medjber Tami"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = FALLBACK_AVATAR;
              }}
            />
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full ring-2 ring-[#1A1C29]" />
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (< 1024px, compact 64px height) */}
      <nav
        aria-label="Navigation principale mobile"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#1A1C29]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(0,0,0,0.25)] select-none"
      >
        <button
          type="button"
          onClick={() => onSelectTab('pdf_direct')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl mx-0.5 transition-colors ${
            activeTab === 'pdf_direct'
              ? 'text-[#FFB3BA] font-bold bg-white/10'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileText className="w-5 h-5" />
          <span className="text-[10px] leading-none">PDF</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl mx-0.5 transition-colors ${
            activeTab === 'dashboard'
              ? 'text-[#FFB3BA] font-bold bg-white/10'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[10px] leading-none">Accueil</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('documents')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl mx-0.5 transition-colors ${
            activeTab === 'documents'
              ? 'text-[#FFB3BA] font-bold bg-white/10'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileSpreadsheet className="w-5 h-5" />
          <span className="text-[10px] leading-none">Tableaux</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('staff')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl mx-0.5 transition-colors ${
            activeTab === 'staff'
              ? 'text-[#FFB3BA] font-bold bg-white/10'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="text-[10px] leading-none">Personnel</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('supabase')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl mx-0.5 transition-colors ${
            activeTab === 'supabase'
              ? 'text-[#FFB3BA] font-bold bg-white/10'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Cloud className="w-5 h-5" />
          <span className="text-[10px] leading-none">Cloud</span>
        </button>
      </nav>
    </>
  );
};
