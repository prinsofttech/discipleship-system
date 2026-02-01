/*
  # Fix Meeting Types RLS Policies

  1. Changes
    - Drop the restrictive SELECT policy that only shows active meeting types
    - Create a new SELECT policy that allows authenticated users to see all meeting types
    - This allows admins to view and manage both active and inactive meeting types

  2. Security
    - Authenticated users can view all meeting types (needed for admin management)
    - Only admins can create, update, or delete meeting types (unchanged)
*/

-- Drop the old restrictive SELECT policy
DROP POLICY IF EXISTS "Anyone can view active meeting types" ON meeting_types;

-- Create a new SELECT policy that allows authenticated users to see all meeting types
CREATE POLICY "Authenticated users can view all meeting types"
  ON meeting_types
  FOR SELECT
  TO authenticated
  USING (true);
