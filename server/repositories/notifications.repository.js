import { getDb } from '../../database/connection';

// Point 4: in-app notifications, one row per recipient.
export async function create({ user_id, type, title, body, link }) {
  const pool = await getDb();
  const [result] = await pool.query(
    `INSERT INTO notifications (user_id, type, title, body, link)
     VALUES (?, ?, ?, ?, ?)`,
    [user_id, type, title, body || null, link || null]
  );
  const [rows] = await pool.query('SELECT * FROM notifications WHERE id = ?', [result.insertId]);
  return rows[0];
}

export async function findByUserId(userId, limit = 50) {
  const pool = await getDb();
  const [rows] = await pool.query(
    `SELECT * FROM notifications WHERE user_id = ?
      ORDER BY created_at DESC, id DESC LIMIT ?`,
    [userId, limit]
  );
  return rows;
}

export async function countUnread(userId) {
  const pool = await getDb();
  const [rows] = await pool.query(
    'SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = FALSE',
    [userId]
  );
  return Number(rows[0].c);
}

export async function markRead(id, userId) {
  const pool = await getDb();
  const [result] = await pool.query(
    'UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?',
    [id, userId]
  );
  return result.affectedRows;
}

export async function markAllRead(userId) {
  const pool = await getDb();
  const [result] = await pool.query(
    'UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE',
    [userId]
  );
  return result.affectedRows;
}
