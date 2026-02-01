/*
  # Fix Sessions Teacher Reference to People Table

  ## Overview
  Changes the teacher_id foreign key in sessions table from user_profiles to people table.
  The frontend uses the people table for teacher selection, not user_profiles.

  ## Changes
  1. Drop existing teacher_id foreign key constraint
  2. Add new teacher_id foreign key constraint referencing people table
  3. Update RLS policies to work with the people table reference

  ## Security
  - Maintains existing RLS policies with proper access control
*/

-- Drop the existing foreign key constraint
ALTER TABLE sessions
DROP CONSTRAINT IF EXISTS sessions_teacher_id_fkey;

-- Add new foreign key constraint pointing to people table
ALTER TABLE sessions
ADD CONSTRAINT sessions_teacher_id_fkey
FOREIGN KEY (teacher_id) REFERENCES people(id) ON DELETE SET NULL;

-- Note: RLS policies don't need to change since teacher_id is just a UUID
-- and policies check user_profiles for role-based access, not the teacher_id itself
