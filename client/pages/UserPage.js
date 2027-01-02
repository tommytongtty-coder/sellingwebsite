import React, { useState, useEffect } from 'react';
import { Link, Redirect, useHistory, useLocation } from 'react-router-dom';

import { shell, card } from '../styles/globals';
import SiteHeader from '../components/SiteHeader';
import { useAuth } from '../auth';
import { useLanguage } from '../i18n';
import { getMyListings, getMyFavorites, getMyOffers, getMyOrders, getConversations, openAdminChat, openBuyerAdminChat, sellerAcceptBuyin, sellerRejectBuyin } from '../services/api';
import { BuyerOrderCard, normalizeOrders } from '../components/OrderCards';

const STATUS_STYLE = {
  active:   { color: '#10b981', bg: '#d1fae5', label: 'Active' },
  pending:  { color: '#d97706', bg: '#fef3c7', label: 'Pending' },
  draft:    { color: '#6b7280', bg: '#f3f4f6', label: 'Draft' },
  sold:     { color: '#6b7280', bg: '#f3f4f6', label: 'Sold' },
  rejected: { color: '#dc2626', bg: '#fef2f2', label: 'Rejected' },
};

function formatPrice(price) {
  const n = Number(price);
  if (isNaN(n) || n === 0) return 'Free';
  return `HK$${n.toLocaleString()}`;
}

function formatCondition(c) {
  if (!c) return '';
  return c.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function timeAgo(dateStr, t) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return t('Just now');
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return t('Yesterday');
  return `${days}d`;
}

const HeartIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);


function formatChatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
function money(n) { return `HK$${Number(n || 0).toLocaleString()}`; }
function hasOfferChanges(item) {
  const raw = item && item.buyin_offer_changes;
  if (!raw) return false;
  if (typeof raw === 'object') return Object.keys(raw).length > 0;
  try { return Object.keys(JSON.parse(raw) || {}).length > 0; } catch (e) { return false; }
}
function sellingStatusLine(item, t) {
  const bs = item.buyin_status;
  if (bs === 'countered') return { label: t('Shop quoted'), text: money(item.buyin_counter_price) + (hasOfferChanges(item) ? ' · ' + t('Quote details changed; open the conversation to view') : '') };
  if (bs === 'accepted') return { label: t('Awaiting handover'), text: t('Settlement amount') + ' ' + money(item.buyin_seller_payout) };
  if (bs === 'received') return { label: t('Awaiting shop payment'), text: t('Settlement amount') + ' ' + money(item.buyin_seller_payout) };
  if (bs === 'owned') return { label: t('Sale completed'), text: t('Amount received') + ' ' + money(item.buyin_seller_payout) };
  if (bs === 'rejected') return { label: t('Sale declined'), text: t("You declined the shop's quote") };
  if (item.status === 'pending') return { label: t('Awaiting shop quote'), text: t('Your asking price') + ' ' + money(item.buyin_ask_price || item.price) };
  return { label: t((STATUS_STYLE[item.status] || {}).label || item.status || ''), text: money(item.price) };
}
function buyingStatusLine(item) {
  const st = item.offer_status;
  if (st === 'accepted') return { label: 'ACCEPTED', text: `You offered ${money(item.amount)}` };
  if (st === 'countered') return { label: 'COUNTERED', text: '店長已還價，入去睇' };
  if (st === 'rejected') return { label: 'REJECTED', text: `You offered ${money(item.amount)}` };
  if (item.amount != null) return { label: '', text: `You offered ${money(item.amount)}` };
  return { label: '', text: money(item.price) };
}

// Carousell-style conversation row: Admin icon+name, date, product title,
// latest message, product thumb (SOLD tag), offer status small line.
function ConvRow({ title, cover, sold, conv, fallbackDate, status, onClick, children }) {
  const { t } = useLanguage();
  const unread = conv && Number(conv.unread_count) > 0;
  const line = status || { label: '', text: '' };
  return (
    <div className="conv-row" role="button" tabIndex={0} onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}>
      <div className="conv-row-ava" aria-hidden="true">A</div>
      <div className="conv-row-main">
        <div className="conv-row-top">
          <span className="conv-row-admin">{t('Shop Admin')}{unread && <span className="conv-row-dot" aria-label="未讀" />}</span>
          <span className="conv-row-date">{formatChatDate((conv && (conv.last_message_time || conv.updated_at)) || fallbackDate)}</span>
        </div>
        <div className="conv-row-title">{title}</div>
        <div className="conv-row-msg">{(conv && conv.last_message_body) || t('No messages yet; open the conversation to chat with the shop')}</div>
        <div className="conv-row-status">
          {line.label && <span className="conv-row-status-label">{line.label}&nbsp;&nbsp;</span>}
          <span>{line.text}</span>
        </div>
        {children}
      </div>
      <div className="conv-row-thumb">
        {cover ? <img src={cover} alt="" /> : <span className="conv-row-thumb-empty" aria-hidden="true" />}
        {sold && <span className="conv-row-sold">SOLD</span>}
      </div>
    </div>
  );
}

const UserPage = () => {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const history = useHistory();
  const location = useLocation();
  const queryTab = new URLSearchParams(location.search).get('tab');
  const [activeTab, setActiveTab] = useState(
    ['Selling', 'Buying', 'Orders', 'Favorites'].includes(queryTab) ? queryTab : 'Selling'
  );
  const tabs = ['Selling', 'Buying', 'Orders', 'Favorites'];

  // Deep link support, e.g. /user?tab=Orders after accepting a counter offer
  useEffect(() => {
    if (['Selling', 'Buying', 'Orders', 'Favorites'].includes(queryTab)) setActiveTab(queryTab);
  }, [queryTab]);

  const [sellingItems, setSellingItems] = useState([]);
  const [buyingItems, setBuyingItems] = useState([]);
  const [favoriteItems, setFavoriteItems] = useState([]);
  const [loadingSelling, setLoadingSelling] = useState(true);
  const [loadingBuying, setLoadingBuying] = useState(true);
  const [loadingFavs, setLoadingFavs] = useState(true);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [buyinBusyId, setBuyinBusyId] = useState(null);
  const [buyinError, setBuyinError] = useState('');
  const [conversations, setConversations] = useState([]);

  useEffect(() => {
    if (!user) return;
    getMyListings()
      .then((rows) => setSellingItems(rows))
      .catch((err) => console.error('Failed to load listings:', err))
      .finally(() => setLoadingSelling(false));

    getMyOffers()
      .then((rows) => setBuyingItems(rows))
      .catch((err) => console.error('Failed to load offers:', err))
      .finally(() => setLoadingBuying(false));

    getConversations()
      .then((rows) => setConversations(Array.isArray(rows) ? rows : []))
      .catch(() => setConversations([]));

    getMyFavorites()
      .then((rows) => setFavoriteItems(Array.isArray(rows) ? rows : []))
      .catch(() => setFavoriteItems([]))
      .finally(() => setLoadingFavs(false));
  }, [user]);

  // Only the buyer's own orders (server scopes /mine to the signed-in buyer)
  const loadOrders = () => {
    setLoadingOrders(true);
    return getMyOrders()
      .then((rows) => { setOrders(normalizeOrders(rows)); setOrdersError(''); })
      .catch((err) => setOrdersError(err.message || '載入訂單失敗，請再試一次'))
      .finally(() => setLoadingOrders(false));
  };

  useEffect(() => {
    if (user && activeTab === 'Orders') loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, activeTab]);

  // Open or get the admin chat for a listing, then navigate to it
  const goToAdminChat = (listingId) => {
    openAdminChat(listingId)
      .then((conv) => history.push(`/chat/${conv.id}`))
      .catch((err) => console.error('Failed to open admin chat:', err));
  };
  const goToBuyerChat = (listingId) => {
    openBuyerAdminChat(listingId)
      .then((conv) => history.push(`/chat/${conv.id}`))
      .catch((err) => console.error('Failed to open admin chat:', err));
  };

  if (!authLoading && !user) {
    return <Redirect to="/login" />;
  }

  const paidCount = sellingItems.filter((i) => i.buyin_status === 'owned').length;

  return (
    <div
      style={{
        background:
          'radial-gradient(circle at top left, rgba(139, 92, 246, 0.08), transparent 28%), #f6f7fb',
        color: '#111827',
        fontFamily: 'Roboto, sans-serif',
        minHeight: '100vh',
      }}
    >
      <SiteHeader />

      <div className="page-shell" style={{ ...shell, paddingBottom: '60px', paddingTop: '28px' }}>
        {/* Profile banner */}
        <div
          className="user-profile-card"
          style={{
            ...card,
            background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
            marginBottom: '24px',
            overflow: 'hidden',
            padding: '32px',
            position: 'relative',
          }}
        >
          <div
            style={{
              background: 'radial-gradient(circle, rgba(139,92,246,0.4) 0%, transparent 70%)',
              borderRadius: '50%',
              height: '300px',
              pointerEvents: 'none',
              position: 'absolute',
              right: '-60px',
              top: '-80px',
              width: '300px',
            }}
          />
          <div className="user-profile-row" style={{ alignItems: 'center', display: 'flex', gap: '20px', position: 'relative' }}>
            <div
              className="user-profile-avatar"
              style={{
                alignItems: 'center',
                background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                borderRadius: '50%',
                color: '#fff',
                display: 'flex',
                flexShrink: 0,
                fontSize: '28px',
                fontWeight: 700,
                height: '72px',
                justifyContent: 'center',
                width: '72px',
              }}
            >
              {user ? (user.display_name || user.username || '?')[0].toUpperCase() : '?'}
            </div>
            <div className="user-profile-identity" style={{ flex: 1 }}>
              <div className="user-profile-name" style={{ color: '#fff', fontSize: '22px', fontWeight: 700 }}>
                {user ? (user.display_name || user.username) : t('Transaction management center')}
              </div>
              <div className="user-profile-meta" style={{ color: '#94a3b8', fontSize: '14px', marginTop: '4px' }}>
                @{user ? user.username : '...'} · {t('Member since')} {user && user.created_at ? new Date(user.created_at).getFullYear() : '...'}
              </div>
            </div>
            <div className="user-profile-stats" style={{ display: 'flex', gap: '32px' }}>
              {[
                { label: t('GPU sale requests'), value: String(sellingItems.length) },
                { label: t('GPU sales completed'), value: String(paidCount) },
                { label: t('Purchase inquiries'), value: String(buyingItems.length) },
              ].map((s) => (
                <div className="user-profile-stat" key={s.label} style={{ textAlign: 'center' }}>
                  <div style={{ color: '#fff', fontSize: '22px', fontWeight: 700 }}>{s.value}</div>
                  <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '2px' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div
          className="user-tabs"
          style={{
            borderBottom: '2px solid #e2e8f0',
            display: 'flex',
            gap: '4px',
            marginBottom: '24px',
          }}
        >
          {tabs.map((tab) => (
            <button
              className="user-tab"
              aria-label={tab === 'Favorites' ? t('Favorites') : undefined}
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                alignItems: 'center',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === tab ? '3px solid #8b5cf6' : '3px solid transparent',
                color: activeTab === tab ? '#8b5cf6' : '#64748b',
                cursor: 'pointer',
                display: 'inline-flex',
                fontSize: '15px',
                fontWeight: activeTab === tab ? 700 : 500,
                gap: '6px',
                marginBottom: '-2px',
                padding: '12px 20px',
                transition: 'all 0.15s',
              }}
            >
              {tab === 'Favorites' ? <><HeartIcon size={16} /><span>{t('Favorites')}</span></> : t(({ Selling: 'GPU sale requests', Buying: 'Purchase inquiries', Orders: 'My orders' })[tab] || tab)}
            </button>
          ))}
        </div>

        {/* Selling tab: each listing is a conversation row with Shop Admin */}
        {activeTab === 'Selling' && (
          <div className="conv-list">
            <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', marginBottom: '4px' }}>
              <div style={{ fontSize: '16px', fontWeight: 700 }}>{t('Your GPU sale requests')} ({sellingItems.length})</div>
              <Link to="/sell" style={{ background: 'linear-gradient(135deg, #8b5cf6, #ec4899)', borderRadius: '8px', color: '#fff', fontSize: '14px', fontWeight: 700, padding: '10px 20px', textDecoration: 'none' }}>
                {t('+ Sell a GPU')}
              </Link>
            </div>
            {loadingSelling && <div style={{ color: '#64748b', fontSize: '14px', padding: '20px', textAlign: 'center' }}>{t('Loading listings...')}</div>}
            {!loadingSelling && sellingItems.length === 0 && (
              <div className="user-empty-card" style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ color: '#94a3b8', fontSize: '15px', marginBottom: '14px' }}>{t('No GPU sale requests yet')}</div>
                <Link to="/sell" style={{ background: 'linear-gradient(135deg, #8b5cf6, #ec4899)', borderRadius: '10px', color: '#fff', fontSize: '14px', fontWeight: 700, padding: '12px 24px', textDecoration: 'none' }}>{t('Submit a GPU sale request')}</Link>
              </div>
            )}
            {buyinError && (<div role="alert" style={{background:'#fef2f2',border:'1px solid #fecaca',borderRadius:'12px',color:'#b91c1c',fontSize:'14px',padding:'12px 16px'}}>{buyinError}</div>)}
            {sellingItems.map((item) => {
              const conv = conversations.find((c) => String(c.listing_id) === String(item.id) && String(c.seller_id) === String(user && user.id));
              return (
                <ConvRow key={item.id} title={item.title} cover={item.cover_image}
                  sold={false} conv={conv} fallbackDate={item.created_at}
                  status={sellingStatusLine(item, t)}
                  onClick={() => (conv ? history.push(`/chat/${conv.id}`) : goToAdminChat(item.id))}>
                  {item.buyin_status === 'countered' && (
                    <div className="user-buyin-actions" style={{display:'flex',gap:'8px',marginTop:'10px'}}>
                      <button type="button" disabled={buyinBusyId===item.id} style={{background:'#7c3aed',border:0,borderRadius:'999px',color:'#fff',cursor:'pointer',fontWeight:700,minHeight:'44px',padding:'8px 14px',whiteSpace:'nowrap',opacity:buyinBusyId===item.id?0.6:1}}
                        onClick={(e)=>{e.stopPropagation(); if(!window.confirm(`接受店長買入價 HK$${Number(item.buyin_counter_price).toLocaleString()}？接受後請交貨俾店舖。`))return; setBuyinBusyId(item.id); setBuyinError(''); sellerAcceptBuyin(item.id).then(()=>getMyListings().then(setSellingItems)).catch(err=>setBuyinError(err.message)).finally(()=>setBuyinBusyId(null));}}>
                        接受買入價
                      </button>
                      <button type="button" disabled={buyinBusyId===item.id} style={{background:'#fff',border:'1px solid #dc2626',borderRadius:'999px',color:'#dc2626',cursor:'pointer',fontWeight:700,minHeight:'44px',padding:'8px 14px',whiteSpace:'nowrap',opacity:buyinBusyId===item.id?0.6:1}}
                        onClick={(e)=>{e.stopPropagation(); setBuyinBusyId(item.id); setBuyinError(''); sellerRejectBuyin(item.id).then(()=>getMyListings().then(setSellingItems)).catch(err=>setBuyinError(err.message)).finally(()=>setBuyinBusyId(null));}}>
                        拒絕
                      </button>
                    </div>
                  )}
                </ConvRow>
              );
            })}
          </div>
        )}

        {/* Buying tab: each offer / buyer conversation is a row with Shop Admin */}
        {activeTab === 'Buying' && (
          <div className="conv-list">
            {loadingBuying && <div style={{ color: '#64748b', fontSize: '14px', padding: '20px', textAlign: 'center' }}>{t('Loading offers...')}</div>}
            {!loadingBuying && buyingItems.length === 0 && conversations.filter((c) => String(c.buyer_id) === String(user && user.id)).length === 0 && (
              <div className="user-empty-card" style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ color: '#64748b', fontSize: '15px', marginBottom: 16 }}>{t("You haven't made any offers yet")}</div><Link to="/" className="account-browse-link">{t('Browse shop stock')}</Link>
              </div>
            )}
            {(() => {
              const buyerConvs = conversations.filter((c) => String(c.buyer_id) === String(user && user.id));
              const rows = buyingItems.map((item) => ({
                item, conv: buyerConvs.find((c) => String(c.listing_id) === String(item.listing_id || item.id)),
              }));
              buyerConvs.forEach((conv) => {
                if (!rows.some((r) => String(r.item.listing_id || r.item.id) === String(conv.listing_id))) {
                  rows.push({ item: { id: `conv-${conv.id}`, listing_id: conv.listing_id, title: conv.listing_title, price: conv.listing_price, cover_image: conv.listing_cover, listing_status: conv.listing_status, offer_status: conv.offer_status, amount: conv.offer_amount, created_at: conv.updated_at }, conv });
                }
              });
              return rows.map(({ item, conv }) => (
                <ConvRow key={item.id} title={item.title} cover={item.cover_image}
                  sold={item.listing_status === 'sold'} conv={conv} fallbackDate={item.created_at}
                  status={buyingStatusLine(item)}
                  onClick={() => (conv ? history.push(`/chat/${conv.id}`) : goToBuyerChat(item.listing_id || item.id))}>
                  <button type="button" className="conv-row-negotiate"
                    onClick={(e) => { e.stopPropagation(); history.push(`/negotiate/${item.listing_id || item.id}`); }}>
                    議價 / 出價
                  </button>
                </ConvRow>
              ));
            })()}
          </div>
        )}

        {/* Orders tab (buyer's own orders only) */}
        {activeTab === 'Orders' && (
          <div style={{ display: 'grid', gap: '14px', minWidth: 0 }}>
            <div style={{ fontSize: '16px', fontWeight: 700 }}>我的訂單 ({orders.length})</div>
            {loadingOrders && orders.length === 0 && (
              <div style={{ color: '#64748b', fontSize: '14px', padding: '20px', textAlign: 'center' }}>
                正在載入訂單…
              </div>
            )}
            {ordersError && (
              <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', color: '#b91c1c', fontSize: '14px', fontWeight: 600, overflowWrap: 'anywhere', padding: '12px 16px' }}>
                {ordersError}
                <button type="button" onClick={loadOrders} style={{ background: 'none', border: 0, color: '#7c3aed', cursor: 'pointer', fontFamily: 'inherit', fontSize: '14px', fontWeight: 700, marginLeft: '10px', minHeight: '44px', padding: '6px 8px' }}>
                  再試一次
                </button>
              </div>
            )}
            {!loadingOrders && !ordersError && orders.length === 0 && (
              <div className="user-empty-card" style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ color: '#94a3b8', fontSize: '15px' }}>
                  暫時未有訂單。接受店長還價後，訂單會喺呢度顯示。
                </div>
              </div>
            )}
            {orders.map((order) => (
              <BuyerOrderCard key={order.id} order={order} onChanged={loadOrders} />
            ))}
          </div>
        )}

        {/* Favorites tab */}
        {activeTab === 'Favorites' && (
          <div style={{ display: 'grid', gap: '14px' }}>
            {loadingFavs && (
              <div style={{ color: '#64748b', fontSize: '14px', padding: '20px', textAlign: 'center' }}>
                {t('Loading favorites...')}
              </div>
            )}

            {!loadingFavs && favoriteItems.length === 0 && (
              <div className="user-empty-card" style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ color: '#ef4444', marginBottom: '10px' }}>
                  <HeartIcon size={32} />
                </div>
                <div style={{ color: '#94a3b8', fontSize: '15px', marginBottom: '6px' }}>
                  {t('No favorites yet')}
                </div>
                <div style={{ color: '#cbd5e1', fontSize: '13px' }}>
                  {t('Browse listings to add favorites')}
                </div>
                <Link to="/" className="account-browse-link">{t('Browse shop stock')}</Link>
              </div>
            )}

            {favoriteItems.map((item) => (
              <Link
                className="user-item"
                key={item.id}
                to={`/listing/${item.listing_id || item.id}`}
                style={{
                  ...card,
                  alignItems: 'center',
                  color: 'inherit',
                  display: 'flex',
                  gap: '18px',
                  padding: '20px 24px',
                  textDecoration: 'none',
                }}
              >
                {item.cover_image ? (
                  <img
                    src={item.cover_image}
                    alt=""
                    style={{
                      borderRadius: '14px',
                      flexShrink: 0,
                      height: '60px',
                      objectFit: 'cover',
                      width: '60px',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      background: 'linear-gradient(135deg, #ef444433, #ef444411)',
                      border: '1.5px solid #ef444444',
                      borderRadius: '14px',
                      flexShrink: 0,
                      height: '60px',
                      width: '60px',
                    }}
                  />
                )}
                <div className="user-item-main" style={{ flex: 1, minWidth: 0 }}>
                  <div className="user-item-title" style={{ fontSize: '15px', fontWeight: 700, marginBottom: '4px' }}>
                    {item.title}
                  </div>
                  <div style={{ color: '#64748b', fontSize: '13px' }}>
                    {item.seller_name || ''} {item.condition ? `· ${formatCondition(item.condition)}` : ''}
                  </div>
                </div>
                <div className="user-item-price" style={{ color: '#111827', fontSize: '16px', fontWeight: 700, minWidth: '90px', textAlign: 'right' }}>
                  {formatPrice(item.price)}
                </div>
                <span className="user-item-heart" style={{ color: '#ef4444', flexShrink: 0 }}>
                  <HeartIcon size={20} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserPage;
