/*
  # Create Sessions/Classes System with Department and Teacher Assignment

  ## Overview
  Complete sessions system for managing classes/lessons with department assignments, teacher assignments, and participant tracking.

  ## 1. New Tables

  ### `sessions`
  - `id` (uuid, primary key)
  - `title` (text) - Session/class title
  - `description` (text) - Session description
  - `department_id` (uuid, references departments) - Which department this session is for
  - `teacher_id` (uuid, references user_profiles) - Assigned teacher/leader
  - `session_date` (timestamptz) - When the session is scheduled
  - `duration_minutes` (integer) - Session duration
  - `location` (text) - Where the session will be held
  - `max_participants` (integer) - Maximum number of participants
  - `level` (text) - Difficulty level: 'beginner', 'intermediate', 'advanced'
  - `status` (text) - Status: 'scheduled', 'in_progress', 'completed', 'cancelled'
  - `is_published` (boolean) - Whether session is visible to members
  - `content` (text) - Session content/materials
  - `created_by` (uuid, references user_profiles) - Who created the session
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `session_enrollments`
  - `id` (uuid, primary key)
  - `session_id` (uuid, references sessions) - The session
  - `user_id` (uuid, references user_profiles) - Enrolled user
  - `enrolled_at` (timestamptz) - When they enrolled
  - `attendance_status` (text) - Status: 'enrolled', 'attended', 'absent', 'cancelled'
  - `notes` (text) - Personal notes
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ## 2. Security (Row Level Security)

  ### Sessions Table Policies:
  - Everyone can view published sessions
  - Teachers can view their own sessions (published or not)
  - Admins and leaders can create/manage sessions
  - Teachers can update their own sessions

  ### Session Enrollments Policies:
  - Users can view their own enrollments
  - Teachers can view enrollments for their sessions
  - Users can enroll themselves
  - Teachers/admins can manage enrollments for their sessions

  ## 3. Important Notes
  1. All foreign keys use ON DELETE CASCADE or SET NULL appropriately
  2. Default values set for timestamps and boolean fields
  3. Unique constraint on session_enrollments prevents duplicate enrollments
  4. Indexes added for frequently queried foreign keys
  5. Status checks ensure valid values
*/

-- Create sessions table
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  department_id uuid REFERENCES departments(id) ON DELETE SET NULL,
  teacher_id uuid REFERENCES user_profiles(id) ON DELETE SET NULL,
  session_date timestamptz,
  duration_minutes integer DEFAULT 60,
  location text,
  max_participants integer,
  level text DEFAULT 'beginner' CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  status text DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
  is_published boolean DEFAULT false,
  content text,
  created_by uuid REFERENCES user_profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create session_enrollments table
CREATE TABLE IF NOT EXISTS session_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  enrolled_at timestamptz DEFAULT now(),
  attendance_status text DEFAULT 'enrolled' CHECK (attendance_status IN ('enrolled', 'attended', 'absent', 'cancelled')),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(session_id, user_id)
);

-- Create indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_sessions_department_id ON sessions(department_id);
CREATE INDEX IF NOT EXISTS idx_sessions_teacher_id ON sessions(teacher_id);
CREATE INDEX IF NOT EXISTS idx_sessions_created_by ON sessions(created_by);
CREATE INDEX IF NOT EXISTS idx_sessions_session_date ON sessions(session_date);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_session_enrollments_session_id ON session_enrollments(session_id);
CREATE INDEX IF NOT EXISTS idx_session_enrollments_user_id ON session_enrollments(user_id);

-- Enable Row Level Security
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_enrollments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for sessions

-- Anyone can view published sessions
CREATE POLICY "Anyone can view published sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (
    is_published = true OR
    teacher_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

-- Admins and leaders can create sessions
CREATE POLICY "Admins and leaders can create sessions"
  ON sessions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

-- Teachers can update their own sessions, admins/leaders can update any
CREATE POLICY "Teachers can update own sessions"
  ON sessions FOR UPDATE
  TO authenticated
  USING (
    teacher_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  )
  WITH CHECK (
    teacher_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );

-- Admins can delete sessions
CREATE POLICY "Admins can delete sessions"
  ON sessions FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- RLS Policies for session_enrollments

-- Users can view their own enrollments
CREATE POLICY "Users can view own enrollments"
  ON session_enrollments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Teachers can view enrollments for their sessions
CREATE POLICY "Teachers can view session enrollments"
  ON session_enrollments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND teacher_id = auth.uid()
    )
  );

-- Admins can view all enrollments
CREATE POLICY "Admins can view all enrollments"
  ON session_enrollments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Users can enroll themselves in published sessions
CREATE POLICY "Users can enroll in published sessions"
  ON session_enrollments FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND is_published = true
    )
  );

-- Teachers can enroll users in their sessions, admins can enroll anyone
CREATE POLICY "Teachers and admins can enroll users"
  ON session_enrollments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND teacher_id = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Users can update their own enrollment
CREATE POLICY "Users can update own enrollment"
  ON session_enrollments FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Teachers can update enrollments for their sessions
CREATE POLICY "Teachers can update session enrollments"
  ON session_enrollments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND teacher_id = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Users can cancel their own enrollment
CREATE POLICY "Users can cancel own enrollment"
  ON session_enrollments FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Teachers and admins can remove enrollments
CREATE POLICY "Teachers and admins can remove enrollments"
  ON session_enrollments FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND teacher_id = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );