/*
  # Create Cohorts System

  ## Overview
  Creates a comprehensive system for managing cohorts (groups of disciples) with leaders and members.

  ## New Tables
  
  ### `cohorts`
  - `id` (uuid, primary key) - Unique identifier for the cohort
  - `name` (text) - Name of the cohort
  - `description` (text, nullable) - Description of the cohort
  - `leader_id` (uuid, nullable) - Foreign key to people table for cohort leader
  - `deputy_leader_id` (uuid, nullable) - Foreign key to people table for deputy leader
  - `created_at` (timestamptz) - Timestamp of creation
  - `updated_at` (timestamptz) - Timestamp of last update

  ### `cohort_members`
  - `id` (uuid, primary key) - Unique identifier for the membership
  - `cohort_id` (uuid) - Foreign key to cohorts table
  - `person_id` (uuid) - Foreign key to people table
  - `joined_at` (timestamptz) - Timestamp when member joined
  - Unique constraint on (cohort_id, person_id) to prevent duplicate memberships

  ## Security
  - Enable RLS on both tables
  - Add policies for authenticated users to read cohorts and members
  - Add policies for leaders and admins to manage cohorts and members

  ## Important Notes
  - Leaders and deputy leaders are selected from the people table
  - Cohort members are disciples from the people table
  - Each person can be in multiple cohorts
  - Each cohort can have only one leader and one deputy leader
*/

-- Create cohorts table
CREATE TABLE IF NOT EXISTS cohorts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  leader_id uuid REFERENCES people(id) ON DELETE SET NULL,
  deputy_leader_id uuid REFERENCES people(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create cohort_members junction table
CREATE TABLE IF NOT EXISTS cohort_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  joined_at timestamptz DEFAULT now(),
  UNIQUE(cohort_id, person_id)
);

-- Enable RLS
ALTER TABLE cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cohort_members ENABLE ROW LEVEL SECURITY;

-- Policies for cohorts table
CREATE POLICY "Authenticated users can view cohorts"
  ON cohorts FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Leaders and admins can insert cohorts"
  ON cohorts FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('leader', 'admin')
    )
  );

CREATE POLICY "Leaders and admins can update cohorts"
  ON cohorts FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('leader', 'admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('leader', 'admin')
    )
  );

CREATE POLICY "Leaders and admins can delete cohorts"
  ON cohorts FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('leader', 'admin')
    )
  );

-- Policies for cohort_members table
CREATE POLICY "Authenticated users can view cohort members"
  ON cohort_members FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Leaders and admins can insert cohort members"
  ON cohort_members FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('leader', 'admin')
    )
  );

CREATE POLICY "Leaders and admins can delete cohort members"
  ON cohort_members FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('leader', 'admin')
    )
  );

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_cohorts_leader_id ON cohorts(leader_id);
CREATE INDEX IF NOT EXISTS idx_cohorts_deputy_leader_id ON cohorts(deputy_leader_id);
CREATE INDEX IF NOT EXISTS idx_cohort_members_cohort_id ON cohort_members(cohort_id);
CREATE INDEX IF NOT EXISTS idx_cohort_members_person_id ON cohort_members(person_id);