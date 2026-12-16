import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth';
import * as offersController from '../controllers/offers.controller';

const router = Router();

// Business model: buyers negotiate only with the shop admin. There is no
// seller-facing offer endpoint; legacy seller accept/reject/counter and
// listing-wide offer queries were removed.
router.get('/listing/:listingId/mine', requireAuth, offersController.getMyOfferForListing);
router.get('/:id/events', requireAuth, offersController.getOfferEvents);
router.post('/start', requireAuth, offersController.startNegotiation);
router.post('/', requireAuth, offersController.createOffer);
router.put('/:id', requireAuth, offersController.updateOffer);
router.post('/:id/admin-counter', requireAuth, requireAdmin, offersController.adminCounterOffer);
router.patch('/:id/accept-counter', requireAuth, offersController.acceptCounter);
router.post('/:id/buyer-counter', requireAuth, offersController.buyerCounter);

export default router;
