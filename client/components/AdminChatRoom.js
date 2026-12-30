import React, { useEffect, useMemo, useState } from 'react';

import MessageThread from './MessageThread';
import StatusTag from './StatusTag';
import QuickReplyBar from './QuickReplyBar';
import { useLanguage } from '../i18n';

function formatPrice(price) {
  const n = Number(price);
  if (isNaN(n)) return price;
  return 'HK$' + n.toLocaleString('en-HK', { maximumFractionDigits: 0 });
}

function formatCondition(c) {
  const map = { new: 'New', like_new: 'Like New', used: 'Used', open_box: 'Open Box' };
  return map[c] || c;
}

function formatListTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString('en-HK', { hour: '2-digit', minute: '2-digit', hour12: false });
  const diffDays = Math.floor((now - d) / 86400000);
  if (diffDays < 7) return d.toLocaleDateString('zh-HK', { weekday: 'short' });
  return d.toLocaleDateString('en-HK', { day: 'numeric', month: 'short' });
}

export function parseOfferChanges(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw) || {}; } catch (e) { return {}; }
}
const OFFER_LABELS = { title: '商品名稱', price: '價格', condition: '狀況', location: '地點', gpu_model: '顯示卡型號', brand: '品牌', description: '描述' };
export function offerChangeLines(conv) {
  const changes = parseOfferChanges(conv && conv.buyin_offer_changes);
  return Object.keys(changes).map((k) =>
    `${OFFER_LABELS[k] || k} → ${k === 'price' ? formatPrice(changes[k]) : changes[k]}`);
}

const avatarColors = ['#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b', '#10b981', '#ef4444'];

function Avatar({ name, size = 44 }) {
  const label = (name || '?').trim().charAt(0).toUpperCase() || '?';
  const color = avatarColors[(name || '').length % avatarColors.length];
  return (
    <span
      aria-hidden="true"
      style={{
        alignItems: 'center', background: color, borderRadius: '50%', color: '#fff',
        display: 'inline-flex', flexShrink: 0, fontSize: size * 0.42, fontWeight: 700,
        height: size, justifyContent: 'center', width: size,
      }}
    >
      {label}
    </span>
  );
}

// Taobao-style three-column chat room for the admin console: conversation
// list (only the current seller/buyer tab), chat thread, and an info rail.
// On phones it collapses to list -> full-screen thread, info as a sheet.
const AdminChatRoom = ({
  conversations,
  isSeller,
  adminId,
  openThreadId,
  threadMessages,
  onSelect,
  onSend,
  onQuickReply,
  draftRef,
  mobileView,
  onMobileViewChange,
  counterInput,
  onCounterInputChange,
  counterError,
  onCounter,
  counterLoading,
  onEditProduct,
  onChangeOffer,
}) => {
  const { t } = useLanguage();
  const [chatSearch, setChatSearch] = useState('');
  const [showInfo, setShowInfo] = useState(false);

  const nameOf = (conv) => (isSeller ? conv.seller_name : conv.buyer_name) || '';

  const visible = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) =>
      nameOf(conv).toLowerCase().includes(q) ||
      (conv.listing_title || '').toLowerCase().includes(q) ||
      (conv.listing_product_id || '').toLowerCase().includes(q) ||
      (conv.last_message_body || '').toLowerCase().includes(q)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, chatSearch, isSeller]);

  const selected = conversations.find((c) => c.id === openThreadId) || null;

  // Desktop shows a thread straight away; on phones the list stays in front
  // (mobileView is controlled by the parent and only flips on tap).
  useEffect(() => {
    if (!selected && conversations.length > 0) onSelect(conversations[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations.length, isSeller]);

  useEffect(() => { setShowInfo(false); }, [openThreadId, isSeller]);

  const pick = (conv) => {
    onSelect(conv);
    onMobileViewChange('chat');
  };

  const specTags = selected
    ? [
        selected.listing_brand,
        selected.listing_gpu_model,
        selected.listing_vram_gb ? `${selected.listing_vram_gb}GB` : null,
        selected.listing_condition ? formatCondition(selected.listing_condition) : null,
        selected.listing_location,
      ].filter(Boolean)
    : [];

  return (
    <div
      className={`admin-chat-shell${showInfo ? ' admin-chat-show-info' : ''}`}
      data-mobile-view={mobileView}
    >
      {/* ── Left: conversation list (current tab only) ── */}
      <aside className="admin-chat-list" aria-label={t(isSeller ? 'Seller Messages' : 'Buyer Messages')}>
        <div className="admin-chat-list-head">
          <div className="admin-chat-list-title">
            {t('Chat list')}
            <span className="admin-chat-list-count">{conversations.length}</span>
          </div>
          <label className="admin-chat-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              placeholder={t('Search conversations')}
              aria-label={t('Search conversations')}
            />
          </label>
        </div>
        <div className="admin-chat-list-scroll">
          {visible.length === 0 && (
            <div className="admin-empty admin-chat-empty">
              {chatSearch ? t('No conversations match.') : t('No conversations yet')}
            </div>
          )}
          {visible.map((conv) => (
            <button
              key={conv.id}
              type="button"
              className={`admin-chat-item${selected && selected.id === conv.id ? ' is-active' : ''}`}
              aria-current={selected && selected.id === conv.id ? 'true' : undefined}
              onClick={() => pick(conv)}
            >
              <Avatar name={nameOf(conv)} />
              <span className="admin-chat-item-main">
                <span className="admin-chat-item-top">
                  <span className="admin-chat-item-name">{nameOf(conv)}</span>
                  <span className="admin-chat-item-time">{formatListTime(conv.last_message_time)}</span>
                </span>
                <span className="admin-chat-item-listing">{conv.listing_title}{conv.listing_product_id ? ` · ${conv.listing_product_id}` : ''}</span>
                <span className="admin-chat-item-preview">
                  {conv.last_message_body || t('No messages yet.')}
                </span>
              </span>
              {Number(conv.unread_count) > 0 && (
                <span className="admin-chat-unread">{conv.unread_count}</span>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* ── Middle: chat thread ── */}
      <section className="admin-chat-main" aria-label={selected ? nameOf(selected) : t('Chat')}>
        {selected ? (
          <>
            <div className="admin-chat-head">
              <button
                type="button"
                className="admin-chat-back"
                aria-label={t('Back to chat list')}
                onClick={() => onMobileViewChange('list')}
              >
                ‹
              </button>
              <Avatar name={nameOf(selected)} size={38} />
              <div className="admin-chat-head-main">
                <div className="admin-chat-head-name">
                  <span className="admin-chat-head-name-text">{nameOf(selected)}</span>
                  {selected.type === 'admin_support' && (
                    <span className="admin-chat-support">{t('Support')}</span>
                  )}
                </div>
                <div className="admin-chat-head-sub">
                  {isSeller ? t('Seller') : t('Buyer')}
                </div>
              </div>
              <button
                type="button"
                className="admin-chat-info-btn"
                aria-expanded={showInfo}
                onClick={() => setShowInfo((v) => !v)}
              >
                {t('Details')}
              </button>
            </div>

            <div className="admin-chat-product">
              <a href={`/listing/${selected.listing_id}`} style={{ alignItems: 'center', color: 'inherit', display: 'flex', flex: 1, gap: '12px', minWidth: 0, textDecoration: 'none' }}>
                {selected.listing_cover ? (
                  <img src={selected.listing_cover} alt="" />
                ) : (
                  <span className="admin-chat-product-thumb" aria-hidden="true" />
                )}
                <span className="admin-chat-product-main">
                  <span className="admin-chat-product-title">{selected.listing_title}{selected.listing_product_id ? <span style={{ background: '#ede9fe', borderRadius: '6px', color: '#7c3aed', fontSize: '11px', fontWeight: 700, letterSpacing: '0.03em', marginLeft: '8px', padding: '3px 7px', verticalAlign: 'middle' }}>{selected.listing_product_id}</span> : null}</span>
                  <span className="admin-chat-product-price">{formatPrice(selected.listing_price)}</span>
                </span>
              </a>
              <StatusTag status={selected.listing_status} size="sm" />
              {isSeller && onChangeOffer && (
                <button
                  type="button"
                  className="admin-change-offer-btn"
                  onClick={() => onChangeOffer(selected)}
                  style={{
                    background: '#7c3aed', border: 0, borderRadius: '999px', color: '#fff',
                    cursor: 'pointer', flexShrink: 0, fontFamily: 'inherit', fontSize: '13px',
                    fontWeight: 700, minHeight: '44px', padding: '8px 14px', whiteSpace: 'nowrap',
                  }}
                >
                  更改 Offer
                </button>
              )}
            </div>
            {isSeller && offerChangeLines(selected).length > 0 && (
              <div className="chat-status-line" style={{ lineHeight: 1.6 }}>
                Offer 更改（賣家接受後生效）：{offerChangeLines(selected).join('；')}
              </div>
            )}

            <MessageThread
              messages={threadMessages}
              currentUserId={adminId}
              onSend={(body) => onSend(selected, body)}
              height="100%"
              draftRef={draftRef}
              renderAboveInput={
                <QuickReplyBar tabType={isSeller ? 'seller' : 'buyer'} onSelect={onQuickReply} />
              }
            />
          </>
        ) : (
          <div className="admin-empty admin-chat-empty">{t('No conversations yet')}</div>
        )}
      </section>

      {/* ── Right: info rail ── */}
      <aside className="admin-chat-info" aria-label={t('Details')}>
        {selected && (
          <>
            <button
              type="button"
              className="admin-chat-info-close"
              aria-label={t('Close details')}
              onClick={() => setShowInfo(false)}
            >
              ×
            </button>
            <div className="admin-chat-profile">
              <Avatar name={nameOf(selected)} size={56} />
              <div className="admin-chat-profile-name">{nameOf(selected)}</div>
              <div className="admin-chat-profile-role">{isSeller ? t('Seller') : t('Buyer')}</div>
              <a className="admin-chat-profile-link" href={`/listing/${selected.listing_id}`}>
                {t('View listing')}
              </a>
            </div>

            <div className="admin-chat-info-card">
              <div className="admin-chat-info-title">{t('Related listing')}</div>
              <a className="admin-chat-product" href={`/listing/${selected.listing_id}`}>
                {selected.listing_cover ? (
                  <img src={selected.listing_cover} alt="" />
                ) : (
                  <span className="admin-chat-product-thumb" aria-hidden="true" />
                )}
                <span className="admin-chat-product-main">
                  <span className="admin-chat-product-title">{selected.listing_title}{selected.listing_product_id ? <span style={{ background: '#ede9fe', borderRadius: '6px', color: '#7c3aed', fontSize: '11px', fontWeight: 700, letterSpacing: '0.03em', marginLeft: '8px', padding: '3px 7px', verticalAlign: 'middle' }}>{selected.listing_product_id}</span> : null}</span>
                  <span className="admin-chat-product-price">{formatPrice(selected.listing_price)}</span>
                </span>
              </a>
              {specTags.length > 0 && (
                <div className="admin-chat-tags">
                  {specTags.map((tag) => (
                    <span key={tag} className="admin-chat-tag">{tag}</span>
                  ))}
                </div>
              )}
              {selected.listing_description && (
                <p className="admin-chat-desc">{selected.listing_description}</p>
              )}
              <div className="admin-chat-info-row">
                <span>{t('Status')}</span>
                <StatusTag status={selected.listing_status} size="sm" />
              </div>
            </div>

            {isSeller ? (
              <button
                type="button"
                className="admin-chat-edit-btn"
                onClick={() => onEditProduct(selected)}
              >
                {t('Edit Product')}
              </button>
            ) : (
              <div className="admin-chat-info-card admin-thread-counter">
                <div className="admin-chat-info-title">{t('Admin Counter Offer')}</div>
                <div className="admin-counter-row" style={{ display: 'flex', gap: '6px' }}>
                  <div
                    style={{
                      alignItems: 'center', background: '#f8fafc', border: '1px solid #e2e8f0',
                      borderRadius: '8px', display: 'flex', flex: 1, gap: '4px', minWidth: 0,
                      padding: '2px 10px',
                    }}
                  >
                    <span style={{ color: '#64748b', fontSize: '13px', fontWeight: 700 }}>HK$</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      className="flex-input admin-counter-input"
                      placeholder={t('Amount')}
                      value={counterInput}
                      onChange={(e) => onCounterInputChange(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') onCounter(selected); }}
                      style={{
                        background: 'transparent', border: 0, color: '#111827', flex: 1,
                        fontFamily: 'inherit', fontSize: '14px', fontWeight: 700,
                        minWidth: 0, outline: 'none', padding: '8px 0', width: '80px',
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    className="admin-counter-btn"
                    disabled={counterLoading || !counterInput}
                    onClick={() => onCounter(selected)}
                    style={{
                      background: '#7c3aed', border: 0, borderRadius: '8px', color: '#fff',
                      cursor: counterLoading || !counterInput ? 'default' : 'pointer',
                      fontFamily: 'inherit', fontSize: '13px', fontWeight: 700,
                      opacity: counterLoading ? 0.7 : 1, padding: '10px 14px',
                    }}
                  >
                    {t('Send')}
                  </button>
                </div>
                {counterError && (
                  <div style={{ color: '#dc2626', fontSize: '12px', fontWeight: 600, marginTop: '6px' }}>
                    {counterError}
                  </div>
                )}
              </div>
            )}
            {!isSeller && (
              <button
                type="button"
                className="admin-chat-edit-btn"
                onClick={() => onEditProduct(selected)}
              >
                {t('Edit Product')}
              </button>
            )}
          </>
        )}
      </aside>
    </div>
  );
};

export default AdminChatRoom;
