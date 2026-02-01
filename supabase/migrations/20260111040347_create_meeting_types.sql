/*
  # Create Meeting Types System

  1. New Tables
    - `meeting_types`
      - `id` (uuid, primary key)
      - `name` (text, unique) - Name of the meeting type (e.g., "Sunday Service", "Bible Study")
      - `description` (text, optional) - Description of the meeting type
      - `is_active` (boolean) - Whether this meeting type is currently in use
      - `display_order` (integer) - Order in which meeting types should be displayed
      - `created_at` (timestamptz) - When the meeting type was created
      - `updated_at` (timestamptz) - When the meeting type was last updated

  2. Security
    - Enable RLS on `meeting_types` table
    - Add policy for all authenticated users to read meeting types
    - Add policy for admin users to create, update, and delete meeting types

  3. Default Data
    - Insert default meeting types (Sunday Service, Wednesday Service, Bible Study, Prayer Meeting, Special Event)
*/

CREATE TABLE IF NOT EXISTS meeting_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  is_active boolean DEFAULT true NOT NULL,
  display_order integer DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE meeting_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active meeting types"
  ON meeting_types
  FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admins can insert meeting types"
  ON meeting_types
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update meeting types"
  ON meeting_types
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

CREATE POLICY "Admins can delete meeting types"
  ON meeting_types
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid()
      AND user_profiles.role = 'admin'
    )
  );

-- Insert default meeting types
INSERT INTO meeting_types (name, description, display_order) VALUES
  ('Sunday Service', 'Main weekly worship service', 1),
  ('Wednesday Service', 'Mid-week service', 2),
  ('Bible Study', 'Small group Bible study session', 3),
  ('Prayer Meeting', 'Dedicated prayer gathering', 4),
  ('Special Event', 'Special church events and activities', 5)
ON CONFLICT (name) DO NOTHING;