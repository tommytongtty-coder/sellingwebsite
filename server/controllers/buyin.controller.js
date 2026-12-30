import * as svc from '../services/buyin.service';
const wrap = (fn) => async (req, res, next) => {
  try { res.json(await fn(req)); } catch (e) { next(e); }
};
export const adminCounterBuyin = wrap((req) => svc.adminCounterBuyin(req.params.id, req.body.amount, req.auth.id, req.body.changes));
export const sellerAcceptBuyin = wrap((req) => svc.sellerAcceptBuyin(req.params.id, req.auth.id));
export const sellerRejectBuyin = wrap((req) => svc.sellerRejectBuyin(req.params.id, req.auth.id));
export const adminReceiveBuyin = wrap((req) => svc.adminReceiveBuyin(req.params.id, req.auth.id));
export const adminPaySeller = wrap((req) => svc.adminPaySeller(req.params.id, req.auth.id));
