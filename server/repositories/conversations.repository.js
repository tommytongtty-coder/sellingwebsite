import { getDb } from '../../database/connection';

export async function findByUserId(userId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT c.id, c.listing_id, c.buyer_id, c.seller_id, c.type, c.updated_at,
            l.title AS listing_title, l.price AS listing_price,
            l.status AS listing_status, l.product_id AS listing_product_id,
            l.buyin_status, l.buyin_counter_price, l.buyin_agreed_price,
            l.buyin_platform_fee, l.buyin_seller_payout, l.buyin_offer_changes,
            (SELECT o.status FROM offers o WHERE o.listing_id = l.id AND o.buyer_id = c.buyer_id ORDER BY o.created_at DESC LIMIT 1) AS offer_status,
            (SELECT o.amount FROM offers o WHERE o.listing_id = l.id AND o.buyer_id = c.buyer_id ORDER BY o.created_at DESC LIMIT 1) AS offer_amount,
            (SELECT li.image_url FROM listing_images li
               WHERE li.listing_id = l.id AND li.is_cover = TRUE
               LIMIT 1) AS listing_cover,
            CASE WHEN c.buyer_id = ? THEN s.display_name ELSE b.display_name END AS other_user_name,
            CASE WHEN c.buyer_id = ? THEN c.seller_id ELSE c.buyer_id END AS other_user_id,
            m.body AS last_message_body,
            m.created_at AS last_message_time,
            m.is_read AS last_message_read,
            (SELECT COUNT(*) FROM messages
              WHERE conversation_id = c.id AND sender_id != ? AND is_read = FALSE
            ) AS unread_count
       FROM conversations c
       JOIN listings l ON l.id = c.listing_id
       JOIN users b ON b.id = c.buyer_id
       JOIN users s ON s.id = c.seller_id
       LEFT JOIN messages m ON m.id = (
         SELECT m2.id FROM messages m2
          WHERE m2.conversation_id = c.id
          ORDER BY m2.created_at DESC, m2.id DESC LIMIT 1
       )
      WHERE c.type = 'admin_support' AND (c.buyer_id = ? OR c.seller_id = ?)
      ORDER BY c.updated_at DESC`,
    [userId, userId, userId, userId, userId]
  );
  return rows;
}

export async function findById(id) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT c.*, l.title AS listing_title, l.price AS listing_price,
            l.status AS listing_status, l.product_id AS listing_product_id,
            l.gpu_model AS listing_gpu_model, l.brand AS listing_brand,
            l.manufacturer AS listing_manufacturer, l.vram_gb AS listing_vram_gb,
            l.condition AS listing_condition, l.location AS listing_location,
            l.description AS listing_description, l.quantity AS listing_quantity,
            l.buyin_status, l.buyin_counter_price, l.buyin_agreed_price,
            l.buyin_platform_fee, l.buyin_seller_payout, l.buyin_offer_changes,
            (SELECT o.status FROM offers o WHERE o.listing_id = l.id AND o.buyer_id = c.buyer_id ORDER BY o.created_at DESC LIMIT 1) AS offer_status,
            (SELECT o.amount FROM offers o WHERE o.listing_id = l.id AND o.buyer_id = c.buyer_id ORDER BY o.created_at DESC LIMIT 1) AS offer_amount,
            (SELECT li.image_url FROM listing_images li
               WHERE li.listing_id = l.id AND li.is_cover = TRUE
               LIMIT 1) AS listing_cover,
            b.display_name AS buyer_name, s.display_name AS seller_name
       FROM conversations c
       JOIN listings l ON l.id = c.listing_id
       JOIN users b ON b.id = c.buyer_id
       JOIN users s ON s.id = c.seller_id
      WHERE c.id = ?`,
    [id]
  );
  return rows[0];
}

export async function create({ listing_id, buyer_id, seller_id, type = 'admin_support' }) {
  const pool = await getDb();
  // INSERT IGNORE + UNIQUE (listing_id, buyer_id) makes this idempotent
  await pool.query(
    `INSERT IGNORE INTO conversations (listing_id, buyer_id, seller_id, type)
     VALUES (?, ?, ?, ?)`,
    [listing_id, buyer_id, seller_id, type]
  );
  const [rows] = await pool.query(
    `SELECT * FROM conversations WHERE listing_id = ? AND buyer_id = ?`,
    [listing_id, buyer_id]
  );
  return rows[0];
}
