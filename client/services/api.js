import { useState, useEffect } from 'react';

// Guard for SSR / Node.js (Node 25+ exposes a non-browser localStorage global)
const storage =
  typeof window !== 'undefined' &&
  window.localStorage &&
  typeof window.localStorage.getItem === 'function'
    ? window.localStorage
    : null;

// ── Helper: get stored JWT token ─────────────────────────────
function getToken() {
  return storage && storage.getItem('token');
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...options.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.detail || body.message || body.error || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// ── Auth ──────────────────────────────────────────────────────
export async function register(data) {
  const result = await apiFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (storage) storage.setItem('token', result.token);
  return result;
}

export async function login(data) {
  const result = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (storage) storage.setItem('token', result.token);
  return result;
}

export function logout() {
  if (storage) storage.removeItem('token');
}

// ── Categories (hook) ─────────────────────────────────────────
export function useCategories() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((rows) => setCategories(rows))
      .catch((err) => console.error('Failed to load categories:', err));
  }, []);

  return categories;
}

// ── Listings (hook) ───────────────────────────────────────────
export function useListings(filters = {}) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.append(k, v);
    });
    const qs = params.toString();
    fetch(`/api/listings${qs ? '?' + qs : ''}`)
      .then((r) => r.json())
      .then((rows) => { setListings(rows); setLoading(false); })
      .catch((err) => { console.error('Failed to load listings:', err); setLoading(false); });
  }, []);

  return { listings, loading };
}

// ── Listings (functions) ──────────────────────────────────────
export async function getListing(id) {
  return apiFetch(`/api/listings/${id}`);
}

export async function createListing(data) {
  return apiFetch('/api/listings', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateListing(id, data) {
  return apiFetch(`/api/listings/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function uploadListingImages(listingId, files) {
  const formData = new FormData();
  files.forEach((file) => formData.append('photos', file));
  const res = await fetch(`/api/listings/${listingId}/images`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || body.message || body.error || 'Upload failed');
  }
  return res.json();
}

export async function publishListing(listingId) {
  return apiFetch(`/api/listings/${listingId}/publish`, { method: 'POST' });
}

// ── User ──────────────────────────────────────────────────────
export async function getMe() {
  return apiFetch('/api/users/me');
}

export async function getMyListings() {
  return apiFetch('/api/users/me/listings');
}

export async function getMyFavorites() {
  return apiFetch('/api/users/me/favorites');
}

export async function getMyOffers() {
  return apiFetch('/api/users/me/offers');
}

export async function getUserProfile(id) {
  return apiFetch(`/api/users/${id}`);
}

// ── Favorites ─────────────────────────────────────────────────
export async function addFavorite(listingId) {
  return apiFetch('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ listing_id: listingId }),
  });
}

export async function removeFavorite(listingId) {
  return apiFetch(`/api/favorites/${listingId}`, { method: 'DELETE' });
}

// ── Offers ────────────────────────────────────────────────────
export async function startNegotiation(listingId, details) {
  const payload = { listing_id: listingId };
  if (details) {
    if (details.amount != null) payload.amount = details.amount;
    if (details.delivery) payload.delivery = details.delivery;
    if (details.payment) payload.payment = details.payment;
    if (details.installation != null) payload.installation = details.installation;
  }
  return apiFetch('/api/offers/start', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createOffer(data) {
  return apiFetch('/api/offers', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getMyOfferForListing(listingId) {
  return apiFetch(`/api/offers/listing/${listingId}/mine`);
}

export async function updateOffer(id, data) {
  return apiFetch(`/api/offers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function adminCounterOffer(id, amount) {
  return adminFetch(`/api/offers/${id}/admin-counter`, {
    method: 'POST',
    body: JSON.stringify({ amount }),
  });
}

export async function acceptCounterOffer(id) {
  return apiFetch(`/api/offers/${id}/accept-counter`, { method: 'PATCH' });
}

export async function buyerCounterOffer(id, amount) {
  return apiFetch(`/api/offers/${id}/buyer-counter`, {
    method: 'POST',
    body: JSON.stringify({ amount }),
  });
}

// ── Conversations + Messages ──────────────────────────────────
export async function getConversations() {
  return apiFetch('/api/conversations');
}

export async function getConversation(id) {
  return apiFetch(`/api/conversations/${id}`);
}

export async function openAdminChat(listingId) {
  return apiFetch(`/api/conversations/listing/${listingId}/admin`, {
    method: 'POST',
  });
}

export async function openBuyerAdminChat(listingId) {
  return apiFetch(`/api/conversations/listing/${listingId}/buyer-admin`, {
    method: 'POST',
  });
}

export async function getMessages(conversationId) {
  return apiFetch(`/api/conversations/${conversationId}/messages`);
}

export async function sendMessage(conversationId, body) {
  return apiFetch(`/api/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
}

export async function markAsRead(conversationId) {
  return apiFetch(`/api/conversations/${conversationId}/read`, { method: 'PATCH' });
}

// ── Reports ───────────────────────────────────────────────────
export async function createReport(data) {
  return apiFetch('/api/reports', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ── Admin ─────────────────────────────────────────────────────
// The console keeps its own session under ADMIN_TOKEN_KEY so that signing in
// as an admin never disturbs the shopper's session (and vice versa).
export const ADMIN_TOKEN_KEY = 'admin_token';

export function getAdminToken() {
  return storage && storage.getItem(ADMIN_TOKEN_KEY);
}

function adminFetch(url, options = {}) {
  const token = getAdminToken();
  // Fail closed: never let the shopper's token reach an admin endpoint
  if (!token) {
    const err = new Error('Not signed in as an admin');
    err.status = 401;
    return Promise.reject(err);
  }
  return apiFetch(url, {
    ...options,
    // Listed after options.headers spread inside apiFetch would lose, so the
    // admin token is applied here and overrides the shopper's Authorization
    headers: { ...options.headers, Authorization: `Bearer ${token}` },
  });
}

export async function adminLogin({ username, password }) {
  // The login endpoint takes a username or an email in the `email` field
  const result = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: username, password }),
  });
  if (result.user && result.user.role !== 'admin') {
    const err = new Error('That account is not an admin');
    err.status = 403;
    throw err;
  }
  if (storage) storage.setItem(ADMIN_TOKEN_KEY, result.token);
  return result;
}

export function adminLogout() {
  if (storage) storage.removeItem(ADMIN_TOKEN_KEY);
}

export async function adminGetMe() {
  return adminFetch('/api/users/me');
}

export async function adminGetListings() {
  return adminFetch('/api/admin/listings');
}

export async function adminGetListing(id) {
  return adminFetch(`/api/admin/listings/${id}`);
}

export async function adminUpdateListing(id, data) {
  return adminFetch(`/api/admin/listings/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function adminApproveListing(id) {
  return adminFetch(`/api/admin/listings/${id}/approve`, { method: 'POST' });
}

export async function adminRejectListing(id) {
  return adminFetch(`/api/admin/listings/${id}/reject`, { method: 'POST' });
}

export async function adminGetLogs() {
  return adminFetch('/api/admin/logs');
}

export async function adminGetConversations() {
  return adminFetch('/api/admin/conversations');
}

// Get-or-create the admin support thread for a listing
export async function adminOpenListingChat(listingId) {
  return adminFetch(`/api/admin/listings/${listingId}/chat`, { method: 'POST' });
}

// The admin is a participant on its support threads (it holds buyer_id), so
// the regular conversation endpoints work — they just need the admin token.
export async function adminGetConversation(id) {
  return adminFetch(`/api/conversations/${id}`);
}

export async function adminGetMessages(conversationId) {
  return adminFetch(`/api/conversations/${conversationId}/messages`);
}

export async function adminSendMessage(conversationId, body) {
  return adminFetch(`/api/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
}

export async function adminMarkAsRead(conversationId) {
  return adminFetch(`/api/conversations/${conversationId}/read`, { method: 'PATCH' });
}

export async function adminGetLatestOffer(listingId) {
  return adminFetch(`/api/offers/listing/${listingId}/latest`);
}

export async function adminAcceptOffer(id) {
  return adminFetch(`/api/offers/${id}/accept`, { method: 'PATCH' });
}

export async function adminRejectOffer(id) {
  return adminFetch(`/api/offers/${id}/reject`, { method: 'PATCH' });
}

export async function adminGetQuickReplies(tabType) {
  return adminFetch(`/api/admin/quick-replies/${tabType}`);
}

export async function adminSetQuickReplies(tabType, replies) {
  return adminFetch(`/api/admin/quick-replies/${tabType}`, {
    method: 'PUT',
    body: JSON.stringify({ replies }),
  });
}


// ── Point 3: Admin buy-in ──
export const sellerAcceptBuyin = (id) => apiFetch(`/api/buyin/listings/${id}/buyin-accept`, { method: 'POST' });
export const sellerRejectBuyin = (id) => apiFetch(`/api/buyin/listings/${id}/buyin-reject`, { method: 'POST' });
export const adminCounterBuyin = (id, amount, changes) =>
  adminFetch(`/api/buyin/listings/${id}/buyin-counter`, { method: 'POST', body: JSON.stringify({ amount, changes }) });
export const adminReceiveBuyin = (id) => adminFetch(`/api/buyin/listings/${id}/buyin-receive`, { method: 'POST' });
export const adminPaySeller = (id) => adminFetch(`/api/buyin/listings/${id}/buyin-pay`, { method: 'POST' });

// ── Point 2: Orders ──
// Buyer actions use the shopper token; admin actions use adminFetch so the
// shopper's token never reaches an admin endpoint.
export const getMyOrders = () => apiFetch('/api/orders/mine');
export const getOrder = (id) => apiFetch(`/api/orders/${id}`);
export const updateOrderDelivery = (id, data) =>
  apiFetch(`/api/orders/${id}/delivery`, { method: 'PUT', body: JSON.stringify(data) });
export const submitOrderPayment = (id, data) =>
  apiFetch(`/api/orders/${id}/payment`, { method: 'POST', body: JSON.stringify(data) });
export const completeOrder = (id) => apiFetch(`/api/orders/${id}/complete`, { method: 'POST' });

export const adminGetOrders = () => adminFetch('/api/orders/admin/all');
export const adminConfirmOrderPayment = (id) =>
  adminFetch(`/api/orders/${id}/confirm-payment`, { method: 'POST' });
export const adminHandoverOrder = (id, sfTrackingNumber) =>
  adminFetch(`/api/orders/${id}/handover`, {
    method: 'POST',
    body: JSON.stringify({ sf_tracking_number: sfTrackingNumber || null }),
  });
export const adminCompleteOrder = (id) => adminFetch(`/api/orders/${id}/complete`, { method: 'POST' });

// ── Point 4: Notifications ──
// Same endpoint for shopper and admin; the token decides whose
// notifications come back. Admin must use adminFetch.
export const getNotifications = () => apiFetch('/api/notifications');
export const markNotificationRead = (id) =>
  apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
export const markAllNotificationsRead = () =>
  apiFetch('/api/notifications/read-all', { method: 'PATCH' });
export const adminGetNotifications = () => adminFetch('/api/notifications');
export const adminMarkNotificationRead = (id) =>
  adminFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
export const adminMarkAllNotificationsRead = () =>
  adminFetch('/api/notifications/read-all', { method: 'PATCH' });
