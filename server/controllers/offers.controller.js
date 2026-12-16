import * as offersService from '../services/offers.service';

export async function getMyOfferForListing(req, res, next) {
  try {
    const offer = await offersService.getMyOfferForListing(req.auth.id, req.params.listingId);
    res.json(offer);
  } catch (err) {
    next(err);
  }
}

export async function startNegotiation(req, res, next) {
  try {
    const { listing_id, amount, delivery, payment, installation } = req.body;
    if (!listing_id) return res.status(400).json({ error: 'listing_id is required' });
    const details = { amount, delivery, payment, installation };
    const result = await offersService.startNegotiation(listing_id, req.auth.id, details);
    res.status(result.created ? 201 : 200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createOffer(req, res, next) {
  try {
    const { listing_id, amount, delivery, payment, installation } = req.body;
    const result = await offersService.createOfferWithNotification({
      listing_id,
      buyer_id: req.auth.id,
      amount,
      delivery,
      payment,
      installation,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateOffer(req, res, next) {
  try {
    const result = await offersService.updateOfferWithNotification(
      Number(req.params.id),
      req.auth.id,
      req.body
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function adminCounterOffer(req, res, next) {
  try {
    const { amount } = req.body;
    const result = await offersService.adminCounterWithNotification(
      Number(req.params.id),
      req.auth.id,
      amount
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function acceptCounter(req, res, next) {
  try {
    const result = await offersService.acceptCounterOffer(
      Number(req.params.id),
      req.auth.id
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function buyerCounter(req, res, next) {
  try {
    const { amount } = req.body;
    const result = await offersService.buyerCounterOffer(
      Number(req.params.id),
      req.auth.id,
      amount
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getOfferEvents(req, res, next) {
  try {
    const offer = await offersService.getOfferById(req.params.id);
    if (!offer) return res.status(404).json({ error: 'Offer not found' });
    if (offer.buyer_id !== req.auth.id && req.auth.role !== 'admin') {
      return res.status(403).json({ error: 'Not a participant in this negotiation' });
    }
    const events = await offersService.getOfferEvents(Number(req.params.id));
    res.json(events);
  } catch (err) {
    next(err);
  }
}
