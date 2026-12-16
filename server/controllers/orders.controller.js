import * as ordersService from '../services/orders.service';

const wrap = (fn) => async (req, res, next) => {
  try { res.json(await fn(req)); } catch (e) { next(e); }
};

export const getMyOrders = wrap((req) => ordersService.getMyOrders(req.auth.id));
export const getAllOrders = wrap(() => ordersService.getAllOrders());
export const getOrder = wrap((req) =>
  ordersService.getOrderForUser(Number(req.params.id), req.auth));
export const updateDelivery = wrap((req) =>
  ordersService.updateDelivery(Number(req.params.id), req.auth, req.body || {}));
export const submitPayment = wrap((req) =>
  ordersService.submitPayment(Number(req.params.id), req.auth, req.body || {}));
export const confirmPayment = wrap((req) =>
  ordersService.confirmPayment(Number(req.params.id), req.auth.id));
export const handover = wrap((req) =>
  ordersService.handover(Number(req.params.id), req.auth.id, req.body || {}));
export const complete = wrap((req) =>
  ordersService.complete(Number(req.params.id), req.auth));
