-- 010: Admin "更改 Offer" proposed listing-field changes.
-- Stored as JSON on the listing's buy-in offer only; the real listing
-- fields are NOT changed until the seller accepts the buy-in offer,
-- at which point the app applies the changes and clears this column.
-- Idempotent (information_schema check). Run on real DB only after
-- Lai approval and backup; NOT run on tungs database.

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_offer_changes JSON NULL',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_offer_changes');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
