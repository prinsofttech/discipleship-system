/*
  # Automatically Sync Sessions to Calendar Events

  ## Overview
  Creates a system to automatically sync sessions/classes to the calendar as events.

  ## 1. Changes
    - Add `session_id` column to `events` table to link events to sessions
    - Create trigger function to automatically create/update/delete calendar events when sessions change
    - Backfill existing sessions to the calendar

  ## 2. Functionality
    - When a session is created with a session_date, automatically create a calendar event
    - When a session is updated, update the corresponding calendar event
    - When a session is deleted, delete the corresponding calendar event
    - Sessions are displayed on the calendar with a distinct color

  ## 3. Security
    - Events inherit the created_by from the session
    - RLS policies already in place for events table
*/

-- Add session_id column to events table to link events to sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'events' AND column_name = 'session_id'
  ) THEN
    ALTER TABLE events ADD COLUMN session_id uuid REFERENCES sessions(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_events_session_id ON events(session_id);
  END IF;
END $$;

-- Create or replace function to sync session to calendar event
CREATE OR REPLACE FUNCTION sync_session_to_calendar()
RETURNS TRIGGER AS $$
BEGIN
  -- Handle INSERT: Create a new event if session has a date
  IF (TG_OP = 'INSERT') THEN
    IF NEW.session_date IS NOT NULL THEN
      INSERT INTO events (
        title,
        description,
        start_time,
        end_time,
        location,
        event_type,
        color,
        all_day,
        session_id,
        created_by
      ) VALUES (
        NEW.title,
        NEW.description,
        NEW.session_date,
        NEW.session_date + (NEW.duration_minutes || ' minutes')::interval,
        NEW.location,
        'Session',
        '#10B981', -- Green color for sessions
        false,
        NEW.id,
        COALESCE(NEW.created_by, NEW.teacher_id)
      );
    END IF;
    RETURN NEW;
  END IF;

  -- Handle UPDATE: Update or create/delete event based on changes
  IF (TG_OP = 'UPDATE') THEN
    -- If session_date was removed, delete the event
    IF OLD.session_date IS NOT NULL AND NEW.session_date IS NULL THEN
      DELETE FROM events WHERE session_id = NEW.id;
    
    -- If session_date was added, create event
    ELSIF OLD.session_date IS NULL AND NEW.session_date IS NOT NULL THEN
      INSERT INTO events (
        title,
        description,
        start_time,
        end_time,
        location,
        event_type,
        color,
        all_day,
        session_id,
        created_by
      ) VALUES (
        NEW.title,
        NEW.description,
        NEW.session_date,
        NEW.session_date + (NEW.duration_minutes || ' minutes')::interval,
        NEW.location,
        'Session',
        '#10B981',
        false,
        NEW.id,
        COALESCE(NEW.created_by, NEW.teacher_id)
      );
    
    -- If session details changed, update event
    ELSIF NEW.session_date IS NOT NULL THEN
      UPDATE events
      SET
        title = NEW.title,
        description = NEW.description,
        start_time = NEW.session_date,
        end_time = NEW.session_date + (NEW.duration_minutes || ' minutes')::interval,
        location = NEW.location,
        updated_at = now()
      WHERE session_id = NEW.id;
    END IF;
    
    RETURN NEW;
  END IF;

  -- Handle DELETE: Event will be automatically deleted by ON DELETE CASCADE
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on sessions table
DROP TRIGGER IF EXISTS trigger_sync_session_to_calendar ON sessions;
CREATE TRIGGER trigger_sync_session_to_calendar
  AFTER INSERT OR UPDATE OR DELETE ON sessions
  FOR EACH ROW
  EXECUTE FUNCTION sync_session_to_calendar();

-- Backfill existing sessions to calendar
INSERT INTO events (
  title,
  description,
  start_time,
  end_time,
  location,
  event_type,
  color,
  all_day,
  session_id,
  created_by
)
SELECT
  s.title,
  s.description,
  s.session_date,
  s.session_date + (s.duration_minutes || ' minutes')::interval,
  s.location,
  'Session',
  '#10B981',
  false,
  s.id,
  COALESCE(s.created_by, s.teacher_id)
FROM sessions s
WHERE s.session_date IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM events e WHERE e.session_id = s.id
  );
