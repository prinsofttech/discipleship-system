/*
  # Add Profile Details to People Table

  1. Changes
    - Add `profile_details` column to `people` table
    - This field stores type-specific information:
      - For 'Company': Company name
      - For 'Minister': Ministry role (e.g., Gospel Minister, Pastor)
      - For 'Ministry': Ministry name
      - For 'Organisation': Organisation details
      - For 'Politician': Political details
      - For 'Individual': Not used
  
  2. Notes
    - Nullable text column
    - Can be updated as needed
*/

-- Add profile_details column
ALTER TABLE people 
ADD COLUMN IF NOT EXISTS profile_details text;
