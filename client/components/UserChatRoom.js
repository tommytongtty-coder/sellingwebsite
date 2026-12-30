import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import MessageThread from './MessageThread';
import StatusTag from './StatusTag';
import { useLanguage } from '../i18n';

function formatPrice(price) {
  if (price == null || price === '') return '';
  const n = Number(price);
  return isNaN(n) ? price : 'HK$' + n.toLocaleString('en-HK', { maximumFractionDigits: 0 });
}
function formatCondition(c) {
  return ({ new: 'New', like_new: 'Like New', used: 'Used', open_box: 'Open Box' })[c] || c;
}
function formatListTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  if (d.toDateString() === now.toDateString())
    return d.toLocaleTimeString('en-HK', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (Math.floor((now - d) / 86400000) < 7)
    return d.toLocaleDateString('zh-HK', { weekday: 'short' });
  return d.toLocaleDateString('en-HK', { day: 'numeric', month: 'short' });
}
const avatarColors = ['#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b', '#10b981', '#ef4444'];
function Avatar({ name, size = 44 }) {
  const label = (name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <span aria-hidden="true" style={{
      alignItems: 'center', background: avatarColors[(name || '').length % avatarColors.length],
      borderRadius: '50%', color: '#fff', display: 'inline-flex', flexShrink: 0,
      fontSize: size * 0.42, fontWeight: 700, height: size, justifyContent: 'center', width: size,
    }}>{label}</span>
  );
}
function ProductBadge({ id }) {
  if (!id) return null;
  return <span className="user-chat-product-badge" style={{ background: '#ede9fe', borderRadius: '6px', color: '#7c3aed', flexShrink: 0, fontSize: '11px', fontWeight: 700, letterSpacing: '0.03em', padding: '3px 7px', verticalAlign: 'middle' }}>{id}</span>;
}

// Same three-column structure as AdminChatRoom, for regular users:
// conversation list | chat thread with product card | info rail.
// Phones collapse to list -> full-screen thread, info as a sheet.
const UserChatRoom = ({ conversations, selected, messages, currentUserId, onSelect, onSend, mobileView, onMobileViewChange }) => {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const searchRef = useRef(null);
  const infoBtnRef = useRef(null);
  const infoCloseRef = useRef(null);

  // Match AdminChatRoom: switching conversation closes the details sheet.
  useEffect(() => { setShowInfo(false); }, [selected && selected.id]);

  const closeInfo = () => {
    setShowInfo(false);
    if (infoBtnRef.current) infoBtnRef.current.focus();
  };
  const toggleInfo = () => {
    if (showInfo) { closeInfo(); return; }
    setShowInfo(true);
    // On phones the info rail is a bottom sheet: move focus into it.
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches) {
      setTimeout(() => { if (infoCloseRef.current) infoCloseRef.current.focus(); }, 0);
    }
  };
  useEffect(() => {
    if (!showInfo) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closeInfo(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showInfo]);

  const nameOf = (conv) => conv.type === 'admin_support'
    ? t('Shop Admin')
    : (conv.other_user_name || (conv.buyer_id === currentUserId ? conv.seller_name : conv.buyer_name) || '');
  const roleOf = (conv) => conv.type === 'admin_support'
    ? t('Support')
    : (conv.buyer_id === currentUserId ? t('Seller') : t('Buyer'));

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) =>
      nameOf(c).toLowerCase().includes(q) ||
      (c.listing_title || '').toLowerCase().includes(q) ||
      (c.listing_product_id || '').toLowerCase().includes(q) ||
      (c.last_message_body || '').toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, search]);

  const specTags = selected ? [
    selected.listing_brand, selected.listing_gpu_model,
    selected.listing_vram_gb ? `${selected.listing_vram_gb}GB` : null,
    selected.listing_condition ? formatCondition(selected.listing_condition) : null,
    selected.listing_location,
  ].filter(Boolean) : [];

  const productCard = (conv, withStatus) => {
    const inner = (<>
      {conv.listing_cover
        ? <img src={conv.listing_cover} alt="" />
        : <span className="admin-chat-product-thumb" aria-hidden="true" />}
      <span className="admin-chat-product-main">
        <span className="admin-chat-product-title"><span className="user-chat-product-title-text">{conv.listing_title}</span><ProductBadge id={conv.listing_product_id} /></span>
        <span className="admin-chat-product-price">{formatPrice(conv.listing_price)}</span>
      </span>
      {withStatus && <StatusTag status={conv.listing_status} size="sm" />}
    </>);
    return conv.listing_id
      ? <Link className="admin-chat-product" to={`/listing/${conv.listing_id}`}>{inner}</Link>
      : <div className="admin-chat-product">{inner}</div>;
  };

  return (
    <div className={`admin-chat-shell user-chat-shell${showInfo ? ' admin-chat-show-info' : ''}`} data-mobile-view={mobileView}>
      <aside className="admin-chat-list" aria-label={t('Chat list')}>
        <div className="admin-chat-list-head">
          <div className="admin-chat-list-title">
            {t('Chat list')}
            <span className="admin-chat-list-count">{conversations.length}</span>
          </div>
          <label className="admin-chat-search">
            <span aria-hidden="true">⌕</span>
            <input ref={searchRef} type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape' && search) { e.preventDefault(); setSearch(''); } }}
              placeholder={t('Search conversations')} aria-label={t('Search conversations')} />
          </label>
        </div>
        <div className="admin-chat-list-scroll">
          {visible.length === 0 && (
            <div className="admin-empty admin-chat-empty" role="status">
              <div>{search ? t('No conversations match.') : t('No conversations yet')}</div>
              {search && (
                <button type="button" className="user-chat-clear-search"
                  onClick={() => { setSearch(''); if (searchRef.current) searchRef.current.focus(); }}>
                  {t('Clear')}
                </button>
              )}
            </div>
          )}
          {visible.map((conv) => (
            <button key={conv.id} type="button"
              className={`admin-chat-item${selected && selected.id === conv.id ? ' is-active' : ''}${Number(conv.unread_count) > 0 && (!selected || selected.id !== conv.id) ? ' is-unread' : ''}`}
              aria-current={selected && selected.id === conv.id ? 'true' : undefined}
              onClick={() => { onSelect(conv); onMobileViewChange('chat'); }}>
              <Avatar name={nameOf(conv)} />
              <span className="admin-chat-item-main">
                <span className="admin-chat-item-top">
                  <span className="admin-chat-item-name">{nameOf(conv)}</span>
                  <span className="admin-chat-item-time">{formatListTime(conv.last_message_time)}</span>
                </span>
                <span className="admin-chat-item-listing">{conv.listing_title}{conv.listing_product_id ? ` · ${conv.listing_product_id}` : ''}</span>
                <span className="admin-chat-item-preview">{conv.last_message_body || t('No messages yet.')}</span>
              </span>
              {Number(conv.unread_count) > 0 && (!selected || selected.id !== conv.id) && (
                <span className="admin-chat-unread"><span className="user-chat-sr-only">{t('Unread')}: </span>{conv.unread_count}</span>
              )}
            </button>
          ))}
        </div>
      </aside>

      <section className="admin-chat-main" aria-label={selected ? nameOf(selected) : t('Chat')}>
        {selected ? (
          <>
            <div className="admin-chat-head">
              <button type="button" className="admin-chat-back" aria-label={t('Back to chat list')}
                onClick={() => onMobileViewChange('list')}>‹</button>
              <Avatar name={nameOf(selected)} size={38} />
              <div className="admin-chat-head-main">
                <div className="admin-chat-head-name">
                  <span className="user-chat-head-name-text">@{nameOf(selected)}</span>
                  {selected.type === 'admin_support' && <span className="admin-chat-support">{t('Support')}</span>}
                </div>
                <div className="admin-chat-head-sub">{roleOf(selected)}</div>
              </div>
              <button ref={infoBtnRef} type="button" className="admin-chat-info-btn" aria-expanded={showInfo}
                aria-controls="user-chat-info" onClick={toggleInfo}>{t('Details')}</button>
            </div>
            {productCard(selected, true)}
            {(() => {
              const st = selected.listing_status === 'sold' ? 'Item sold'
                : selected.buyin_status === 'countered' ? `Admin offered ${formatPrice(selected.buyin_counter_price)} · 等你接受${(() => { const raw = selected.buyin_offer_changes; const n = !raw ? 0 : typeof raw === 'object' ? Object.keys(raw).length : (() => { try { return Object.keys(JSON.parse(raw) || {}).length; } catch (e) { return 0; } })(); return n ? ' · Offer 資料有更改（接受後生效）' : ''; })()}`
                : selected.buyin_status === 'accepted' ? `ACCEPTED · Settlement ${formatPrice(selected.buyin_seller_payout)}`
                : selected.buyin_status === 'owned' ? `COMPLETED · You received ${formatPrice(selected.buyin_seller_payout)}`
                : selected.offer_status ? `${String(selected.offer_status).toUpperCase()} · You offered ${formatPrice(selected.offer_amount)}`
                : '';
              return st ? <div className="chat-status-line">{st}</div> : null;
            })()}
            <MessageThread messages={messages} currentUserId={currentUserId} onSend={onSend} height="100%" />
          </>
        ) : (
          <div className="admin-empty admin-chat-empty">{t('No conversations yet')}</div>
        )}
      </section>

      <aside id="user-chat-info" className="admin-chat-info" aria-label={t('Details')}>
        {selected && (
          <>
            <button ref={infoCloseRef} type="button" className="admin-chat-info-close" aria-label={t('Close details')}
              onClick={closeInfo}>×</button>
            <div className="admin-chat-profile">
              <Avatar name={nameOf(selected)} size={56} />
              <div className="admin-chat-profile-name">{nameOf(selected)}</div>
              <div className="admin-chat-profile-role">{roleOf(selected)}</div>
              {selected.listing_id && (
                <Link className="admin-chat-profile-link" to={`/listing/${selected.listing_id}`}>{t('View listing')}</Link>
              )}
            </div>
            <div className="admin-chat-info-card">
              <div className="admin-chat-info-title">{t('Related listing')}</div>
              {productCard(selected, false)}
              {specTags.length > 0 && (
                <div className="admin-chat-tags">
                  {specTags.map((tag, i) => <span key={`${tag}-${i}`} className="admin-chat-tag">{tag}</span>)}
                </div>
              )}
              {selected.listing_description && <p className="admin-chat-desc">{selected.listing_description}</p>}
              <div className="admin-chat-info-row">
                <span>{t('Status')}</span>
                <StatusTag status={selected.listing_status} size="sm" />
              </div>
            </div>
            {selected.listing_id && selected.type !== 'admin_support' && selected.buyer_id === currentUserId && (
              <Link className="admin-chat-edit-btn" to={`/negotiate/${selected.listing_id}`}
                style={{ alignItems: 'center', display: 'flex', justifyContent: 'center', textDecoration: 'none' }}>
                {t('Negotiate')}
              </Link>
            )}
          </>
        )}
      </aside>
    </div>
  );
};

export default UserChatRoom;
