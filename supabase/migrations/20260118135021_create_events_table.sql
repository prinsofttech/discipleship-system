/*
  # Create Events Calendar System

  1. New Tables
    - `events`
      - `id` (uuid, primary key)
      - `title` (text, required) - Event title
      - `description` (text, optional) - Event description
      - `start_time` (timestamptz, required) - Event start date and time
      - `end_time` (timestamptz, required) - Event end date and time
      - `location` (text, optional) - Event location
      - `event_type` (text, optional) - Type/category of event
      - `color` (text, optional) - Display color for the event
      - `all_day` (boolean, default false) - Whether event is all-day
      - `meeting_type` (text, optional) - Link to meeting types if applicable
      - `created_by` (uuid, references user_profiles)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `events` table
    - Add policy for authenticated users to view all events
    - Add policy for authenticated users to create events
    - Add policy for users to update their own events
    - Add policy for users to delete their own events
*/

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  location text,
  event_type text,
  color text DEFAULT '#3B82F6',
  all_day boolean DEFAULT false,
  meeting_type text,
  created_by uuid REFERENCES user_profiles(id) NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view all events"
  ON events
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create events"
  ON events
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update their own events"
  ON events
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can delete their own events"
  ON events
  FOR DELETE
  TO authenticated
  USING (auth.uid() = created_by);

CREATE INDEX IF NOT EXISTS idx_events_start_time ON events(start_time);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON events(created_by);