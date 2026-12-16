-- ============================================================
-- Migration 008 — Point 2: orders (buyer <-> shop admin sale)
-- ============================================================
-- When a buyer accepts the admin counter-offer on a shop-owned
-- (buyin_status='owned', status='active') listing, an order is
-- created: buyer pays manually (FPS / bank transfer), admin
-- confirms payment, hands over (meetup or SF Express), then the
-- order completes and the listing becomes 'sold'. The original
-- seller is never involved in / exposed by an order.
--
-- Idempotent: CREATE TABLE IF NOT EXISTS, safe to re-run.
-- Run on the real (tungs) database only after Lai approval and
-- backup; NOT run there yet. Runs against the database selected
-- by the connection.
-- ============================================================

CREATE TABLE IF NOT EXISTS orders (
  id                 INT            AUTO_INCREMENT PRIMARY KEY,
  order_number       VARCHAR(20)    NOT NULL UNIQUE,
  offer_id           INT            NOT NULL UNIQUE,
  listing_id         INT            NOT NULL,
  buyer_id           INT            NOT NULL,
  product_id         VARCHAR(10)    NULL,
  agreed_amount      DECIMAL(10,2)  NOT NULL,
  platform_fee       DECIMAL(10,2)  NOT NULL DEFAULT 0,
  install_fee        DECIMAL(10,2)  NOT NULL DEFAULT 0,
  total_amount       DECIMAL(10,2)  NOT NULL,
  delivery_method    ENUM('meetup','sf_express') NOT NULL DEFAULT 'meetup',
  delivery_name      VARCHAR(100)   NULL,
  delivery_phone     VARCHAR(20)    NULL,
  delivery_address   VARCHAR(500)   NULL,
  payment_method     ENUM('fps','bank_transfer') NULL,
  payment_reference  VARCHAR(100)   NULL,
  status             ENUM('pending_payment','payment_submitted','paid',
                          'handover','completed','cancelled')
                     NOT NULL DEFAULT 'pending_payment',
  sf_tracking_number VARCHAR(50)    NULL,
  paid_at            TIMESTAMP      NULL,
  completed_at       TIMESTAMP      NULL,
  created_at         TIMESTAMP      DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP      DEFAULT CURRENT_TIMESTAMP
                                    ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_offer
    FOREIGN KEY (offer_id) REFERENCES offers(id),
  CONSTRAINT fk_orders_listing
    FOREIGN KEY (listing_id) REFERENCES listings(id),
  CONSTRAINT fk_orders_buyer
    FOREIGN KEY (buyer_id) REFERENCES users(id),
  INDEX idx_orders_buyer (buyer_id),
  INDEX idx_orders_status (status),
  INDEX idx_orders_listing (listing_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
