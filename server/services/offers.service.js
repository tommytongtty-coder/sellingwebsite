import * as offersRepository from '../repositories/offers.repository';
import * as conversationsService from './conversations.service';
import * as usersRepository from '../repositories/users.repository';
import * as listingsRepository from '../repositories/listings.repository';

// ── Shared fee calculation (used by both backend and can be mirrored on frontend) ──

export function calculateFees({ amount, payment, installation }) {
  const price = Number(amount) || 0;
  const platformFee = Math.round(price * 0.02 * 100) / 100;
  const paymentFee = payment === 'credit_card' ? Math.round(price * 0.05 * 100) / 100 : 0;
  const installFee = installation ? 200 : 0;
  const shippingFee = 0;
  const total = price + platformFee + paymentFee + installFee + shippingFee;
  return { platformFee, paymentFee, installFee, shippingFee, total };
}

// ── Helper: format price or show placeholder ──
function fmtPrice(amount) {
  if (amount == null) return null;
  return 'HK$' + Number(amount).toLocaleString();
}

// ── Basic queries ──

export async function getOffersForListing(listingId) {
  return offersRepository.findByListingId(listingId);
}

export async function getOffersByBuyer(buyerId) {
  return offersRepository.findByBuyerId(buyerId);
}

export async function getOfferById(id) {
  return offersRepository.findById(id);
}

export async function getLatestOffer(listingId) {
  return offersRepository.findLatestByListingId(listingId);
}

export async function getMyOfferForListing(buyerId, listingId) {
  const offer = await offersRepository.findByBuyerAndListing(buyerId, listingId);
  if (!offer) return null;
  // Attach latest counter if any
  const counter = await offersRepository.getLatestCounter(offer.id);
  // Only return counter if it's newer than the last buyer action
  if (counter) {
    const events = await offersRepository.getEvents(offer.id);
    const lastBuyerAction = [...events].reverse().find(
      e => e.event_type === 'initial' || e.event_type === 'update' || e.event_type === 'buyer_counter' || e.event_type === 'accept'
    );
    if (!lastBuyerAction || new Date(counter.created_at) > new Date(lastBuyerAction.created_at)) {
      offer.pending_counter = typeof counter.data === 'string' ? JSON.parse(counter.data) : counter.data;
    }
  }
  return offer;
}

export async function getOfferEvents(offerId) {
  return offersRepository.getEvents(offerId);
}

export async function updateOfferStatus(id, status) {
  return offersRepository.updateStatus(id, status);
}

// ── Start negotiation (one-click from ListingPage) ──

export async function startNegotiation(listingId, buyerId, details) {
  // If buyer already has an active offer, return it without resending intro
  // Do NOT overwrite existing data
  const existing = await offersRepository.findByBuyerAndListing(buyerId, listingId);
  if (existing) {
    const conv = await conversationsService.openBuyerAdminChat(listingId, buyerId);
    return { offer: existing, conversation_id: conv.id, created: false };
  }

  const listing = await listingsRepository.findById(listingId);
  if (!listing) { const err = new Error('Listing not found'); err.status = 404; throw err; }

  const buyer = await usersRepository.findById(buyerId);

  // Extract optional buyer-provided details
  const offerAmount = (details && details.amount != null) ? Number(details.amount) : null;
  const offerDelivery = (details && details.delivery) || 'meetup';
  const offerPayment = (details && details.payment) || 'payme';
  const offerInstall = (details && details.installation) ? true : false;

  // Create offer with buyer's details (amount may be null if not entered)
  const offer = await offersRepository.create({
    listing_id: listingId, buyer_id: buyerId, offered_by: buyerId,
    amount: offerAmount, delivery: offerDelivery, payment: offerPayment,
    installation: offerInstall, message: null,
  });

  // Record event
  await offersRepository.createEvent(offer.id, 'initial', buyerId, {
    intent: true, amount: offerAmount, delivery: offerDelivery,
    payment: offerPayment, installation: offerInstall,
  });

  // Build intro message with item specs + REF (plain text, no emoji)
  const conv = await conversationsService.openBuyerAdminChat(listingId, buyerId);
  const lines = [];
  lines.push('[REF] ' + offer.ref_number);
  lines.push('[' + listing.title + ']');
  lines.push('\u539f\u50f9: HK$' + Number(listing.price).toLocaleString());
  if (offerAmount != null) {
    lines.push('\u8cb7\u5bb6\u51fa\u50f9: HK$' + Number(offerAmount).toLocaleString());
  }
  const dlLabel = offerDelivery === 'meetup' ? '\u9762\u4ea4 / \u81ea\u53d6' : '\u9001\u8ca8';
  const pmLabel = offerPayment === 'payme' ? 'PayMe' : '\u4fe1\u7528\u5361';
  const instLabel = offerInstall ? 'GPU \u5b89\u88dd\u670d\u52d9' : '\u4e0d\u9700\u8981';
  lines.push('\u4ea4\u6536\u65b9\u5f0f: ' + dlLabel);
  lines.push('\u4ed8\u6b3e\u65b9\u5f0f: ' + pmLabel);
  lines.push('\u5b89\u88dd\u670d\u52d9: ' + instLabel);
  const specs = [
    listing.brand, listing.gpu_model,
    listing.vram_gb ? listing.vram_gb + 'GB' : null,
    listing.condition ? listing.condition.replace(/_/g, ' ') : null,
  ].filter(Boolean);
  if (specs.length) lines.push(specs.join(' / '));
  if (listing.description) {
    lines.push(listing.description.length > 80 ? listing.description.slice(0, 80) + '...' : listing.description);
  }
  lines.push('');
  const buyerName = buyer ? (buyer.display_name || buyer.username) : '\u8cb7\u5bb6';
  lines.push(buyerName + ' \u8cb7\u5bb6\u6709\u8208\u8da3\u8cfc\u8cb7\u6b64\u5546\u54c1\uff0c\u5df2\u958b\u59cb\u4ea4\u6613\u8b70\u50f9\u3002');

  const message = await conversationsService.sendMessage({
    conversation_id: conv.id, sender_id: buyerId, body: lines.join('\n'),
  });

  return { offer, message, conversation_id: conv.id, created: true };
}

// ── Create offer with notification (legacy, kept for compatibility) ──

export async function createOfferWithNotification({ listing_id, buyer_id, amount, delivery, payment, installation }) {
  const existing = await offersRepository.findByBuyerAndListing(buyer_id, listing_id);
  if (existing) {
    const err = new Error('You already have an active offer for this listing');
    err.status = 409;
    throw err;
  }

  const offer = await offersRepository.create({
    listing_id, buyer_id, offered_by: buyer_id,
    amount, delivery: delivery || 'meetup', payment: payment || 'payme',
    installation: installation || false,
    message: null,
  });

  const fees = calculateFees({ amount, payment, installation });
  await offersRepository.createEvent(offer.id, 'initial', buyer_id, {
    amount, delivery, payment, installation, fees,
  });

  const conv = await conversationsService.openBuyerAdminChat(listing_id, buyer_id);
  const listing = await listingsRepository.findById(listing_id);
  const deliveryLabel = delivery === 'meetup' ? '\u9762\u4ea4 / \u81ea\u53d6' : '\u9001\u8ca8';
  const paymentLabel = payment === 'payme' ? 'PayMe' : '\u4fe1\u7528\u5361';
  const installLabel = installation ? 'GPU \u5b89\u88dd\u670d\u52d9' : '\u7121\u5b89\u88dd';

  const itemLines = [];
  if (listing) {
    itemLines.push('[REF] ' + offer.ref_number);
    itemLines.push('[' + listing.title + ']');
    itemLines.push('\u539f\u50f9: HK$' + Number(listing.price).toLocaleString());
    const specs = [listing.brand, listing.gpu_model, listing.vram_gb ? listing.vram_gb + 'GB' : null, listing.condition ? listing.condition.replace(/_/g, ' ') : null].filter(Boolean);
    if (specs.length) itemLines.push(specs.join(' / '));
    if (listing.description) itemLines.push(listing.description.length > 80 ? listing.description.slice(0, 80) + '...' : listing.description);
    itemLines.push('');
  }

  const msgBody = [
    ...itemLines,
    '[\u65b0\u4ea4\u6613\u51fa\u50f9]',
    '\u51fa\u50f9: HK$' + Number(amount).toLocaleString(),
    deliveryLabel + ', ' + paymentLabel + ', ' + installLabel,
    '\u9810\u8a08\u7e3d\u984d: HK$' + Number(amount).toLocaleString(),
  ].join('\n');
  const message = await conversationsService.sendMessage({
    conversation_id: conv.id, sender_id: buyer_id, body: msgBody,
  });

  return { offer, message, conversation_id: conv.id };
}

// ── Update offer with diff notification ──

export async function updateOfferWithNotification(offerId, buyerId, updates) {
  const offer = await offersRepository.findById(offerId);
  if (!offer) { const err = new Error('Offer not found'); err.status = 404; throw err; }
  if (offer.buyer_id !== buyerId) { const err = new Error('Not your offer'); err.status = 403; throw err; }

  // Build diff — treat NULL amount as "not yet set"
  const changes = [];
  const oldAmount = offer.amount != null ? Number(offer.amount) : null;
  const oldSnapshot = {
    amount: oldAmount,
    delivery: offer.delivery,
    payment: offer.payment,
    installation: !!offer.installation,
  };
  const newSnapshot = {
    amount: updates.amount !== undefined && updates.amount !== null ? Number(updates.amount) : oldSnapshot.amount,
    delivery: updates.delivery !== undefined ? updates.delivery : oldSnapshot.delivery,
    payment: updates.payment !== undefined ? updates.payment : oldSnapshot.payment,
    installation: updates.installation !== undefined ? !!updates.installation : oldSnapshot.installation,
  };

  // Compare — NULL->value counts as a change
  if (oldSnapshot.amount !== newSnapshot.amount) {
    changes.push({ field: 'amount', from: oldSnapshot.amount, to: newSnapshot.amount });
  }
  if (newSnapshot.delivery !== oldSnapshot.delivery) {
    changes.push({ field: 'delivery', from: oldSnapshot.delivery, to: newSnapshot.delivery });
  }
  if (newSnapshot.payment !== oldSnapshot.payment) {
    changes.push({ field: 'payment', from: oldSnapshot.payment, to: newSnapshot.payment });
  }
  if (newSnapshot.installation !== oldSnapshot.installation) {
    changes.push({ field: 'installation', from: oldSnapshot.installation, to: newSnapshot.installation });
  }

  if (changes.length === 0) {
    return { offer, message: null, changes: [] };
  }

  // Update the offer
  const updated = await offersRepository.update(offerId, {
    amount: newSnapshot.amount,
    delivery: newSnapshot.delivery,
    payment: newSnapshot.payment,
    installation: newSnapshot.installation,
    status: 'pending', // reset to pending after edit
  });

  // Record event
  const fees = calculateFees(newSnapshot);
  await offersRepository.createEvent(offerId, 'update', buyerId, { changes, newSnapshot, fees });

  // Send diff message
  const conv = await conversationsService.openBuyerAdminChat(offer.listing_id, buyerId);
  const lines = ['[REF] ' + offer.ref_number, '[\u4ea4\u6613\u8cc7\u6599\u5df2\u66f4\u65b0]'];
  for (const c of changes) {
    if (c.field === 'amount') {
      if (c.from == null) {
        lines.push('\u8cb7\u5bb6\u51fa\u50f9: HK$' + c.to.toLocaleString());
      } else {
        lines.push('\u8cb7\u5bb6\u51fa\u50f9: HK$' + c.from.toLocaleString() + ' -> HK$' + c.to.toLocaleString());
      }
    } else if (c.field === 'delivery') {
      const from = c.from === 'meetup' ? '\u9762\u4ea4' : '\u9001\u8ca8';
      const to = c.to === 'meetup' ? '\u9762\u4ea4' : '\u9001\u8ca8';
      lines.push('\u4ea4\u6536: ' + from + ' -> ' + to);
    } else if (c.field === 'payment') {
      const from = c.from === 'payme' ? 'PayMe' : '\u4fe1\u7528\u5361';
      const to = c.to === 'payme' ? 'PayMe' : '\u4fe1\u7528\u5361';
      lines.push('\u4ed8\u6b3e: ' + from + ' -> ' + to);
    } else if (c.field === 'installation') {
      const from = c.from ? '\u9700\u8981\u5b89\u88dd' : '\u7121\u5b89\u88dd';
      const to = c.to ? '\u9700\u8981\u5b89\u88dd' : '\u7121\u5b89\u88dd';
      lines.push('\u5b89\u88dd\u670d\u52d9: ' + from + ' -> ' + to);
    }
  }
  // 預計總額 = 買家出價 (no additional fees)
  if (newSnapshot.amount != null) {
    lines.push('\u9810\u8a08\u7e3d\u984d: HK$' + Number(newSnapshot.amount).toLocaleString());
  }

  const message = await conversationsService.sendMessage({
    conversation_id: conv.id, sender_id: buyerId, body: lines.join('\n'),
  });

  return { offer: updated, message, changes };
}

// ── Admin counter-offer ──

export async function adminCounterWithNotification(offerId, adminId, amount) {
  const offer = await offersRepository.findById(offerId);
  if (!offer) { const err = new Error('Offer not found'); err.status = 404; throw err; }

  // Record event
  await offersRepository.createEvent(offerId, 'counter', adminId, { amount: Number(amount) });

  // Update offer status
  await offersRepository.updateStatus(offerId, 'countered');

  // Send message
  const conv = await conversationsService.openBuyerAdminChat(offer.listing_id, offer.buyer_id);
  const msgBody = '[REF] ' + offer.ref_number + '\n[\u5e97\u9577\u9084\u50f9] HK$' + Number(amount).toLocaleString() + '\n\u53ef\u4ee5\u6210\u4ea4\u55ce\uff1f';
  const message = await conversationsService.sendMessage({
    conversation_id: conv.id, sender_id: adminId, body: msgBody,
  });

  return { offer: await offersRepository.findById(offerId), message };
}

// ── Buyer accepts counter ──

export async function acceptCounterOffer(offerId, buyerId) {
  const offer = await offersRepository.findById(offerId);
  if (!offer) { const err = new Error('Offer not found'); err.status = 404; throw err; }
  if (offer.buyer_id !== buyerId) { const err = new Error('Not your offer'); err.status = 403; throw err; }

  const counter = await offersRepository.getLatestCounter(offerId);
  if (!counter) { const err = new Error('No counter-offer to accept'); err.status = 400; throw err; }

  const counterData = typeof counter.data === 'string' ? JSON.parse(counter.data) : counter.data;
  const counterAmount = counterData.amount;

  // Update offer with accepted price
  const updated = await offersRepository.update(offerId, {
    amount: counterAmount,
    status: 'accepted',
  });

  // Record event
  const fees = calculateFees({
    amount: counterAmount, payment: offer.payment, installation: offer.installation,
  });
  await offersRepository.createEvent(offerId, 'accept', buyerId, {
    accepted_amount: counterAmount, fees,
  });

  // Send message
  const conv = await conversationsService.openBuyerAdminChat(offer.listing_id, buyerId);
  const msgBody = '[REF] ' + offer.ref_number + '\n[\u78ba\u8a8d] \u8cb7\u5bb6\u5df2\u63a5\u53d7\u9084\u50f9 HK$' + Number(counterAmount).toLocaleString() + '\n\u4ea4\u6613\u5df2\u78ba\u8a8d';
  const message = await conversationsService.sendMessage({
    conversation_id: conv.id, sender_id: buyerId, body: msgBody,
  });

  return { offer: updated, message };
}

// ── Buyer counter (after admin counter) ──

export async function buyerCounterOffer(offerId, buyerId, amount) {
  const offer = await offersRepository.findById(offerId);
  if (!offer) { const err = new Error('Offer not found'); err.status = 404; throw err; }
  if (offer.buyer_id !== buyerId) { const err = new Error('Not your offer'); err.status = 403; throw err; }

  // Update offer amount
  const updated = await offersRepository.update(offerId, { amount, status: 'pending' });

  // Record event
  const fees = calculateFees({ amount, payment: offer.payment, installation: offer.installation });
  await offersRepository.createEvent(offerId, 'buyer_counter', buyerId, { amount: Number(amount), fees });

  // Send message
  const conv = await conversationsService.openBuyerAdminChat(offer.listing_id, buyerId);
  const msgBody = '[REF] ' + offer.ref_number + '\n[\u8cb7\u5bb6\u9084\u50f9] HK$' + Number(amount).toLocaleString() + '\n\u9810\u8a08\u7e3d\u984d: HK$' + Number(amount).toLocaleString();
  const message = await conversationsService.sendMessage({
    conversation_id: conv.id, sender_id: buyerId, body: msgBody,
  });

  return { offer: updated, message };
}

// Legacy methods kept for compatibility
export async function createOffer({ listing_id, buyer_id, offered_by, amount, message }) {
  return offersRepository.create({ listing_id, buyer_id, offered_by, amount, message });
}

export async function acceptOffer(id) {
  return offersRepository.updateStatus(id, 'accepted');
}

export async function rejectOffer(id) {
  return offersRepository.updateStatus(id, 'rejected');
}

export async function counterOffer(originalOfferId, userId, amount, message) {
  const original = await offersRepository.findById(originalOfferId);
  if (!original) {
    const err = new Error('Offer not found');
    err.status = 404;
    throw err;
  }
  await offersRepository.updateStatus(originalOfferId, 'countered');
  return offersRepository.create({
    listing_id: original.listing_id,
    buyer_id: original.buyer_id,
    offered_by: userId,
    amount,
    message,
  });
}
