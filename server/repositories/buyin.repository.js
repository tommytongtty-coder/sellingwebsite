import { getDb } from '../../database/connection';

export async function getListing(id) {
  const pool = await getDb();
  const [rows] = await pool.query('SELECT * FROM listings WHERE id=?', [id]);
  return rows[0];
}
export async function updateListing(id, fields) {
  const pool = await getDb();
  const keys = Object.keys(fields);
  await pool.query(
    `UPDATE listings SET ${keys.map(k => `\`${k}\`=?`).join(',')} WHERE id=?`,
    [...keys.map(k => fields[k]), id]);
  return getListing(id);
}
export async function adminId() {
  const pool = await getDb();
  const [rows] = await pool.query("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1");
  return rows[0] && rows[0].id;
}
// Post a system note into the seller<->admin thread (existing chat only;
// this is not Point 4 notifications).
export async function postSellerAdminMessage(listing, senderId, body) {
  const pool = await getDb();
  const admin = await adminId();
  if (!admin || !senderId) return;
  const [rows] = await pool.query(
    `SELECT id FROM conversations WHERE listing_id=? AND type='admin_support'
      AND buyer_id=? AND seller_id=? LIMIT 1`, [listing.id, admin, listing.seller_id]);
  let convId = rows[0] && rows[0].id;
  if (!convId) {
    const [res] = await pool.query(
      `INSERT INTO conversations (listing_id,buyer_id,seller_id,type) VALUES (?,?,?,'admin_support')`,
      [listing.id, admin, listing.seller_id]);
    convId = res.insertId;
  }
  await pool.query(
    'INSERT INTO messages (conversation_id,sender_id,body) VALUES (?,?,?)',
    [convId, senderId, body]).catch(() => {});
}
