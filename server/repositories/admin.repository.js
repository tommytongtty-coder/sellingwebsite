import { getDb } from '../../database/connection';

export async function getAllListings() {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT l.*, u.display_name AS seller_name,
            c.name AS category,
            (SELECT li.image_url FROM listing_images li
               WHERE li.listing_id = l.id AND li.is_cover = TRUE
               LIMIT 1) AS cover_image
       FROM listings l
       LEFT JOIN users u ON u.id = l.seller_id
       LEFT JOIN categories c ON c.id = l.category_id
      ORDER BY l.created_at DESC`
  );
  return rows;
}

export async function getListingById(id) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT l.*, u.display_name AS seller_name,
            c.name AS category
       FROM listings l
       LEFT JOIN users u ON u.id = l.seller_id
       LEFT JOIN categories c ON c.id = l.category_id
      WHERE l.id = ?`,
    [id]
  );
  return rows[0];
}

// Columns an admin may edit from the console. Keys are validated against this
// list because they are interpolated into the SET clause as column names and
// cannot be passed as query parameters.
const EDITABLE_COLUMNS = [
  'title', 'price', 'condition', 'location', 'gpu_model', 'brand',
  'manufacturer', 'vram_gb', 'description', 'quantity', 'status',
  'is_certified', 'is_fixed_price', 'allow_meetup', 'allow_delivery',
];

export async function updateListing(id, data, adminId) {
  const entries = Object.entries(data).filter(([key]) => EDITABLE_COLUMNS.includes(key));
  if (entries.length === 0) {
    const err = new Error('No editable fields provided');
    err.status = 400;
    throw err;
  }

  const pool = await getDb();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [before] = await conn.query('SELECT * FROM listings WHERE id = ?', [id]);
    if (data.status === 'active' && before[0] && before[0].buyin_status !== 'owned') {
      const e = new Error('未完成買入流程唔可以上架'); e.status = 409; throw e;
    }

    const fields = entries.map(([key]) => `\`${key}\` = ?`).join(', ');
    const values = entries.map(([, value]) => value);
    await conn.query(`UPDATE listings SET ${fields} WHERE id = ?`, [...values, id]);

    const [after] = await conn.query('SELECT * FROM listings WHERE id = ?', [id]);

    await conn.query(
      `INSERT INTO admin_logs (admin_id, action, target_table, target_id, old_value, new_value)
       VALUES (?, 'update_listing', 'listings', ?, ?, ?)`,
      [adminId, id, JSON.stringify(before[0]), JSON.stringify(after[0])]
    );

    await conn.commit();
    return after[0];
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function approveListing(id, adminId) {
  const pool = await getDb();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT buyin_status FROM listings WHERE id = ?', [id]);
    if (!rows[0]) { const e = new Error('Listing not found'); e.status = 404; throw e; }
    if (rows[0].buyin_status !== 'owned') {
      const e = new Error('未完成買入流程（還價→賣家接受→收貨→付款）唔可以上架');
      e.status = 409; throw e;
    }
    await conn.query(
      'UPDATE listings SET status = ?, is_certified = TRUE WHERE id = ?',
      ['active', id]
    );

    await conn.query(
      `INSERT INTO admin_logs (admin_id, action, target_table, target_id, new_value)
       VALUES (?, 'approve_listing', 'listings', ?, ?)`,
      [adminId, id, JSON.stringify({ status: 'active', is_certified: true })]
    );

    await conn.commit();
    return getListingById(id);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function rejectListing(id, adminId) {
  const pool = await getDb();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      'UPDATE listings SET status = ? WHERE id = ?',
      ['rejected', id]
    );

    await conn.query(
      `INSERT INTO admin_logs (admin_id, action, target_table, target_id, new_value)
       VALUES (?, 'reject_listing', 'listings', ?, ?)`,
      [adminId, id, JSON.stringify({ status: 'rejected' })]
    );

    await conn.commit();
    return getListingById(id);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function getLogs() {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT al.*, u.display_name AS admin_name
       FROM admin_logs al
       LEFT JOIN users u ON u.id = al.admin_id
      ORDER BY al.created_at DESC`
  );
  return rows;
}

export async function getConversations() {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT cv.*,
            b.display_name AS buyer_name,
            s.display_name AS seller_name,
            l.title AS listing_title,
            l.price AS listing_price,
            l.status AS listing_status,
            l.gpu_model AS listing_gpu_model,
            l.brand AS listing_brand,
            l.vram_gb AS listing_vram_gb,
            l.condition AS listing_condition,
            l.location AS listing_location,
            l.description AS listing_description,
            l.product_id AS listing_product_id,
            l.buyin_status, l.buyin_ask_price, l.buyin_counter_price,
            l.buyin_offer_changes,
            (SELECT li.image_url FROM listing_images li
               WHERE li.listing_id = l.id AND li.is_cover = TRUE
               LIMIT 1) AS listing_cover,
            m.body AS last_message_body,
            m.created_at AS last_message_time,
            (SELECT COUNT(*) FROM messages
              WHERE conversation_id = cv.id AND sender_id != cv.buyer_id AND is_read = FALSE
            ) AS unread_count
       FROM conversations cv
       LEFT JOIN users b ON b.id = cv.buyer_id
       LEFT JOIN users s ON s.id = cv.seller_id
       LEFT JOIN listings l ON l.id = cv.listing_id
       LEFT JOIN messages m ON m.id = (
         SELECT m2.id FROM messages m2
          WHERE m2.conversation_id = cv.id
          ORDER BY m2.created_at DESC, m2.id DESC LIMIT 1
       )
      ORDER BY cv.updated_at DESC`
  );
  return rows;
}

export async function getQuickReplies(adminId, tabType) {
  const pool = await getDb();
  const [rows] = await pool.query(
    'SELECT replies FROM admin_quick_replies WHERE admin_id = ? AND tab_type = ?',
    [adminId, tabType]
  );
  if (rows.length === 0) return null;
  return typeof rows[0].replies === 'string' ? JSON.parse(rows[0].replies) : rows[0].replies;
}

export async function setQuickReplies(adminId, tabType, replies) {
  const pool = await getDb();
  await pool.query(
    `INSERT INTO admin_quick_replies (admin_id, tab_type, replies)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE replies = VALUES(replies)`,
    [adminId, tabType, JSON.stringify(replies)]
  );
  return replies;
}
