-- ============================================================
-- Admin-only conversations (business model enforcement)
-- ============================================================
-- Sellers sell to the shop admin; only the admin sells to buyers.
-- Buyers and sellers must never talk or trade directly, so the legacy
-- 'buyer_seller' conversation type is removed.
--
-- WARNING: run manually against the target database only after backup
-- and approval. This deletes legacy buyer<->seller threads and their
-- messages. It has NOT been run against the production (tungs) database.
--
-- Runs against the database selected by the connection (via .env).

-- 1. Remove messages belonging to legacy direct buyer-seller threads.
DELETE m FROM messages m
  JOIN conversations c ON c.id = m.conversation_id
 WHERE c.type = 'buyer_seller';

-- 2. Remove the legacy direct buyer-seller threads themselves.
DELETE FROM conversations WHERE type = 'buyer_seller';

-- 3. Restrict the enum to admin threads only, defaulting new rows to it.
ALTER TABLE conversations
  MODIFY COLUMN type ENUM('admin_support') NOT NULL DEFAULT 'admin_support';
