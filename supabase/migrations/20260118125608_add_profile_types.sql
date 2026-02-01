/*
  # Add Profile Types to People Table

  1. Changes
    - Add `profile_type` column to `people` table
    - Profile types: Individual, Company, Organisation, Politician, Minister, Ministry
    - Default value: 'Individual'
    - Update existing records to 'Individual'
  
  2. Data Migration
    - Set all existing people records to 'Individual' profile type
  
  3. Notes
    - Non-nullable column with default value
    - Uses CHECK constraint for data validation
*/

-- Add profile_type column with default value
ALTER TABLE people 
ADD COLUMN IF NOT EXISTS profile_type text NOT NULL DEFAULT 'Individual';

-- Add CHECK constraint to validate profile types
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'people_profile_type_check'
  ) THEN
    ALTER TABLE people
    ADD CONSTRAINT people_profile_type_check 
    CHECK (profile_type IN ('Individual', 'Company', 'Organisation', 'Politician', 'Minister', 'Ministry'));
  END IF;
END $$;

-- Update existing records to 'Individual' (in case default didn't apply)
UPDATE people 
SET profile_type = 'Individual' 
WHERE profile_type IS NULL OR profile_type = '';