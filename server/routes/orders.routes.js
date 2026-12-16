import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth';
import * as c from '../controllers/orders.controller';

const router = Router();
// Point 2: orders (buyer <-> shop admin). Specific paths are
// registered before /:id so they are not swallowed by it.
router.get('/mine', requireAuth, c.getMyOrders);
router.get('/admin/all', requireAuth, requireAdmin, c.getAllOrders);
router.get('/:id', requireAuth, c.getOrder);
router.put('/:id/delivery', requireAuth, c.updateDelivery);
router.post('/:id/payment', requireAuth, c.submitPayment);
router.post('/:id/confirm-payment', requireAuth, requireAdmin, c.confirmPayment);
router.post('/:id/handover', requireAuth, requireAdmin, c.handover);
router.post('/:id/complete', requireAuth, c.complete);
export default router;
