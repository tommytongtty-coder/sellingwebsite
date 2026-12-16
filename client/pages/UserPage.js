import React, { useState, useEffect } from 'react';
import { Link, Redirect, useHistory, useLocation } from 'react-router-dom';

import { shell, card } from '../styles/globals';
import SiteHeader from '../components/SiteHeader';
import { useAuth } from '../auth';
import { useLanguage } from '../i18n';
import { getMyListings, getMyFavorites, getMyOffers, getMyOrders, openAdminChat, sellerAcceptBuyin, sellerRejectBuyin } from '../services/api';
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

const UserPage = () => {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const history = useHistory();
  const location = useLocation();
  const queryTab = new URLSearchParams(location.search).get('tab');
  const [activeTab, setActiveTab] = useState(
    ['Selling', 'Buying', 'Orders', 'Favorites'].includes(queryTab) ? queryTab : 'Selling'
  );
  const tabs = ['Selling', 'Buying', 'Orders', 'Favorites', 'Chat'];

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

  if (!authLoading && !user) {
    return <Redirect to="/login" />;
  }

  const soldCount = sellingItems.filter((i) => i.status === 'sold').length;
  const userRating = user && user.rating ? Number(user.rating).toFixed(1) : '0.0';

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
                {user ? (user.display_name || user.username) : 'My Account'}
              </div>
              <div className="user-profile-meta" style={{ color: '#94a3b8', fontSize: '14px', marginTop: '4px' }}>
                @{user ? user.username : '...'} · {t('Member since')} {user && user.created_at ? new Date(user.created_at).getFullYear() : '...'}
              </div>
            </div>
            <div className="user-profile-stats" style={{ display: 'flex', gap: '32px' }}>
              {[
                { label: t('Listings'), value: String(sellingItems.length) },
                { label: t('Sold'), value: String(soldCount) },
                { label: t('Rating'), value: `\u2605 ${userRating}` },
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
              onClick={() => (tab === 'Chat' ? history.push('/chat') : setActiveTab(tab))}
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
              {tab === 'Favorites' ? <HeartIcon size={16} /> : t(tab)}
            </button>
          ))}
        </div>

        {/* Selling tab */}
        {activeTab === 'Selling' && (
          <div style={{ display: 'grid', gap: '14px' }}>
            <div
              style={{
                alignItems: 'center',
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '4px',
              }}
            >
              <div style={{ fontSize: '16px', fontWeight: 700 }}>
                {t('Your Listings')} ({sellingItems.length})
              </div>
              <Link
                to="/sell"
                style={{
                  background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '14px',
                  fontWeight: 700,
                  padding: '10px 20px',
                  textDecoration: 'none',
                }}
              >
                {t('+ New Listing')}
              </Link>
            </div>

            {loadingSelling && (
              <div style={{ color: '#64748b', fontSize: '14px', padding: '20px', textAlign: 'center' }}>
                {t('Loading listings...')}
              </div>
            )}

            {!loadingSelling && sellingItems.length === 0 && (
              <div className="user-empty-card" style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ color: '#94a3b8', fontSize: '15px', marginBottom: '14px' }}>
                  {t("You don't have any listings yet")}
                </div>
                <Link
                  to="/sell"
                  style={{
                    background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                    borderRadius: '10px',
                    color: '#fff',
                    fontSize: '14px',
                    fontWeight: 700,
                    padding: '12px 24px',
                    textDecoration: 'none',
                  }}
                >
                  {t('Create your first listing')}
                </Link>
              </div>
            )}

            {buyinError && (<div role="alert" style={{background:'#fef2f2',border:'1px solid #fecaca',borderRadius:'12px',color:'#b91c1c',fontSize:'14px',padding:'12px 16px'}}>{buyinError}</div>)}
            {sellingItems.map((item) => {
              const st = STATUS_STYLE[item.status] || STATUS_STYLE.draft;
              return (
                <div
                  className="user-item"
                  key={item.id}
                  onClick={() => goToAdminChat(item.id)}
                  style={{
                    ...card,
                    alignItems: 'center',
                    cursor: 'pointer',
                    display: 'flex',
                    gap: '18px',
                    padding: '20px 24px',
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
                        background: 'linear-gradient(135deg, #8b5cf633, #8b5cf611)',
                        border: '1.5px solid #8b5cf644',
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
                      {formatCondition(item.condition)} · {timeAgo(item.created_at, t)}{item.buyin_status && item.buyin_status!=='none' ? ` · 買入:${{countered:'店長已還價',rejected:'你已拒絕',accepted:'已接受等交貨',received:'店舖已收貨',owned:'已結算歸店舖'}[item.buyin_status]||item.buyin_status}` : ''}{item.buyin_status==='countered' ? ` 店長出價 HK$${Number(item.buyin_counter_price).toLocaleString()}` : ''}{item.buyin_seller_payout ? ` · 成交 HK$${Number(item.buyin_agreed_price).toLocaleString()} − 平台費 HK$${Number(item.buyin_platform_fee).toLocaleString()} = 結算 HK$${Number(item.buyin_seller_payout).toLocaleString()}` : ''}
                    </div>
                  </div>
                  <div className="user-item-price" style={{ color: '#111827', fontSize: '16px', fontWeight: 700, minWidth: '90px', textAlign: 'right' }}>
                    {formatPrice(item.price)}
                  </div>
                  {item.buyin_status === 'countered' && (
                    <div className="user-buyin-actions" style={{display:'flex',gap:'8px',flexShrink:0}}>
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
                  <span
                    className="user-item-badge"
                    style={{
                      background: st.bg,
                      borderRadius: '999px',
                      color: st.color,
                      fontSize: '12px',
                      fontWeight: 700,
                      minWidth: '64px',
                      padding: '6px 14px',
                      textAlign: 'center',
                    }}
                  >
                    {st.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Buying tab */}
        {activeTab === 'Buying' && (
          <div style={{ display: 'grid', gap: '14px' }}>
            {loadingBuying && (
              <div style={{ color: '#64748b', fontSize: '14px', padding: '20px', textAlign: 'center' }}>
                {t('Loading offers...')}
              </div>
            )}

            {!loadingBuying && buyingItems.length === 0 && (
              <div className="user-empty-card" style={{ ...card, padding: '40px', textAlign: 'center' }}>
                <div style={{ color: '#94a3b8', fontSize: '15px' }}>
                  {t("You haven't made any offers yet")}
                </div>
              </div>
            )}

            {buyingItems.map((item) => (
              <div
                className="user-item"
                key={item.id}
                onClick={() => history.push(`/negotiate/${item.listing_id || item.id}`)}
                style={{
                  ...card,
                  alignItems: 'center',
                  cursor: 'pointer',
                  display: 'flex',
                  gap: '18px',
                  padding: '20px 24px',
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
                      background: 'linear-gradient(135deg, #10b98133, #10b98111)',
                      border: '1.5px solid #10b98144',
                      borderRadius: '14px',
                      flexShrink: 0,
                      height: '60px',
                      width: '60px',
                    }}
                  />
                )}
                <div className="user-item-main" style={{ flex: 1, minWidth: 0 }}>
                  <div className="user-item-title" style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', fontSize: '15px', fontWeight: 700, gap: '8px', marginBottom: '4px' }}>
                    <span>{item.title}</span>
                    {item.ref_number && (
                      <span style={{
                        background: '#f1f5f9', borderRadius: '4px', color: '#475569',
                        fontFamily: 'monospace', fontSize: '11px', fontWeight: 700, padding: '2px 6px',
                      }}>{item.ref_number}</span>
                    )}
                  </div>
                  <div style={{ color: '#64748b', fontSize: '13px' }}>
                    {item.amount != null
                      ? `${t('Your offer:')} HK$${Number(item.amount).toLocaleString()} · ${timeAgo(item.created_at, t)}`
                      : `${t('Negotiating')} · ${timeAgo(item.created_at, t)}`
                    }
                  </div>
                </div>
                <div className="user-item-price" style={{ color: '#111827', fontSize: '16px', fontWeight: 700, minWidth: '90px', textAlign: 'right' }}>
                  HK${Number(item.price).toLocaleString()}
                </div>
                <span
                  className="user-item-badge"
                  style={{
                    background: item.offer_status === 'accepted' ? '#d1fae5' : item.offer_status === 'rejected' ? '#fef2f2' : '#ede9fe',
                    borderRadius: '999px',
                    color: item.offer_status === 'accepted' ? '#10b981' : item.offer_status === 'rejected' ? '#dc2626' : '#8b5cf6',
                    fontSize: '12px',
                    fontWeight: 700,
                    minWidth: '64px',
                    padding: '6px 14px',
                    textAlign: 'center',
                    textTransform: 'capitalize',
                  }}
                >
                  {item.offer_status}
                </span>
              </div>
            ))}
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
