import { getDb } from '../../database/connection';

// Point 2: orders. Buyer <-> shop admin only; no seller fields are
// ever selected here, so an order can never expose the seller.

const SELECT = `
  SELECT o.*, l.title AS listing_title, u.display_name AS buyer_name
    FROM orders o
    JOIN listings l ON l.id = o.listing_id
    JOIN users u ON u.id = o.buyer_id`;

export async function findById(id) {
  const pool = await getDb();
  const [rows] = await pool.query(`${SELECT} WHERE o.id = ?`, [id]);
  return rows[0] || null;
}

export async function findByOfferId(offerId) {
  const pool = await getDb();
  const [rows] = await pool.query(`${SELECT} WHERE o.offer_id = ?`, [offerId]);
  return rows[0] || null;
}

export async function findByBuyerId(buyerId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `${SELECT} WHERE o.buyer_id = ? ORDER BY o.created_at DESC, o.id DESC`,
    [buyerId]
  );
  return rows;
}

export async function findAll() {
  const pool = await getDb();
  const [rows] = await pool.query(
    `${SELECT} ORDER BY o.created_at DESC, o.id DESC`
  );
  return rows;
}

// A listing can only be sold once: any non-cancelled order for it
// (from another offer) blocks creating a second order.
export async function findActiveByListingId(listingId, excludeOfferId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT * FROM orders
      WHERE listing_id = ? AND status <> 'cancelled' AND offer_id <> ?
      ORDER BY id ASC LIMIT 1`,
    [listingId, excludeOfferId || 0]
  );
  return rows[0] || null;
}

export async function create(data) {
  const pool = await getDb();
  // order_number is NOT NULL UNIQUE: insert a per-offer placeholder,
  // then set the human-readable number from the new id (same
  // pattern as offers.ref_number).
  const [result] = await pool.query(
    `INSERT INTO orders
       (order_number, offer_id, listing_id, buyer_id, product_id,
        agreed_amount, platform_fee, install_fee, total_amount,
        delivery_method, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment')`,
    [
      'ORD-TMP-' + data.offer_id,
      data.offer_id, data.listing_id, data.buyer_id, data.product_id || null,
      data.agreed_amount, data.platform_fee, data.install_fee, data.total_amount,
      data.delivery_method || 'meetup',
    ]
  );
  const orderNumber = 'ORD-' + String(result.insertId).padStart(6, '0');
  await pool.query('UPDATE orders SET order_number = ? WHERE id = ?',
    [orderNumber, result.insertId]);
  return findById(result.insertId);
}

const UPDATABLE = [
  'delivery_method', 'delivery_name', 'delivery_phone', 'delivery_address',
  'payment_method', 'payment_reference', 'status', 'sf_tracking_number',
  'paid_at', 'completed_at',
];

export async function update(id, fields) {
  const pool = await getDb();
  const sets = [];
  const vals = [];
  for (const key of UPDATABLE) {
    if (fields[key] !== undefined) {
      sets.push(`${key} = ?`);
      vals.push(fields[key]);
    }
  }
  if (sets.length === 0) return findById(id);
  vals.push(id);
  await pool.query(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`, vals);
  return findById(id);
}

export async function markListingSold(listingId) {
  const pool = await getDb();
  await pool.query("UPDATE listings SET status = 'sold' WHERE id = ?", [listingId]);
}
