import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth';
import * as c from '../controllers/buyin.controller';

const router = Router();
// Point 3 only: Admin buy-in. No orders / notifications routes.
router.post('/listings/:id/buyin-counter', requireAuth, requireAdmin, c.adminCounterBuyin);
router.post('/listings/:id/buyin-accept', requireAuth, c.sellerAcceptBuyin);
router.post('/listings/:id/buyin-reject', requireAuth, c.sellerRejectBuyin);
router.post('/listings/:id/buyin-receive', requireAuth, requireAdmin, c.adminReceiveBuyin);
router.post('/listings/:id/buyin-pay', requireAuth, requireAdmin, c.adminPaySeller);
export default router;
