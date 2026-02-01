/*
  # Update Session Enrollments to Reference People Table

  ## Overview
  Updates the session_enrollments table to reference the people table instead of user_profiles,
  aligning with the rest of the system where people is the main profile table.

  ## Changes Made

  1. **Schema Changes**
    - Drop existing foreign key constraint from session_enrollments.user_id to user_profiles
    - Rename user_id column to person_id for consistency
    - Add new foreign key constraint from session_enrollments.person_id to people table

  2. **RLS Policies Updated**
    - Update all policies to use person_id instead of user_id
    - Maintain security: users can still only see/manage their own enrollments
    - Teachers and admins retain their management permissions

  ## Important Notes
  1. Column renamed from user_id to person_id for consistency with other tables
  2. Foreign key now points to people table instead of user_profiles
  3. All existing RLS policies updated to reflect the new column name
*/

-- Drop existing foreign key constraint
ALTER TABLE session_enrollments 
DROP CONSTRAINT IF EXISTS session_enrollments_user_id_fkey;

-- Rename column from user_id to person_id
ALTER TABLE session_enrollments 
RENAME COLUMN user_id TO person_id;

-- Add new foreign key constraint to people table
ALTER TABLE session_enrollments 
ADD CONSTRAINT session_enrollments_person_id_fkey 
FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE;

-- Drop and recreate indexes
DROP INDEX IF EXISTS idx_session_enrollments_user_id;
CREATE INDEX IF NOT EXISTS idx_session_enrollments_person_id ON session_enrollments(person_id);

-- Update unique constraint
ALTER TABLE session_enrollments 
DROP CONSTRAINT IF EXISTS session_enrollments_session_id_user_id_key;

ALTER TABLE session_enrollments 
ADD CONSTRAINT session_enrollments_session_id_person_id_key 
UNIQUE(session_id, person_id);

-- Drop all existing RLS policies
DROP POLICY IF EXISTS "Users can view own enrollments" ON session_enrollments;
DROP POLICY IF EXISTS "Teachers can view session enrollments" ON session_enrollments;
DROP POLICY IF EXISTS "Admins can view all enrollments" ON session_enrollments;
DROP POLICY IF EXISTS "Users can enroll in published sessions" ON session_enrollments;
DROP POLICY IF EXISTS "Teachers and admins can enroll users" ON session_enrollments;
DROP POLICY IF EXISTS "Users can update own enrollment" ON session_enrollments;
DROP POLICY IF EXISTS "Teachers can update session enrollments" ON session_enrollments;
DROP POLICY IF EXISTS "Users can cancel own enrollment" ON session_enrollments;
DROP POLICY IF EXISTS "Teachers and admins can remove enrollments" ON session_enrollments;

-- Recreate RLS policies with updated column names

-- Users can view enrollments for their linked person
CREATE POLICY "Users can view own enrollments"
  ON session_enrollments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM people
      WHERE people.id = session_enrollments.person_id
      AND people.user_id = auth.uid()
    )
  );

-- Teachers can view enrollments for their sessions
CREATE POLICY "Teachers can view session enrollments"
  ON session_enrollments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND teacher_id IN (
        SELECT id FROM people WHERE user_id = auth.uid()
      )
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

-- Users can enroll their person in published sessions
CREATE POLICY "Users can enroll in published sessions"
  ON session_enrollments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM people
      WHERE people.id = session_enrollments.person_id
      AND people.user_id = auth.uid()
    ) AND
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND is_published = true
    )
  );

-- Teachers can enroll people in their sessions, admins can enroll anyone
CREATE POLICY "Teachers and admins can enroll users"
  ON session_enrollments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND teacher_id IN (
        SELECT id FROM people WHERE user_id = auth.uid()
      )
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Users can update their person's enrollment
CREATE POLICY "Users can update own enrollment"
  ON session_enrollments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM people
      WHERE people.id = session_enrollments.person_id
      AND people.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM people
      WHERE people.id = session_enrollments.person_id
      AND people.user_id = auth.uid()
    )
  );

-- Teachers can update enrollments for their sessions
CREATE POLICY "Teachers can update session enrollments"
  ON session_enrollments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND teacher_id IN (
        SELECT id FROM people WHERE user_id = auth.uid()
      )
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Users can cancel their person's enrollment
CREATE POLICY "Users can cancel own enrollment"
  ON session_enrollments FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM people
      WHERE people.id = session_enrollments.person_id
      AND people.user_id = auth.uid()
    )
  );

-- Teachers and admins can remove enrollments
CREATE POLICY "Teachers and admins can remove enrollments"
  ON session_enrollments FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sessions
      WHERE id = session_enrollments.session_id
      AND teacher_id IN (
        SELECT id FROM people WHERE user_id = auth.uid()
      )
    ) OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );