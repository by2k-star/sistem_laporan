/*
# Sistem Informasi Pelaporan Kegiatan Organisasi - Initial Schema

## Deskripsi
Membuat struktur database lengkap untuk sistem pelaporan kegiatan dengan multi-level approval workflow.

## Tabel Baru:
1. `roles` - Master data peran pengguna (Admin, Pimpinan, Kepala Bidang, Staff)
2. `divisions` - Master data bidang/departemen
3. `profiles` - Data profil pengguna dengan relasi ke auth.users
4. `activities` - Data kegiatan harian yang diinput staff
5. `attachments` - Lampiran bukti kegiatan (file/foto)
6. `activity_logs` - Log perubahan status kegiatan

## Keamanan:
- Semua tabel menggunakan Row Level Security (RLS)
- Policy berbasis ownership (auth.uid()) dan divisi membership
- Hierarki akses: Staff → Kepala Bidang → Pimpinan → Admin

## Catatan Penting:
1. Semua user_id column menggunakan DEFAULT auth.uid()
2. Foreign key constraints dengan ON DELETE CASCADE untuk integritas data
3. Index pada kolom yang sering di-query untuk performa
*/

-- ============================================
-- 1. ROLES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  level int NOT NULL,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Insert default roles
INSERT INTO roles (name, level, description) VALUES
  ('admin', 100, 'Administrator sistem dengan akses penuh'),
  ('pimpinan', 80, 'Pimpinan instansi dengan akses dashboard monitoring'),
  ('kepala_bidang', 60, 'Kepala bidang dengan akses approval kegiatan'),
  ('staff', 40, 'Staff penginput kegiatan')
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- 2. DIVISIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS divisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  description text,
  head_id uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================
-- 3. PROFILES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT auth.uid(),
  email text NOT NULL,
  full_name text NOT NULL,
  nip text,
  position text,
  phone text,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  division_id uuid REFERENCES divisions(id) ON DELETE SET NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Add foreign key head_id to profiles
ALTER TABLE divisions DROP CONSTRAINT IF EXISTS fk_head;
ALTER TABLE divisions ADD CONSTRAINT fk_head 
  FOREIGN KEY (head_id) REFERENCES profiles(id) ON DELETE SET NULL;

-- ============================================
-- 4. ACTIVITIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  division_id uuid NOT NULL REFERENCES divisions(id) ON DELETE RESTRICT,
  activity_date date NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  output text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'rejected', 'revised')),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  review_notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================
-- 5. ATTACHMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_type text,
  file_size bigint,
  uploaded_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- 6. ACTIVITY LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  action text NOT NULL,
  old_status text,
  new_status text,
  notes text,
  performed_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================
CREATE INDEX IF NOT EXISTS idx_activities_user_id ON activities(user_id);
CREATE INDEX IF NOT EXISTS idx_activities_division_id ON activities(division_id);
CREATE INDEX IF NOT EXISTS idx_activities_status ON activities(status);
CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(activity_date);
CREATE INDEX IF NOT EXISTS idx_activities_date_range ON activities(activity_date, division_id);
CREATE INDEX IF NOT EXISTS idx_profiles_division_id ON profiles(division_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role_id ON profiles(role_id);
CREATE INDEX IF NOT EXISTS idx_attachments_activity_id ON attachments(activity_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on all tables
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- ROLES POLICIES (All authenticated can read)
-- ============================================
DROP POLICY IF EXISTS "roles_select" ON roles;
CREATE POLICY "roles_select" ON roles FOR SELECT
  TO authenticated USING (true);

-- ============================================
-- DIVISIONS POLICIES (All authenticated can read)
-- ============================================
DROP POLICY IF EXISTS "divisions_select" ON divisions;
CREATE POLICY "divisions_select" ON divisions FOR SELECT
  TO authenticated USING (true);

-- ============================================
-- PROFILES POLICIES
-- ============================================
DROP POLICY IF EXISTS "profiles_select" ON profiles;
CREATE POLICY "profiles_select" ON profiles FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert" ON profiles;
CREATE POLICY "profiles_insert" ON profiles FOR INSERT
  TO authenticated WITH CHECK (true);

-- ============================================
-- ACTIVITIES POLICIES
-- ============================================
DROP POLICY IF EXISTS "activities_select" ON activities;
CREATE POLICY "activities_select" ON activities FOR SELECT
  TO authenticated USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN roles r ON p.role_id = r.id
      WHERE p.id = auth.uid()
      AND (
        (r.level >= 80) OR
        (r.level = 60 AND p.division_id = activities.division_id)
      )
    )
  );

DROP POLICY IF EXISTS "activities_insert" ON activities;
CREATE POLICY "activities_insert" ON activities FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "activities_update" ON activities;
CREATE POLICY "activities_update" ON activities FOR UPDATE
  TO authenticated USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN roles r ON p.role_id = r.id
      WHERE p.id = auth.uid()
      AND r.level >= 60
    )
  ) WITH CHECK (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM profiles p
      JOIN roles r ON p.role_id = r.id
      WHERE p.id = auth.uid()
      AND r.level >= 60
    )
  );

DROP POLICY IF EXISTS "activities_delete" ON activities;
CREATE POLICY "activities_delete" ON activities FOR DELETE
  TO authenticated USING (auth.uid() = user_id AND status = 'draft');

-- ============================================
-- ATTACHMENTS POLICIES
-- ============================================
DROP POLICY IF EXISTS "attachments_select" ON attachments;
CREATE POLICY "attachments_select" ON attachments FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM activities WHERE activities.id = attachments.activity_id)
  );

DROP POLICY IF EXISTS "attachments_insert" ON attachments;
CREATE POLICY "attachments_insert" ON attachments FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = uploaded_by);

DROP POLICY IF EXISTS "attachments_delete" ON attachments;
CREATE POLICY "attachments_delete" ON attachments FOR DELETE
  TO authenticated USING (auth.uid() = uploaded_by);

-- ============================================
-- ACTIVITY LOGS POLICIES
-- ============================================
DROP POLICY IF EXISTS "activity_logs_select" ON activity_logs;
CREATE POLICY "activity_logs_select" ON activity_logs FOR SELECT
  TO authenticated USING (
    EXISTS (SELECT 1 FROM activities WHERE activities.id = activity_logs.activity_id)
  );

DROP POLICY IF EXISTS "activity_logs_insert" ON activity_logs;
CREATE POLICY "activity_logs_insert" ON activity_logs FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = performed_by);

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_roles_updated_at ON roles;
CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_divisions_updated_at ON divisions;
CREATE TRIGGER update_divisions_updated_at BEFORE UPDATE ON divisions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_activities_updated_at ON activities;
CREATE TRIGGER update_activities_updated_at BEFORE UPDATE ON activities
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  default_role uuid;
BEGIN
  SELECT id INTO default_role FROM roles WHERE name = 'staff' LIMIT 1;
  
  INSERT INTO profiles (id, email, full_name, role_id)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', 'New User'), default_role);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- REPORT VIEWS
-- ============================================

CREATE OR REPLACE VIEW monthly_report_view AS
SELECT 
  division_id,
  EXTRACT(YEAR FROM activity_date) AS year,
  EXTRACT(MONTH FROM activity_date) AS month,
  COUNT(*) AS total_activities,
  COUNT(*) FILTER (WHERE status = 'approved') AS approved_count,
  COUNT(*) FILTER (WHERE status = 'submitted') AS pending_count,
  COUNT(*) FILTER (WHERE status = 'rejected') AS rejected_count,
  MIN(activity_date) AS period_start,
  MAX(activity_date) AS period_end
FROM activities
WHERE status IN ('submitted', 'approved', 'rejected')
GROUP BY division_id, EXTRACT(YEAR FROM activity_date), EXTRACT(MONTH FROM activity_date);

CREATE OR REPLACE VIEW quarterly_report_view AS
SELECT 
  division_id,
  EXTRACT(YEAR FROM activity_date) AS year,
  DATE_PART('quarter', activity_date)::int AS quarter,
  COUNT(*) AS total_activities,
  COUNT(*) FILTER (WHERE status = 'approved') AS approved_count,
  COUNT(*) FILTER (WHERE status = 'submitted') AS pending_count,
  COUNT(*) FILTER (WHERE status = 'rejected') AS rejected_count,
  MIN(activity_date) AS period_start,
  MAX(activity_date) AS period_end
FROM activities
WHERE status IN ('submitted', 'approved', 'rejected')
GROUP BY division_id, EXTRACT(YEAR FROM activity_date), DATE_PART('quarter', activity_date);

CREATE OR REPLACE VIEW semester_report_view AS
SELECT 
  division_id,
  EXTRACT(YEAR FROM activity_date) AS year,
  CASE WHEN EXTRACT(MONTH FROM activity_date) <= 6 THEN 1 ELSE 2 END AS semester,
  COUNT(*) AS total_activities,
  COUNT(*) FILTER (WHERE status = 'approved') AS approved_count,
  COUNT(*) FILTER (WHERE status = 'submitted') AS pending_count,
  COUNT(*) FILTER (WHERE status = 'rejected') AS rejected_count,
  MIN(activity_date) AS period_start,
  MAX(activity_date) AS period_end
FROM activities
WHERE status IN ('submitted', 'approved', 'rejected')
GROUP BY division_id, EXTRACT(YEAR FROM activity_date), CASE WHEN EXTRACT(MONTH FROM activity_date) <= 6 THEN 1 ELSE 2 END;