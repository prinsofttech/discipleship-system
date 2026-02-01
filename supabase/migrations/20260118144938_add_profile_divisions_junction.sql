/*
  # Add Profile-Division Junction Table

  1. New Tables
    - `profile_divisions`
      - `id` (uuid, primary key)
      - `person_id` (uuid, references people) - The profile
      - `division_id` (uuid, references divisions) - The division/department
      - `created_at` (timestamptz) - When the association was created
      - `updated_at` (timestamptz) - Last update timestamp
  
  2. Security
    - Enable RLS on `profile_divisions` table
    - Add policies for authenticated users to read associations
    - Add policies for admins and leaders to manage associations
  
  3. Notes
    - Allows profiles to be associated with multiple divisions/departments
    - Composite unique constraint to prevent duplicate associations
    - The existing `division_id` column in `people` table can serve as the primary division
*/

-- Create profile_divisions junction table
CREATE TABLE IF NOT EXISTS profile_divisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  division_id uuid NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT profile_divisions_unique UNIQUE (person_id, division_id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS profile_divisions_person_id_idx ON profile_divisions(person_id);
CREATE INDEX IF NOT EXISTS profile_divisions_division_id_idx ON profile_divisions(division_id);

-- Enable RLS
ALTER TABLE profile_divisions ENABLE ROW LEVEL SECURITY;

-- Policies for reading associations
CREATE POLICY "Authenticated users can view profile divisions"
  ON profile_divisions
  FOR SELECT
  TO authenticated
  USING (true);

-- Policies for admins and leaders to manage associations
CREATE POLICY "Admins and leaders can insert profile divisions"
  ON profile_divisions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins and leaders can update profile divisions"
  ON profile_divisions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'leader')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'leader')
    )
  );

CREATE POLICY "Admins and leaders can delete profile divisions"
  ON profile_divisions
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role IN ('admin', 'leader')
    )
  );

-- Migrate existing division_id data to the junction table
INSERT INTO profile_divisions (person_id, division_id)
SELECT id, division_id
FROM people
WHERE division_id IS NOT NULL
ON CONFLICT (person_id, division_id) DO NOTHING;