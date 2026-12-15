import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import * as offersController from '../controllers/offers.controller';

const router = Router();

router.get('/listing/:listingId', requireAuth, offersController.getOffersForListing);
router.get('/listing/:listingId/latest', requireAuth, offersController.getLatestOffer);
router.get('/listing/:listingId/mine', requireAuth, offersController.getMyOfferForListing);
router.get('/:id/events', requireAuth, offersController.getOfferEvents);
router.post('/start', requireAuth, offersController.startNegotiation);
router.post('/', requireAuth, offersController.createOffer);
router.put('/:id', requireAuth, offersController.updateOffer);
router.patch('/:id/status', requireAuth, offersController.updateOfferStatus);
router.patch('/:id/accept', requireAuth, offersController.acceptOffer);
router.patch('/:id/reject', requireAuth, offersController.rejectOffer);
router.post('/:id/counter', requireAuth, offersController.counterOffer);
router.post('/:id/admin-counter', requireAuth, offersController.adminCounterOffer);
router.patch('/:id/accept-counter', requireAuth, offersController.acceptCounter);
router.post('/:id/buyer-counter', requireAuth, offersController.buyerCounter);

export default router;
