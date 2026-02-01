/*
  # Add Coordinates to Divisions Table

  1. Changes
    - Add `latitude` column (numeric, nullable initially)
    - Add `longitude` column (numeric, nullable initially)
    - Update existing divisions with their respective coordinates

  2. Data Updates
    - Kampala Central: 0.324649, 32.56589
    - Kawempe: 0.3838755, 32.5121289
    - Rubaga: 0.3053143, 32.5043018
    - Makindye: 0.2667556, 32.5656267
    - Nakawa: 0.3476655, 32.587342

  3. Notes
    - Coordinates are stored as numeric type for precision
    - These coordinates represent the center points of each division in Kampala, Uganda
*/

-- Add latitude and longitude columns to divisions table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'divisions' AND column_name = 'latitude'
  ) THEN
    ALTER TABLE divisions ADD COLUMN latitude numeric(10, 7);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'divisions' AND column_name = 'longitude'
  ) THEN
    ALTER TABLE divisions ADD COLUMN longitude numeric(10, 7);
  END IF;
END $$;

-- Update existing divisions with their coordinates
UPDATE divisions SET latitude = 0.324649, longitude = 32.56589 WHERE division = 'Kampala Central' AND latitude IS NULL;
UPDATE divisions SET latitude = 0.3838755, longitude = 32.5121289 WHERE division = 'Kawempe' AND latitude IS NULL;
UPDATE divisions SET latitude = 0.3053143, longitude = 32.5043018 WHERE division = 'Rubaga' AND latitude IS NULL;
UPDATE divisions SET latitude = 0.2667556, longitude = 32.5656267 WHERE division = 'Makindye' AND latitude IS NULL;
UPDATE divisions SET latitude = 0.3476655, longitude = 32.587342 WHERE division = 'Nakawa' AND latitude IS NULL;