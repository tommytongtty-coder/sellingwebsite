-- ============================================================
-- Migration 006 — Record schema that exists in production / code
-- ============================================================
-- The production (tungs) database and the application code already use:
--   * admin_quick_replies table (per-admin quick replies)
--   * negotiation_events table (offer negotiation history)
--   * offers.offered_by / delivery / payment / installation / ref_number
--   * offers.status = 'countered'
-- but no migration recorded them, so a database rebuilt from migrations
-- 002-005 would be missing them and the app would fail.
--
-- This migration is IDEMPOTENT: safe to run more than once, and safe to
-- run against a database that already has some or all of these objects
-- (e.g. production). It does not delete or overwrite existing data;
-- backfills only fill NULLs.
--
-- WARNING: run manually against the target database only after backup
-- and approval. It has NOT been run against the production (tungs)
-- database. Runs against the database selected by the connection.
-- ============================================================

-- ── 1. admin_quick_replies ──────────────────────────────────
CREATE TABLE IF NOT EXISTS admin_quick_replies (
  admin_id   INT         NOT NULL,
  tab_type   VARCHAR(50) NOT NULL,
  replies    JSON        NOT NULL,
  updated_at TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (admin_id, tab_type),
  CONSTRAINT fk_quick_replies_admin
    FOREIGN KEY (admin_id) REFERENCES users(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 2. negotiation_events ───────────────────────────────────
CREATE TABLE IF NOT EXISTS negotiation_events (
  id         INT         AUTO_INCREMENT PRIMARY KEY,
  offer_id   INT         NOT NULL,
  event_type VARCHAR(50) NOT NULL,
  actor_id   INT         NOT NULL,
  data       JSON        NULL,
  created_at TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_negotiation_events_offer
    FOREIGN KEY (offer_id) REFERENCES offers(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_negotiation_events_actor
    FOREIGN KEY (actor_id) REFERENCES users(id),
  INDEX idx_negotiation_events_offer (offer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ── 3. offers extra columns (add only if missing) ───────────
SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE offers ADD COLUMN offered_by INT NULL AFTER buyer_id',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'offers' AND COLUMN_NAME = 'offered_by');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE offers ADD COLUMN delivery VARCHAR(20) NOT NULL DEFAULT ''meetup'' AFTER message',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'offers' AND COLUMN_NAME = 'delivery');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE offers ADD COLUMN payment VARCHAR(20) NOT NULL DEFAULT ''payme'' AFTER delivery',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'offers' AND COLUMN_NAME = 'payment');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE offers ADD COLUMN installation BOOLEAN NOT NULL DEFAULT FALSE AFTER payment',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'offers' AND COLUMN_NAME = 'installation');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE offers ADD COLUMN ref_number VARCHAR(20) NULL AFTER installation',
  'SELECT 1') FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'offers' AND COLUMN_NAME = 'ref_number');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── 4. offers.status: add 'countered' (safe to re-run) ──────
ALTER TABLE offers
  MODIFY COLUMN status ENUM('pending','accepted','rejected','withdrawn','countered')
    NOT NULL DEFAULT 'pending';

-- ── 5. Backfill NULLs only ──────────────────────────────────
UPDATE offers SET offered_by = buyer_id WHERE offered_by IS NULL;
UPDATE offers
   SET ref_number = CONCAT('NEG-', LPAD(id, 6, '0'))
 WHERE ref_number IS NULL;

-- ── 6. Unique index on ref_number (add only if missing) ─────
SET @sql = (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE offers ADD UNIQUE INDEX idx_offers_ref_number (ref_number)',
  'SELECT 1') FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'offers' AND INDEX_NAME = 'idx_offers_ref_number');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
