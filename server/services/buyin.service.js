import * as repo from '../repositories/buyin.repository';
import { calculateFees } from './offers.service';
import { notify, notifyAdmin } from './notifications.service';
const ADMIN_PATH = '/console-a7f3d9e2b4';

function err(msg, status) { const e = new Error(msg); e.status = status; return e; }
const hkd = (n) => `HK$${Number(n).toLocaleString()}`;

// Point 3: seller asks -> admin counters -> seller accepts/rejects ->
// admin receives -> admin pays seller manually -> shop-owned + active.
// Platform fee logic kept (calculateFees, 2%): payout = agreed - fee.

// "更改 Offer": admin may propose listing-field changes inside the
// seller conversation. They live only on the offer (buyin_offer_changes
// JSON) and are written to the real listing only when the seller accepts.
const OFFER_FIELDS = {
  title: '商品名稱', price: '價格', condition: '狀況', location: '地點',
  gpu_model: '顯示卡型號', brand: '品牌', description: '描述',
};
const CONDITIONS = ['new', 'like_new', 'used', 'open_box'];
function parseChanges(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw) || {}; } catch (e) { return {}; }
}
function fmtVal(key, v) {
  if (v == null || v === '') return '（空）';
  if (key === 'price') return hkd(v);
  if (key === 'condition') return ({ new: '全新', like_new: '近全新', used: '二手', open_box: '開盒' })[v] || v;
  return String(v);
}
// Validate + diff proposed changes against the real listing. A field set
// back to its real value drops out of the proposal.
function diffChanges(listing, input) {
  if (!input || typeof input !== 'object') return null;
  const out = {};
  for (const key of Object.keys(OFFER_FIELDS)) {
    if (!(key in input) || input[key] === undefined) continue;
    let v = input[key];
    if (key === 'price') {
      v = Math.round(Number(v) * 100) / 100;
      if (!Number.isFinite(v) || v <= 0) throw err('價格唔可以係零或者負數', 400);
    } else if (key === 'condition') {
      if (!CONDITIONS.includes(v)) throw err('狀況唔正確', 400);
    } else {
      v = String(v == null ? '' : v).trim();
      if ((key === 'title') && !v) throw err('商品名稱唔可以空', 400);
      if (v.length > (key === 'description' ? 5000 : 255)) throw err('內容太長', 400);
    }
    const cur = key === 'price' ? Number(listing.price) : (listing[key] || '');
    if (String(v) !== String(cur)) out[key] = v;
  }
  return out;
}
function describeChanges(listing, changes) {
  return Object.keys(changes).map((key) =>
    `${OFFER_FIELDS[key]}：${fmtVal(key, listing[key])} → ${fmtVal(key, changes[key])}`);
}

export async function adminCounterBuyin(listingId, amount, adminId, changesInput) {
  const l = await repo.getListing(listingId);
  if (!l) throw err('Listing not found', 404);
  if (l.status !== 'pending') throw err('Only pending listings can be bought in', 409);
  if (!['none', 'countered', 'rejected'].includes(l.buyin_status)) throw err('Buy-in already in progress', 409);
  // Admin may counter freely (above the seller ask too); only 0/negative
  // amounts are refused, and payout after the 2% fee must stay positive.
  const price = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(price) || price <= 0) throw err('還價唔可以係零或者負數', 400);
  const { platformFee } = calculateFees({ amount: price });
  if (price - platformFee <= 0) throw err('金額太細，扣平台費後結算唔可以係零', 400);
  const changes = diffChanges(l, changesInput);
  const fields = {
    buyin_status: 'countered', buyin_counter_price: price,
    buyin_ask_price: l.buyin_ask_price || l.price,
  };
  // Only write the JSON column when changes were actually proposed, so a
  // plain counter still works before migration 010 has been run.
  if (changes !== null) {
    fields.buyin_offer_changes = Object.keys(changes).length ? JSON.stringify(changes) : null;
  }
  const updated = await repo.updateListing(listingId, fields);
  const lines = changes ? describeChanges(l, changes) : [];
  await repo.postSellerAdminMessage(l, adminId,
    `店長買入還價：${hkd(price)}（你開價 ${hkd(l.buyin_ask_price || l.price)}）。` +
    (lines.length
      ? `同時更改 Offer 資料（接受後先生效）：\n${lines.join('\n')}\n`
      : '') +
    `接受後請交貨俾店舖，收貨後結算付款。`);
  await notify(l.seller_id, { type: 'buyin_counter', title: '店長買入還價',
    body: `${l.title} · ${hkd(price)}${lines.length ? ' · Offer 資料有更改' : ''}`, link: '/user?tab=Selling' });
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
  // Seller accepted: proposed offer changes now become the real data.
  const changes = parseChanges(l.buyin_offer_changes);
  const applied = {};
  for (const key of Object.keys(OFFER_FIELDS)) {
    if (key in changes) applied[key] = changes[key];
  }
  const fields = {
    ...applied,
    buyin_status: 'accepted', buyin_agreed_price: agreed,
    buyin_platform_fee: platformFee, buyin_seller_payout: payout,
  };
  if ('buyin_offer_changes' in l) fields.buyin_offer_changes = null;
  const updated = await repo.updateListing(listingId, fields);
  const lines = describeChanges(l, applied);
  await repo.postSellerAdminMessage(l, sellerId,
    `我接受買入價 ${hkd(agreed)}。結算：${hkd(agreed)} − 平台費 ${hkd(platformFee)} = ${hkd(payout)}，收貨後付款。` +
    (lines.length ? `\nOffer 更改已生效：\n${lines.join('\n')}` : ''));
  await notifyAdmin({ type: 'buyin_accepted', title: '賣家接受買入價',
    body: `${l.title} · ${hkd(agreed)}`, link: `${ADMIN_PATH}?tab=All%20Product` });
  return updated;
}
export async function sellerRejectBuyin(listingId, sellerId) {
  const l = await repo.getListing(listingId);
  if (!l) throw err('Listing not found', 404);
  if (l.seller_id !== sellerId) throw err('Not your listing', 403);
  if (l.buyin_status !== 'countered') throw err('No buy-in counter to reject', 409);
  const rejectFields = { buyin_status: 'rejected' };
  if ('buyin_offer_changes' in l) rejectFields.buyin_offer_changes = null;
  const updated = await repo.updateListing(listingId, rejectFields);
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
