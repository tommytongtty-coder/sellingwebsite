import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import * as c from '../controllers/notifications.controller';

const router = Router();
// Point 4: notifications for the signed-in user (buyer, seller,
// or admin via the admin session token — same endpoint, the
// recipient is always req.auth.id).
router.get('/', requireAuth, c.list);
router.patch('/read-all', requireAuth, c.markAllRead);
router.patch('/:id/read', requireAuth, c.markRead);
export default router;
