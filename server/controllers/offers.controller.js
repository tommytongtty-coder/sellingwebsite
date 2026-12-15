import * as offersService from '../services/offers.service';

export async function getOffersForListing(req, res, next) {
  try {
    const offers = await offersService.getOffersForListing(req.params.listingId);
    res.json(offers);
  } catch (err) {
    next(err);
  }
}

export async function getLatestOffer(req, res, next) {
  try {
    const offer = await offersService.getLatestOffer(req.params.listingId);
    res.json(offer);
  } catch (err) {
    next(err);
  }
}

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

export async function updateOfferStatus(req, res, next) {
  try {
    const offer = await offersService.getOfferById(req.params.id);
    if (!offer) {
      return res.status(404).json({ error: 'Offer not found' });
    }
    if (offer.seller_id !== req.auth.id) {
      return res.status(403).json({ error: 'Only the seller can update offer status' });
    }
    const updated = await offersService.updateOfferStatus(req.params.id, req.body.status);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function acceptOffer(req, res, next) {
  try {
    const offer = await offersService.getOfferById(req.params.id);
    if (!offer) return res.status(404).json({ error: 'Offer not found' });
    const updated = await offersService.acceptOffer(req.params.id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function rejectOffer(req, res, next) {
  try {
    const offer = await offersService.getOfferById(req.params.id);
    if (!offer) return res.status(404).json({ error: 'Offer not found' });
    const updated = await offersService.rejectOffer(req.params.id);
    res.json(updated);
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

export async function counterOffer(req, res, next) {
  try {
    const { amount, message } = req.body;
    const newOffer = await offersService.counterOffer(
      req.params.id,
      req.auth.id,
      amount,
      message
    );
    res.status(201).json(newOffer);
  } catch (err) {
    next(err);
  }
}

export async function getOfferEvents(req, res, next) {
  try {
    const events = await offersService.getOfferEvents(Number(req.params.id));
    res.json(events);
  } catch (err) {
    next(err);
  }
}
