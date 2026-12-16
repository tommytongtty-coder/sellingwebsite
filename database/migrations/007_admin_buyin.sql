-- 007: Point 3 only — Admin buy-in flow.
-- Seller asks a price -> admin counters -> seller accepts/rejects ->
-- admin receives item -> admin pays seller manually (platform fee logic
-- kept: payout = agreed price - 2% platform fee) -> item is shop-owned
-- and listed active. Points 2 (orders) and 4 (notifications) are NOT
-- included; Lai reviews Point 3 first.
-- Idempotent (information_schema checks). Run on real DB only after
-- Lai approval and backup; NOT run on tungs database.


SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_status ENUM(''none'',''countered'',''accepted'',''rejected'',''received'',''paid'',''owned'') NOT NULL DEFAULT ''none''',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_status');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_ask_price DECIMAL(10,2) NULL',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_ask_price');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_counter_price DECIMAL(10,2) NULL',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_counter_price');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_agreed_price DECIMAL(10,2) NULL',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_agreed_price');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_platform_fee DECIMAL(10,2) NULL',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_platform_fee');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_seller_payout DECIMAL(10,2) NULL',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_seller_payout');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_received_at TIMESTAMP NULL',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_received_at');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE listings ADD COLUMN buyin_paid_at TIMESTAMP NULL',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'listings' AND COLUMN_NAME = 'buyin_paid_at');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Existing active/sold listings are already shop stock.
UPDATE listings SET buyin_status='owned', buyin_ask_price=COALESCE(buyin_ask_price, price)
 WHERE status IN ('active','sold') AND buyin_status='none';
UPDATE listings SET buyin_ask_price=COALESCE(buyin_ask_price, price) WHERE buyin_ask_price IS NULL;
