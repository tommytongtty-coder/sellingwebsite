import * as repo from '../repositories/notifications.repository';
import * as usersRepository from '../repositories/users.repository';

// Point 4: in-app notifications. Writes are best-effort: if the
// notifications table does not exist yet (migration 009 not run
// on that database) the main flow must still succeed.
export async function notify(userId, { type, title, body, link }) {
  if (!userId) return null;
  try {
    return await repo.create({ user_id: userId, type, title, body, link });
  } catch (e) {
    console.error('[notifications] write failed:', e.message);
    return null;
  }
}

export async function notifyAdmin(payload) {
  try {
    const admin = await usersRepository.findAdmin();
    if (!admin) return null;
    return notify(admin.id, payload);
  } catch (e) {
    console.error('[notifications] admin lookup failed:', e.message);
    return null;
  }
}

export async function listForUser(userId) {
  try {
    const [items, unread] = await Promise.all([
      repo.findByUserId(userId),
      repo.countUnread(userId),
    ]);
    return { items, unread };
  } catch (e) {
    // Table not migrated yet: bell simply shows nothing.
    return { items: [], unread: 0 };
  }
}

export async function markRead(id, userId) {
  const affected = await repo.markRead(id, userId);
  if (!affected) { const e = new Error('Notification not found'); e.status = 404; throw e; }
  return { ok: true };
}

export async function markAllRead(userId) {
  await repo.markAllRead(userId);
  return { ok: true };
}
