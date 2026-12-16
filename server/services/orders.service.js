import * as ordersRepository from '../repositories/orders.repository';
import * as listingsRepository from '../repositories/listings.repository';
import * as conversationsService from './conversations.service';
import { calculateFees } from './fees.service';
import { notify, notifyAdmin } from './notifications.service';
const ADMIN_PATH = '/console-a7f3d9e2b4';

// Point 2: orders. The shop admin sells shop-owned stock to the
// buyer; the original seller is never involved or exposed.
// Flow: pending_payment -> payment_submitted -> paid -> handover
//       -> completed (listing becomes 'sold').

function err(msg, status) { const e = new Error(msg); e.status = status; return e; }
const hkd = (n) => `HK$${Number(n).toLocaleString()}`;

const STATUS_LABEL = {
  pending_payment: '待付款',
  payment_submitted: '已提交付款資料，待店長確認',
  paid: '已確認收款',
  handover: '交收中',
  completed: '已完成',
  cancelled: '已取消',
};

// offer.delivery is 'meetup' | 'shipping' (legacy); orders use
// 'meetup' | 'sf_express'.
function mapDelivery(delivery) {
  return ['shipping', 'sf', 'sf_express'].includes(delivery) ? 'sf_express' : 'meetup';
}

// Post an order update into the buyer <-> Admin chat. Sender is the
// actor (buyer or admin). Never mentions the seller.
async function postOrderMessage(order, senderId, headline, extraLines) {
  const conv = await conversationsService.openBuyerAdminChat(order.listing_id, order.buyer_id);
  const lines = [
    `[訂單 ${order.order_number}] ${headline}`,
    `商品: ${order.listing_title || ''}${order.product_id ? ` [${order.product_id}]` : ''}`,
    `成交價: ${hkd(order.agreed_amount)}`,
  ];
  if (Number(order.platform_fee) > 0) lines.push(`平台費 (2%): ${hkd(order.platform_fee)}`);
  if (Number(order.install_fee) > 0) lines.push(`安裝服務: ${hkd(order.install_fee)}`);
  lines.push(`總額: ${hkd(order.total_amount)}`);
  lines.push(`狀態: ${STATUS_LABEL[order.status] || order.status}`);
  if (extraLines) lines.push(...extraLines);
  return conversationsService.sendMessage({
    conversation_id: conv.id, sender_id: senderId, body: lines.join('\n'),
  });
}

// ── Creation (called from offers.service acceptCounterOffer) ──

// Idempotent per offer: a repeat call returns the existing order
// with created=false and sends no further message.
export async function createFromAcceptedOffer(offer, agreedAmount) {
  const existing = await ordersRepository.findByOfferId(offer.id);
  if (existing) return { order: existing, created: false };

  const listing = await listingsRepository.findById(offer.listing_id);
  if (!listing) throw err('Listing not found', 404);
  // Only shop-owned stock can be sold: active listings are already
  // owned (Point 3 sets buyin_status='owned' before activating);
  // check both so a not-yet-bought-in listing can never be ordered.
  const buyinStatus = listing.buyin_status || 'owned';
  if (listing.status !== 'active' || buyinStatus !== 'owned') {
    throw err('Listing is not available for sale', 409);
  }

  const clash = await ordersRepository.findActiveByListingId(offer.listing_id, offer.id);
  if (clash) throw err('This listing already has an order from another buyer', 409);

  const amount = Math.round(Number(agreedAmount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) throw err('Invalid agreed amount', 400);
  // Manual payment (FPS / bank transfer): no credit-card fee.
  const fees = calculateFees({ amount, installation: !!offer.installation });

  let order;
  try {
    order = await ordersRepository.create({
      offer_id: offer.id,
      listing_id: offer.listing_id,
      buyer_id: offer.buyer_id,
      product_id: listing.product_id || null,
      agreed_amount: amount,
      platform_fee: fees.platformFee,
      install_fee: fees.installFee,
      total_amount: fees.total,
      delivery_method: mapDelivery(offer.delivery),
    });
  } catch (e) {
    // Concurrent accept of the same offer: offer_id is UNIQUE.
    if (e.code === 'ER_DUP_ENTRY') {
      const raced = await ordersRepository.findByOfferId(offer.id);
      if (raced) return { order: raced, created: false };
    }
    throw e;
  }

  const deliveryLabel = order.delivery_method === 'sf_express' ? '順豐速遞' : '面交 / 自取';
  await postOrderMessage(order, offer.buyer_id, '訂單已建立，請付款', [
    `交收方式: ${deliveryLabel}`,
    order.delivery_method === 'sf_express'
      ? '請填寫收件人姓名、電話同地址，再以 FPS / 銀行轉帳付款並提交付款參考。'
      : '請以 FPS / 銀行轉帳付款並提交付款參考，店長確認收款後安排面交。',
  ]);
  await notifyAdmin({ type: 'order_created', title: '新訂單',
    body: `${order.order_number} · ${hkd(order.total_amount)}`,
    link: `${ADMIN_PATH}?tab=Orders` });
  await notify(order.buyer_id, { type: 'order_created', title: '訂單已建立，請付款',
    body: `${order.order_number} · 總額 ${hkd(order.total_amount)}`, link: '/user?tab=Orders' });
  return { order, created: true };
}

// ── Queries ──

export async function getOrderByOfferId(offerId) {
  return ordersRepository.findByOfferId(offerId);
}

export async function getMyOrders(buyerId) {
  return ordersRepository.findByBuyerId(buyerId);
}

export async function getAllOrders() {
  return ordersRepository.findAll();
}

async function loadOrder(id) {
  const order = await ordersRepository.findById(id);
  if (!order) throw err('Order not found', 404);
  return order;
}

export async function getOrderForUser(id, user) {
  const order = await loadOrder(id);
  if (user.role !== 'admin' && order.buyer_id !== user.id) {
    throw err('Not your order', 403);
  }
  return order;
}

function requireBuyer(order, user) {
  if (order.buyer_id !== user.id) throw err('Not your order', 403);
}

function requireStatus(order, expected) {
  if (order.status !== expected) {
    throw err(`Order is ${order.status}, expected ${expected}`, 409);
  }
}

function clean(value, max) {
  if (value == null) return null;
  const s = String(value).trim();
  return s ? s.slice(0, max) : null;
}

// ── Buyer: set / change delivery (only before payment submitted) ──

export async function updateDelivery(id, user, body) {
  const order = await loadOrder(id);
  requireBuyer(order, user);
  requireStatus(order, 'pending_payment');

  const method = body && body.delivery_method;
  if (!['meetup', 'sf_express'].includes(method)) {
    throw err('delivery_method must be meetup or sf_express', 400);
  }
  const fields = {
    delivery_method: method,
    delivery_name: clean(body.delivery_name, 100),
    delivery_phone: clean(body.delivery_phone, 20),
    delivery_address: clean(body.delivery_address, 500),
  };
  if (method === 'sf_express' &&
      (!fields.delivery_name || !fields.delivery_phone || !fields.delivery_address)) {
    throw err('SF Express requires delivery_name, delivery_phone and delivery_address', 400);
  }

  const updated = await ordersRepository.update(id, fields);
  await postOrderMessage(updated, user.id, '交收方式已更新', [
    method === 'sf_express'
      ? `交收方式: 順豐速遞（${updated.delivery_name} / ${updated.delivery_phone} / ${updated.delivery_address}）`
      : '交收方式: 面交 / 自取',
  ]);
  return updated;
}

// ── Buyer: submit manual payment ──

export async function submitPayment(id, user, body) {
  const order = await loadOrder(id);
  requireBuyer(order, user);
  requireStatus(order, 'pending_payment');

  const method = body && body.payment_method;
  if (!['fps', 'bank_transfer'].includes(method)) {
    throw err('payment_method must be fps or bank_transfer', 400);
  }
  const reference = clean(body && body.payment_reference, 100);
  if (!reference) throw err('payment_reference is required', 400);
  if (order.delivery_method === 'sf_express' &&
      (!order.delivery_name || !order.delivery_phone || !order.delivery_address)) {
    throw err('SF Express delivery details are incomplete', 400);
  }

  const updated = await ordersRepository.update(id, {
    payment_method: method,
    payment_reference: reference,
    status: 'payment_submitted',
  });
  await postOrderMessage(updated, user.id, '買家已提交付款資料', [
    `付款方式: ${method === 'fps' ? 'FPS 轉數快' : '銀行轉帳'}`,
    `付款參考: ${reference}`,
    '待店長確認收款。',
  ]);
  await notifyAdmin({ type: 'order_payment_submitted', title: '買家已提交付款',
    body: `${updated.order_number} · ${hkd(updated.total_amount)}`,
    link: `${ADMIN_PATH}?tab=Orders` });
  return updated;
}

// ── Admin: confirm payment received ──

export async function confirmPayment(id, adminId) {
  const order = await loadOrder(id);
  requireStatus(order, 'payment_submitted');
  const updated = await ordersRepository.update(id, {
    status: 'paid',
    paid_at: new Date(),
  });
  await postOrderMessage(updated, adminId, '店長已確認收款', [
    updated.delivery_method === 'sf_express'
      ? '店舖會安排順豐寄出，寄出後會提供運單號碼。'
      : '店舖會安排面交，請留意訊息。',
  ]);
  await notify(updated.buyer_id, { type: 'order_paid', title: '店長已確認收款',
    body: updated.order_number, link: '/user?tab=Orders' });
  return updated;
}

// ── Admin: hand over (SF needs tracking number) ──

export async function handover(id, adminId, body) {
  const order = await loadOrder(id);
  requireStatus(order, 'paid');
  const fields = { status: 'handover' };
  if (order.delivery_method === 'sf_express') {
    const tracking = clean(body && body.sf_tracking_number, 50);
    if (!tracking) throw err('sf_tracking_number is required for SF Express', 400);
    fields.sf_tracking_number = tracking;
  }
  const updated = await ordersRepository.update(id, fields);
  await postOrderMessage(updated, adminId, '訂單交收中', [
    updated.delivery_method === 'sf_express'
      ? `順豐運單號碼: ${updated.sf_tracking_number}`
      : '面交安排中，請同店長確認時間地點。',
  ]);
  await notify(updated.buyer_id, { type: 'order_handover', title: '訂單交收中',
    body: updated.sf_tracking_number
      ? `${updated.order_number} · 順豐 ${updated.sf_tracking_number}` : updated.order_number,
    link: '/user?tab=Orders' });
  return updated;
}

// ── Complete (admin or the buyer): listing becomes sold ──

export async function complete(id, user) {
  const order = await loadOrder(id);
  if (user.role !== 'admin' && order.buyer_id !== user.id) {
    throw err('Not your order', 403);
  }
  requireStatus(order, 'handover');
  const updated = await ordersRepository.update(id, {
    status: 'completed',
    completed_at: new Date(),
  });
  await ordersRepository.markListingSold(order.listing_id);
  await postOrderMessage(updated, user.id, '訂單已完成', [
    '多謝惠顧，商品已交收完成。',
  ]);
  if (user.role === 'admin') {
    await notify(updated.buyer_id, { type: 'order_completed', title: '訂單已完成',
      body: updated.order_number, link: '/user?tab=Orders' });
  } else {
    await notifyAdmin({ type: 'order_completed', title: '買家確認訂單完成',
      body: updated.order_number, link: `${ADMIN_PATH}?tab=Orders` });
  }
  return updated;
}
