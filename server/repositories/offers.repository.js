import { getDb } from '../../database/connection';

export async function findByListingId(listingId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT o.*, u.display_name AS buyer_name
       FROM offers o
       JOIN users u ON u.id = o.buyer_id
      WHERE o.listing_id = ?
      ORDER BY o.created_at DESC`,
    [listingId]
  );
  return rows;
}

export async function findByBuyerId(buyerId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT o.*, l.title AS listing_title, l.price AS listing_price
       FROM offers o
       JOIN listings l ON l.id = o.listing_id
      WHERE o.buyer_id = ?
      ORDER BY o.created_at DESC`,
    [buyerId]
  );
  return rows;
}

export async function findById(id) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT o.*, l.title AS listing_title, l.price AS listing_price,
            l.seller_id, u.display_name AS buyer_name
       FROM offers o
       JOIN listings l ON l.id = o.listing_id
       JOIN users u ON u.id = o.buyer_id
      WHERE o.id = ?`,
    [id]
  );
  return rows[0];
}

export async function findByBuyerAndListing(buyerId, listingId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT o.*, l.title AS listing_title, l.price AS listing_price,
            l.seller_id, u.display_name AS buyer_name
       FROM offers o
       JOIN listings l ON l.id = o.listing_id
       JOIN users u ON u.id = o.buyer_id
      WHERE o.buyer_id = ? AND o.listing_id = ?`,
    [buyerId, listingId]
  );
  return rows[0] || null;
}

export async function findLatestByListingId(listingId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT o.*, u.display_name AS buyer_name,
            l.title AS listing_title, l.price AS listing_price, l.seller_id
       FROM offers o
       JOIN users u ON u.id = o.buyer_id
       JOIN listings l ON l.id = o.listing_id
      WHERE o.listing_id = ? AND o.status IN ('pending','accepted','rejected')
      ORDER BY o.created_at DESC
      LIMIT 1`,
    [listingId]
  );
  return rows[0] || null;
}

export async function create({ listing_id, buyer_id, offered_by, amount, message, delivery, payment, installation }) {
  const pool = await getDb();
  const [result] = await pool.query(
    `INSERT INTO offers (listing_id, buyer_id, offered_by, amount, message, delivery, payment, installation)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [listing_id, buyer_id, offered_by || buyer_id, amount, message || null,
     delivery || 'meetup', payment || 'payme', installation ? 1 : 0]
  );
  // Generate and set ref_number based on the new ID
  const refNumber = 'NEG-' + String(result.insertId).padStart(6, '0');
  await pool.query('UPDATE offers SET ref_number = ? WHERE id = ?', [refNumber, result.insertId]);
  return findById(result.insertId);
}

export async function update(id, fields) {
  const pool = await getDb();
  const sets = [];
  const vals = [];
  for (const [key, val] of Object.entries(fields)) {
    if (['amount', 'delivery', 'payment', 'installation', 'status', 'message'].includes(key)) {
      sets.push(`${key} = ?`);
      vals.push(key === 'installation' ? (val ? 1 : 0) : val);
    }
  }
  if (sets.length === 0) return findById(id);
  vals.push(id);
  await pool.query(`UPDATE offers SET ${sets.join(', ')} WHERE id = ?`, vals);
  return findById(id);
}

export async function updateStatus(id, status) {
  const pool = await getDb();
  await pool.query(
    'UPDATE offers SET status = ? WHERE id = ?',
    [status, id]
  );
  return findById(id);
}

// ── Negotiation Events ──────────────────────────────────────────

export async function createEvent(offerId, eventType, actorId, data) {
  const pool = await getDb();
  const [result] = await pool.query(
    `INSERT INTO negotiation_events (offer_id, event_type, actor_id, data)
     VALUES (?, ?, ?, ?)`,
    [offerId, eventType, actorId, data ? JSON.stringify(data) : null]
  );
  const [rows] = await pool.query('SELECT * FROM negotiation_events WHERE id = ?', [result.insertId]);
  return rows[0];
}

export async function getEvents(offerId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT ne.*, u.display_name AS actor_name
       FROM negotiation_events ne
       JOIN users u ON u.id = ne.actor_id
      WHERE ne.offer_id = ?
      ORDER BY ne.created_at ASC`,
    [offerId]
  );
  return rows;
}

export async function getLatestCounter(offerId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT ne.*, u.display_name AS actor_name
       FROM negotiation_events ne
       JOIN users u ON u.id = ne.actor_id
      WHERE ne.offer_id = ? AND ne.event_type = 'counter'
      ORDER BY ne.created_at DESC
      LIMIT 1`,
    [offerId]
  );
  return rows[0] || null;
}
