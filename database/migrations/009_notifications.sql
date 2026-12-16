-- ============================================================
-- Migration 009 — Point 4: in-app notifications
-- ============================================================
-- Bell + unread count for buyer / seller / admin. Events are
-- written by the app (offers, buy-in, orders, chat). Seller
-- notifications never mention buyers; buyer notifications
-- never mention the original seller (shop admin model).
--
-- Idempotent: CREATE TABLE IF NOT EXISTS, safe to re-run.
-- Run on the real (tungs) database only after Lai approval and
-- backup; NOT run there yet. The app tolerates the table being
-- absent (notification writes are best-effort), so deploying
-- code before this migration will not break existing flows.
-- ============================================================

CREATE TABLE IF NOT EXISTS notifications (
  id         INT          AUTO_INCREMENT PRIMARY KEY,
  user_id    INT          NOT NULL,
  type       VARCHAR(50)  NOT NULL,
  title      VARCHAR(255) NOT NULL,
  body       VARCHAR(500) NULL,
  link       VARCHAR(255) NULL,
  is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_notifications_user_read (user_id, is_read),
  INDEX idx_notifications_user_created (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
