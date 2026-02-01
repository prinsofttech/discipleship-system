/*
  # Fix Sessions Teacher ID Foreign Key RLS Issue

  ## Overview
  Fixes RLS policy issues when inserting sessions with teacher_id by ensuring
  the foreign key constraint can be validated without RLS blocking it.

  ## Changes
  1. Drop and recreate the sessions INSERT policy to allow proper teacher_id assignment
  2. Allow admins/leaders to set any valid teacher_id when creating sessions

  ## Security
  - Only admins and leaders can create sessions
  - They can assign any user as teacher (the system will validate the user exists)
*/

-- Drop existing insert policy
DROP POLICY IF EXISTS "Admins and leaders can create sessions" ON sessions;

-- Recreate insert policy with explicit teacher_id handling
CREATE POLICY "Admins and leaders can create sessions"
  ON sessions FOR INSERT
  TO authenticated
  WITH CHECK (
    -- User must be admin or leader
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE user_profiles.id = auth.uid() 
      AND user_profiles.role IN ('admin', 'leader')
    )
    -- No additional check on teacher_id - let the foreign key constraint handle validation
  );

-- Drop existing update policy with check
DROP POLICY IF EXISTS "Teachers can update own sessions" ON sessions;

-- Recreate update policy with proper teacher_id handling
CREATE POLICY "Teachers can update own sessions"
  ON sessions FOR UPDATE
  TO authenticated
  USING (
    teacher_id = auth.uid() OR
    created_by = auth.uid() OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  )
  WITH CHECK (
    teacher_id = auth.uid() OR
    created_by = auth.uid() OR
    EXISTS (
      SELECT 1 FROM user_profiles
      WHERE id = auth.uid() AND role IN ('admin', 'leader')
    )
  );
