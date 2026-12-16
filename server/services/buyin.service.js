import * as repo from '../repositories/buyin.repository';
import { calculateFees } from './offers.service';
import { notify, notifyAdmin } from './notifications.service';
const ADMIN_PATH = '/console-a7f3d9e2b4';

function err(msg, status) { const e = new Error(msg); e.status = status; return e; }
const hkd = (n) => `HK$${Number(n).toLocaleString()}`;

// Point 3: seller asks -> admin counters -> seller accepts/rejects ->
// admin receives -> admin pays seller manually -> shop-owned + active.
// Platform fee logic kept (calculateFees, 2%): payout = agreed - fee.
export async function adminCounterBuyin(listingId, amount, adminId) {
  const l = await repo.getListing(listingId);
  if (!l) throw err('Listing not found', 404);
  if (l.status !== 'pending') throw err('Only pending listings can be bought in', 409);
  if (!['none', 'countered', 'rejected'].includes(l.buyin_status)) throw err('Buy-in already in progress', 409);
  const ask = Number(l.buyin_ask_price || l.price);
  const price = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(price) || price <= 0) throw err('Invalid amount', 400);
  if (price > ask) throw err('買入還價唔可以高過賣家開價', 400);
  const { platformFee } = calculateFees({ amount: price });
  if (price - platformFee <= 0) throw err('金額太細，扣平台費後結算唔可以係零', 400);
  const updated = await repo.updateListing(listingId, {
    buyin_status: 'countered', buyin_counter_price: price,
    buyin_ask_price: l.buyin_ask_price || l.price,
  });
  await repo.postSellerAdminMessage(l, adminId,
    `店長買入還價：${hkd(price)}（你開價 ${hkd(l.buyin_ask_price || l.price)}）。接受後請交貨俾店舖，收貨後結算付款。`);
  await notify(l.seller_id, { type: 'buyin_counter', title: '店長買入還價',
    body: `${l.title} · ${hkd(price)}`, link: '/user?tab=Selling' });
  return updated;
}
export async function sellerAcceptBuyin(listingId, sellerId) {
  const l = await repo.getListing(listingId);
  if (!l) throw err('Listing not found', 404);
  if (l.seller_id !== sellerId) throw err('Not your listing', 403);
  if (l.buyin_status !== 'countered') throw err('No buy-in counter to accept', 409);
  const agreed = Number(l.buyin_counter_price);
  const { platformFee } = calculateFees({ amount: agreed });
  const payout = Math.round((agreed - platformFee) * 100) / 100;
  const updated = await repo.updateListing(listingId, {
    buyin_status: 'accepted', buyin_agreed_price: agreed,
    buyin_platform_fee: platformFee, buyin_seller_payout: payout,
  });
  await repo.postSellerAdminMessage(l, sellerId,
    `我接受買入價 ${hkd(agreed)}。結算：${hkd(agreed)} − 平台費 ${hkd(platformFee)} = ${hkd(payout)}，收貨後付款。`);
  await notifyAdmin({ type: 'buyin_accepted', title: '賣家接受買入價',
    body: `${l.title} · ${hkd(agreed)}`, link: `${ADMIN_PATH}?tab=All%20Product` });
  return updated;
}
export async function sellerRejectBuyin(listingId, sellerId) {
  const l = await repo.getListing(listingId);
  if (!l) throw err('Listing not found', 404);
  if (l.seller_id !== sellerId) throw err('Not your listing', 403);
  if (l.buyin_status !== 'countered') throw err('No buy-in counter to reject', 409);
  const updated = await repo.updateListing(listingId, { buyin_status: 'rejected' });
  await repo.postSellerAdminMessage(l, sellerId,
    `我唔接受買入價 ${hkd(l.buyin_counter_price)}，請店長再出價或者傾吓。`);
  await notifyAdmin({ type: 'buyin_rejected', title: '賣家拒絕買入價',
    body: `${l.title} · ${hkd(l.buyin_counter_price)}`, link: `${ADMIN_PATH}?tab=All%20Product` });
  return updated;
}
export async function adminReceiveBuyin(listingId, adminId) {
  const l = await repo.getListing(listingId);
  if (!l || l.buyin_status !== 'accepted') throw err('Listing not awaiting receipt', 409);
  const updated = await repo.updateListing(listingId, {
    buyin_status: 'received', buyin_received_at: new Date(),
  });
  await repo.postSellerAdminMessage(l, adminId,
    `店舖已收貨「${l.title}」，付款處理中，結算 ${hkd(l.buyin_seller_payout)}。`);
  await notify(l.seller_id, { type: 'buyin_received', title: '店舖已收貨',
    body: `${l.title} · 結算 ${hkd(l.buyin_seller_payout)}`, link: '/user?tab=Selling' });
  return updated;
}
export async function adminPaySeller(listingId, adminId) {
  const l = await repo.getListing(listingId);
  if (!l || l.buyin_status !== 'received') throw err('Listing not awaiting seller payment', 409);
  const updated = await repo.updateListing(listingId, {
    buyin_status: 'owned', buyin_paid_at: new Date(),
    status: 'active', is_certified: true,
  });
  await repo.postSellerAdminMessage(l, adminId,
    `已付款俾你：結算 ${hkd(l.buyin_seller_payout)}（成交 ${hkd(l.buyin_agreed_price)} − 平台費 ${hkd(l.buyin_platform_fee)}）。商品已歸店舖並上架，之後銷售同你無關，多謝。`);
  await notify(l.seller_id, { type: 'buyin_paid', title: '店舖已付款俾你',
    body: `${l.title} · 結算 ${hkd(l.buyin_seller_payout)}`, link: '/user?tab=Selling' });
  return updated;
}
