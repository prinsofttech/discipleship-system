/*
  # Create Divisions Table

  1. New Tables
    - `divisions`
      - `id` (uuid, primary key)
      - `country` (text, not null)
      - `district` (text, not null)
      - `division` (text, not null)
      - `is_active` (boolean, default true)
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())
  
  2. Security
    - Enable RLS on `divisions` table
    - Add policies for authenticated users to read divisions
    - Add policies for admins to manage divisions
  
  3. Initial Data
    - Add Uganda districts and divisions
    - Kampala District with 5 divisions: Central, Kawempe, Makindye, Nakawa, Rubaga
  
  4. Notes
    - Composite unique constraint on country, district, and division
*/

-- Create divisions table
CREATE TABLE IF NOT EXISTS divisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country text NOT NULL,
  district text NOT NULL,
  division text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT divisions_unique UNIQUE (country, district, division)
);

-- Enable RLS
ALTER TABLE divisions ENABLE ROW LEVEL SECURITY;

-- Policies for reading divisions
CREATE POLICY "Anyone can view active divisions"
  ON divisions
  FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Policies for admins to manage divisions
CREATE POLICY "Admins can insert divisions"
  ON divisions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update divisions"
  ON divisions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete divisions"
  ON divisions
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Insert initial data for Uganda
INSERT INTO divisions (country, district, division) VALUES
  ('Uganda', 'Central', 'Central'),
  ('Uganda', 'Kampala', 'Kawempe'),
  ('Uganda', 'Kampala', 'Makindye'),
  ('Uganda', 'Kampala', 'Nakawa'),
  ('Uganda', 'Kampala', 'Rubaga')
ON CONFLICT (country, district, division) DO NOTHING;

-- Add division_id to people table
ALTER TABLE people 
ADD COLUMN IF NOT EXISTS division_id uuid REFERENCES divisions(id);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS people_division_id_idx ON people(division_id);
