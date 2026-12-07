-- =====================================================================
-- ÉTABLISSEMENT HOSPITALIER D'AÏN EL TÜRCK — DR. MEDJBER TAMI
-- SERVICE DE RHUMATOLOGIE
-- SCRIPT COMPLET SUPABASE (POSTGRESQL) — SCHÉMA, INDEX, TRIGGERS & RLS
-- Projet cible : yeswhmhlyjzjqcpawxbm
-- =====================================================================
-- Instructions :
-- 1. Ouvrez votre projet dans https://supabase.com/dashboard
-- 2. Allez dans "SQL Editor" -> "New query"
-- 3. Collez l'intégralité de ce script et cliquez sur "Run"
-- =====================================================================

-- 0. Fonction utilitaire pour mise à jour automatique de `updated_at`
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 1. TABLE : hospital_config (Configuration globale du service & mois actif)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.hospital_config (
    id BIGINT PRIMARY KEY DEFAULT 1,
    republic_header TEXT NOT NULL DEFAULT 'RÉPUBLIQUE ALGÉRIENNE DÉMOCRATIQUE ET POPULAIRE',
    ministry_header TEXT NOT NULL DEFAULT 'MINISTÈRE DE LA SANTÉ, DE LA POPULATION ET DE LA RÉFORME HOSPITALIÈRE',
    hospital_header TEXT NOT NULL DEFAULT 'Établissement Hospitalier d''Aïn El Türck - Dr. Medjber Tami',
    unit_title TEXT NOT NULL DEFAULT 'Unité : Service de Rhumatologie',
    guard_month_name TEXT NOT NULL DEFAULT 'Octobre 2026',
    guard_month_offset_days INT NOT NULL DEFAULT 0,
    is_modificatif BOOLEAN NOT NULL DEFAULT false,
    city_date_portrait TEXT NOT NULL DEFAULT 'fait à Aïn el Türck le : 26/09/2026',
    city_date_landscape TEXT NOT NULL DEFAULT 'Fait à Aïn el Türck le : 26/09/2026',
    signatures_portrait JSONB NOT NULL DEFAULT '["Le Médecin chef", "Le Surveillant Médical", "DAPM", "Le Directeur Général"]'::jsonb,
    signatures_landscape JSONB NOT NULL DEFAULT '["Le Médecin Chef", "Le Surveillant Médical", "DAPM", "Le Directeur Général"]'::jsonb,
    legend_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    leave_types JSONB NOT NULL DEFAULT '[]'::jsonb,
    days_columns JSONB NOT NULL DEFAULT '[]'::jsonb,
    modificatif_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
    guard_rotation_order JSONB NOT NULL DEFAULT '["A","B","C","D","E"]'::jsonb,
    column_widths JSONB NOT NULL DEFAULT '{}'::jsonb,
    document_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
    table_notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    nb_notice TEXT NOT NULL DEFAULT '',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.hospital_config
    ADD COLUMN IF NOT EXISTS guard_rotation_order JSONB NOT NULL DEFAULT '["A","B","C","D","E"]'::jsonb,
    ADD COLUMN IF NOT EXISTS column_widths JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS document_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS table_notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS nb_notice TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

-- ---------------------------------------------------------------------
-- 2. TABLE : staff_members (Personnel médical, paramédical & hygiène)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_members (
    id BIGINT PRIMARY KEY,
    full_name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('medical', 'paramedical_day', 'paramedical_guard', 'hygiene')),
    role_portrait TEXT NOT NULL DEFAULT '',
    grade_landscape TEXT NOT NULL DEFAULT '',
    obs_portrait TEXT DEFAULT '',
    horaire_block TEXT NOT NULL DEFAULT '08h-16h',
    team_group TEXT DEFAULT '',
    portrait_order INT NOT NULL DEFAULT 0,
    landscape_order INT NOT NULL DEFAULT 0,
    weekly_schedule JSONB NOT NULL DEFAULT '{}'::jsonb,
    daily_activity JSONB NOT NULL DEFAULT '{}'::jsonb,
    maternity_leave JSONB,
    leaves JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.staff_members
    ADD COLUMN IF NOT EXISTS leaves JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

CREATE INDEX IF NOT EXISTS idx_staff_category ON public.staff_members (category);
CREATE INDEX IF NOT EXISTS idx_staff_team_group ON public.staff_members (team_group);
CREATE INDEX IF NOT EXISTS idx_staff_portrait_order ON public.staff_members (portrait_order);
CREATE INDEX IF NOT EXISTS idx_staff_landscape_order ON public.staff_members (landscape_order);

-- ---------------------------------------------------------------------
-- 3. TABLE : staff_leaves (Congés nominatifs multi-mois & détection de chevauchement)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_leaves (
    id TEXT PRIMARY KEY,
    staff_id BIGINT NOT NULL,
    staff_name TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'paramedical_guard',
    leave_code TEXT NOT NULL DEFAULT 'C',
    leave_label TEXT NOT NULL DEFAULT 'Congé Annuel',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    duration_days INT NOT NULL DEFAULT 1,
    is_merged_span BOOLEAN NOT NULL DEFAULT false,
    dates_text TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_staff_leaves_staff_id ON public.staff_leaves (staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_leaves_dates ON public.staff_leaves (start_date, end_date);

-- ---------------------------------------------------------------------
-- 4. TABLE : objectbox_sync_snapshots (Historique complet de chaque mois ouvert)
--    Stocke chaque mois (Normal ou Modificatif) avec 100% des tableaux,
--    rotations, noms, ordres, notes et congés pour restauration fidèle.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.objectbox_sync_snapshots (
    id TEXT PRIMARY KEY,
    month_name TEXT NOT NULL,
    is_modificatif BOOLEAN NOT NULL DEFAULT false,
    version INT NOT NULL DEFAULT 7,
    staff_count INT NOT NULL DEFAULT 0,
    snapshot_data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.objectbox_sync_snapshots
    ADD COLUMN IF NOT EXISTS is_modificatif BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS staff_count INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_snapshots_month_name ON public.objectbox_sync_snapshots (month_name);
CREATE INDEX IF NOT EXISTS idx_snapshots_updated_at ON public.objectbox_sync_snapshots (updated_at DESC);

-- ---------------------------------------------------------------------
-- 5. TRIGGERS `updated_at`
-- ---------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_hospital_config_updated_at ON public.hospital_config;
CREATE TRIGGER trg_hospital_config_updated_at
    BEFORE UPDATE ON public.hospital_config
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_members_updated_at ON public.staff_members;
CREATE TRIGGER trg_staff_members_updated_at
    BEFORE UPDATE ON public.staff_members
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_leaves_updated_at ON public.staff_leaves;
CREATE TRIGGER trg_staff_leaves_updated_at
    BEFORE UPDATE ON public.staff_leaves
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_snapshots_updated_at ON public.objectbox_sync_snapshots;
CREATE TRIGGER trg_snapshots_updated_at
    BEFORE UPDATE ON public.objectbox_sync_snapshots
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) & POLITIQUES D'ACCÈS
-- ---------------------------------------------------------------------
ALTER TABLE public.hospital_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.objectbox_sync_snapshots ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    DROP POLICY IF EXISTS "Allow anon all on config" ON public.hospital_config;
    CREATE POLICY "Allow anon all on config"
        ON public.hospital_config FOR ALL
        TO anon, authenticated
        USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Allow anon all on staff" ON public.staff_members;
    CREATE POLICY "Allow anon all on staff"
        ON public.staff_members FOR ALL
        TO anon, authenticated
        USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Allow anon all on staff_leaves" ON public.staff_leaves;
    CREATE POLICY "Allow anon all on staff_leaves"
        ON public.staff_leaves FOR ALL
        TO anon, authenticated
        USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Allow anon all on snapshots" ON public.objectbox_sync_snapshots;
    CREATE POLICY "Allow anon all on snapshots"
        ON public.objectbox_sync_snapshots FOR ALL
        TO anon, authenticated
        USING (true) WITH CHECK (true);
END $$;

-- ---------------------------------------------------------------------
-- 7. DROITS D'ACCÈS API POSTGREST (anon & authenticated)
-- ---------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.hospital_config TO anon, authenticated;
GRANT ALL ON TABLE public.staff_members TO anon, authenticated;
GRANT ALL ON TABLE public.staff_leaves TO anon, authenticated;
GRANT ALL ON TABLE public.objectbox_sync_snapshots TO anon, authenticated;
