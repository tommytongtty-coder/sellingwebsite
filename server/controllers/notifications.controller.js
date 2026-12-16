import * as svc from '../services/notifications.service';

const wrap = (fn) => async (req, res, next) => {
  try { res.json(await fn(req)); } catch (e) { next(e); }
};

export const list = wrap((req) => svc.listForUser(req.auth.id));
export const markRead = wrap((req) => svc.markRead(Number(req.params.id), req.auth.id));
export const markAllRead = wrap((req) => svc.markAllRead(req.auth.id));
