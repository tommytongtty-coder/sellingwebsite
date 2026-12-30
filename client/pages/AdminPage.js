import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';

import { shell, card } from '../styles/globals';
import {
  adminGetListings,
  adminGetLogs,
  adminUpdateListing,
  adminApproveListing,
  adminRejectListing,
  adminGetConversations,
  adminOpenListingChat,
  adminGetMessages,
  adminSendMessage,
  adminMarkAsRead,
  adminGetLatestOffer,
  adminCounterOffer,
  adminCounterBuyin,
  adminReceiveBuyin,
  adminPaySeller,
  adminGetOrders,
} from '../services/api';
import { AdminOrderCard, normalizeOrders } from '../components/OrderCards';
import AdminHeader from '../components/AdminHeader';
import AdminLogin from '../components/AdminLogin';
import StatusTag from '../components/StatusTag';
import AdminChatRoom, { parseOfferChanges } from '../components/AdminChatRoom';
import { useAdminAuth } from '../adminAuth';
import { useLanguage } from '../i18n';

const adminDetailFields = [
  { key: 'title', label: 'Product' },
  { key: 'seller_name', label: 'Seller' },
  { key: 'price', label: 'Price' },
  { key: 'condition', label: 'Condition' },
  { key: 'location', label: 'Location' },
  { key: 'gpu_model', label: 'GPU Model' },
  { key: 'status', label: 'Status' },
];

// The two states the admin moderates between. 'active' is labelled "Approve"
// in the UI because that is the action, while the DB stores the resulting state.
const MODERATION_STATUSES = ['pending', 'active'];

function formatStatusLabel(status) {
  if (!status) return '';
  return status.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

const fieldInputStyle = {
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  boxSizing: 'border-box',
  color: '#111827',
  fontFamily: 'inherit',
  fontSize: '15px',
  outline: 'none',
  padding: '11px 12px',
  width: '100%',
};

// Helper: derive a UI accent color from listing id
const accentColors = ['#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b', '#10b981', '#ef4444'];
function getAccent(item) {
  return accentColors[(item.id || 0) % accentColors.length];
}

// Helper: format price number as "HK$X,XXX"
function formatPrice(price) {
  const n = Number(price);
  if (isNaN(n)) return price;
  return 'HK$' + n.toLocaleString('en-HK', { maximumFractionDigits: 0 });
}

// Helper: derive deal type label from booleans
function getDealType(item) {
  if (item.allow_meetup && item.allow_delivery) return 'Meet-up / Delivery';
  if (item.allow_meetup) return 'Meet-up';
  if (item.allow_delivery) return 'Delivery';
  return 'Meet-up';
}

// Helper: map condition enum to display label
function formatCondition(c) {
  const map = { new: 'New', like_new: 'Like New', used: 'Used', open_box: 'Open Box' };
  return map[c] || c;
}

const ADMIN_TABS = ['All Product', 'Seller Messages', 'Buyer Messages', 'Orders', 'Logs'];

const AdminPage = () => {
  const location = useLocation();
  const { admin, loading: adminLoading, signIn, signOut } = useAdminAuth();
  const [adminItems, setAdminItems] = useState([]);
  const [logs, setLogs] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [openThreadId, setOpenThreadId] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [adminCounterInput, setAdminCounterInput] = useState('');
  const [adminCounterError, setAdminCounterError] = useState('');
  const [offerActionLoading, setOfferActionLoading] = useState(false);
  const [threadOffer, setThreadOffer] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  // Where the detail card was opened from, so X/Cancel/Save land back in
  // that seller/buyer conversation instead of jumping to All Product.
  const [detailReturn, setDetailReturn] = useState(null);
  const [offerDraft, setOfferDraft] = useState(null);
  const [offerBusy, setOfferBusy] = useState(false);
  const [offerError, setOfferError] = useState('');
  const [activeAdminTab, setActiveAdminTab] = useState(() => {
    // Notification deep links: ?tab=Orders / Buyer Messages / ...
    if (typeof window === 'undefined') return 'All Product';
    const tab = new URLSearchParams(window.location.search).get('tab');
    return ADMIN_TABS.includes(tab) ? tab : 'All Product';
  });

  // Notification deep links while already on the Admin page: the route
  // does not remount, so follow ?tab= changes from the router location.
  useEffect(() => {
    const tab = new URLSearchParams(location.search).get('tab');
    if (ADMIN_TABS.includes(tab)) {
      setActiveAdminTab((prev) => (prev === tab ? prev : tab));
      setChatMobileView('list');
    }
  }, [location.search]);
  const [chatMobileView, setChatMobileView] = useState('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [buyinInputs, setBuyinInputs] = useState({});
  const [buyinBusyId, setBuyinBusyId] = useState(null);
  const draftSetterRef = useRef(null);
  const { t } = useLanguage();

  const handleQuickReply = (text) => {
    if (draftSetterRef.current) {
      draftSetterRef.current((prev) => prev ? prev + ' ' + text : text);
    }
  };

  const loadListings = useCallback(() => {
    adminGetListings()
      .then((rows) => { setAdminItems(rows); setLoadError(''); })
      .catch((err) => setLoadError(err.message || 'Failed to load listings'));
  }, []);

  useEffect(() => { if (admin) loadListings(); }, [admin, loadListings]);

  useEffect(() => {
    if (!admin || activeAdminTab !== 'Logs' || logs.length > 0) return;
    adminGetLogs()
      .then((rows) => setLogs(rows))
      .catch((err) => setActionError(err.message || 'Failed to load logs'));
  }, [admin, activeAdminTab, logs.length]);

  const loadConversations = useCallback(() => {
    adminGetConversations()
      .then((rows) => setConversations(rows))
      .catch((err) => setActionError(err.message || 'Failed to load conversations'));
  }, []);

  const loadOrders = useCallback(() => {
    setLoadingOrders(true);
    return adminGetOrders()
      .then((rows) => { setOrders(normalizeOrders(rows)); setOrdersError(''); })
      .catch((err) => setOrdersError(err.message || '載入訂單失敗，請再試一次'))
      .finally(() => setLoadingOrders(false));
  }, []);

  useEffect(() => {
    if (admin && activeAdminTab === 'Orders') loadOrders();
  }, [admin, activeAdminTab, loadOrders]);

  useEffect(() => {
    if (!admin || (activeAdminTab !== 'Seller Messages' && activeAdminTab !== 'Buyer Messages')) return;
    loadConversations();
  }, [admin, activeAdminTab, loadConversations]);

  const loadThread = useCallback((conversationId) => (
    adminGetMessages(conversationId)
      .then((rows) => setThreadMessages(rows))
      .catch((err) => setActionError(err.message || 'Failed to load messages'))
  ), []);

  const openThreadById = useCallback((conversationId, listingId) => {
    setOpenThreadId(conversationId);
    setThreadMessages([]);
    setThreadOffer(null);
    setAdminCounterInput('');
    setAdminCounterError('');
    setActionError('');
    // Load offer for buyer conversations
    if (listingId) {
      adminGetLatestOffer(listingId)
        .then((offer) => setThreadOffer(offer))
        .catch(() => {});
    }
    return loadThread(conversationId).then(() => {
      adminMarkAsRead(conversationId).then(loadConversations).catch(() => {});
    });
  }, [loadThread, loadConversations]);

  // Collapse an open thread, or open it and clear its unread badge
  const openThread = (conv) => {
    if (openThreadId === conv.id) {
      setOpenThreadId(null);
      setThreadMessages([]);
      setThreadOffer(null);
      return;
    }
    openThreadById(conv.id, conv.listing_id);
  };

  // From the product detail card: open (or create) that listing's thread and
  // jump to it in the Messages tab
  const chatAboutProduct = () => {
    if (!selectedProduct) return;
    setActionError('');
    adminOpenListingChat(selectedProduct.id)
      .then((conv) => {
        setSelectedProduct(null);
        setActiveAdminTab('Seller Messages');
        setChatMobileView('chat');
        loadConversations();
        return openThreadById(conv.id);
      })
      .catch((err) => setActionError(err.message || 'Could not open chat'));
  };

  const handleAdminCounter = (conv) => {
    if (offerActionLoading) return;
    setAdminCounterError('');
    const n = Number(adminCounterInput);
    if (isNaN(n) || n <= 0) { setAdminCounterError(t('Please enter a valid amount')); return; }
    setOfferActionLoading(true);

    // Use structured counter API if we have the offer, otherwise fall back to chat message
    if (threadOffer && threadOffer.id) {
      adminCounterOffer(threadOffer.id, n)
        .then(() => loadThread(conv.id))
        .then(() => { setAdminCounterInput(''); })
        .catch((err) => setActionError(err.message || 'Action failed'))
        .finally(() => setOfferActionLoading(false));
    } else {
      // Fallback: try to load offer first, then counter
      adminGetLatestOffer(conv.listing_id)
        .then((offer) => {
          if (offer && offer.id) {
            setThreadOffer(offer);
            return adminCounterOffer(offer.id, n);
          }
          // No offer found — send as plain message
          const msg = `${t('Admin Counter Offer')}: ${formatPrice(n)}`;
          return adminSendMessage(conv.id, msg);
        })
        .then(() => loadThread(conv.id))
        .then(() => { setAdminCounterInput(''); })
        .catch((err) => setActionError(err.message || 'Action failed'))
        .finally(() => setOfferActionLoading(false));
    }
  };

  const adminTabs = ['All Product', 'Seller Messages', 'Buyer Messages', 'Orders', 'Logs'];

  // Filter conversations by role: seller chats have admin as buyer_id, buyer chats have admin as seller_id
  const sellerConversations = conversations.filter((c) => c.buyer_id === admin.id);
  const buyerConversations = conversations.filter((c) => c.seller_id === admin.id);

  // Filter by title, seller, listing id, or product_id
  const query = search.trim().toLowerCase();
  const searchedItems = query
    ? adminItems.filter((item) =>
        String(item.id) === query ||
        (item.product_id || '').toLowerCase().includes(query) ||
        (item.title || '').toLowerCase().includes(query) ||
        (item.seller_name || '').toLowerCase().includes(query)
      )
    : adminItems;
  const visibleItems = statusFilter === 'all'
    ? searchedItems
    : searchedItems.filter((item) => item.status === statusFilter);
  const statusCounts = adminItems.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});

  const handlePriceChange = (id, nextPrice) => {
    setAdminItems((items) =>
      items.map((item) => (item.id === id ? { ...item, price: nextPrice } : item))
    );
  };

  // originalStatus lets save tell an intentional moderation change apart from
  // a status the admin never touched
  const openProductDetail = (item, returnCtx) => {
    setDetailReturn(returnCtx || null);
    setSelectedProduct({ ...item, originalStatus: item.status });
  };

  const restoreDetailReturn = () => {
    if (!detailReturn) return;
    setActiveAdminTab(detailReturn.tab);
    setChatMobileView('chat');
    loadConversations();
    if (detailReturn.convId) openThreadById(detailReturn.convId, detailReturn.listingId);
    setDetailReturn(null);
  };

  const closeProductDetail = () => {
    setSelectedProduct(null);
    restoreDetailReturn();
  };

  useEffect(() => {
    if (!selectedProduct) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closeProductDetail(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedProduct, detailReturn]);

  const handleProductDetailChange = (key, value) => {
    setSelectedProduct((product) => (product ? { ...product, [key]: value } : product));
  };

  // Each action persists server-side and is written to admin_logs, then we
  // refetch so the table reflects what the database actually holds
  const runAction = (action) => {
    if (!selectedProduct) return;
    setActionError('');
    action(selectedProduct)
      .then(() => { setSelectedProduct(null); setLogs([]); loadListings(); restoreDetailReturn(); })
      .catch((err) => setActionError(err.message || 'Action failed'));
  };

  // Saves the edited fields, then applies a moderation change if the admin
  // switched the Status dropdown. Choosing "Approve" runs the real approve
  // action (sets active + certified, logs 'approve_listing') and runs last so
  // its write is not overwritten by the field update.
  const saveProductDetail = () => runAction((product) => {
    const statusChanged = product.status !== product.originalStatus;
    const approving = statusChanged && product.status === 'active';

    const fields = {
      title: product.title,
      price: product.price,
      condition: product.condition,
      location: product.location,
      gpu_model: product.gpu_model,
    };
    // Only touch status when it was deliberately changed to something other
    // than Approve; untouched statuses are left exactly as they were
    if (statusChanged && !approving) fields.status = product.status;

    return adminUpdateListing(product.id, fields)
      .then(() => (approving ? adminApproveListing(product.id) : null));
  });

  const rejectProductDetail = () => runAction((product) => adminRejectListing(product.id));

  // Wait for any stored admin token to be validated before deciding what to show
  if (adminLoading) {
    return <div style={{ background: '#0b1020', minHeight: '100vh' }} />;
  }

  if (!admin) {
    return <AdminLogin onSignIn={signIn} />;
  }

  const inChatThread =
    (activeAdminTab === 'Seller Messages' || activeAdminTab === 'Buyer Messages') &&
    chatMobileView === 'chat';

  return (
    <div
      className="admin-page"
      data-mobile-view={inChatThread ? 'chat' : 'list'}
      style={{
        background:
          'radial-gradient(circle at top left, rgba(139, 92, 246, 0.08), transparent 28%), #f6f7fb',
        color: '#111827',
        fontFamily: 'Roboto, sans-serif',
        minHeight: '100vh',
      }}
    >
    <AdminHeader
      tabs={adminTabs}
      activeTab={activeAdminTab}
      onTabChange={(tab) => {
        setActiveAdminTab(tab);
        setChatMobileView('list');
        if (tab === 'Seller Messages' || tab === 'Buyer Messages') {
          setOpenThreadId(null);
          setThreadMessages([]);
        }
      }}
      search={search}
      onSearchChange={setSearch}
      showSearch={activeAdminTab === 'All Product'}
      admin={admin}
      onSignOut={signOut}
    />

    <div className="page-shell admin-shell" style={{ ...shell, paddingBottom: '60px', paddingTop: '28px' }}>
      {(loadError || actionError) && (
        <div
          className="admin-error"
          role="alert"
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '14px',
            color: '#b91c1c',
            fontSize: '14px',
            fontWeight: 600,
            lineHeight: 1.6,
            marginBottom: '18px',
            padding: '16px 18px',
          }}
        >
          {loadError || actionError}
        </div>
      )}

      <section className="admin-section" style={{ ...card, overflow: 'hidden' }}>
        <div
          className="admin-page-head"
          style={{
            alignItems: 'center',
            borderBottom: '1px solid #eef2f7',
            display: 'flex',
            justifyContent: 'space-between',
            padding: '24px 26px',
          }}
        >
          <div>
            <h1 style={{ fontSize: '30px', margin: '0 0 6px' }}>
              {activeAdminTab === 'All Product' ? t('Admin Page') : t(activeAdminTab)}
            </h1>
            <div className="admin-page-subtitle" style={{ color: '#64748b', fontSize: '14px' }}>
              {activeAdminTab === 'All Product' && t('All listed products in the marketplace.')}
              {activeAdminTab === 'Seller Messages' && t('Chat with sellers about their listings.')}
              {activeAdminTab === 'Buyer Messages' && t('Chat with buyers and send counter offers.')}
              {activeAdminTab === 'Orders' && '確認收款、安排交收同完成買家訂單。'}
              {activeAdminTab === 'Logs' && t('Recent admin actions.')}
            </div>
          </div>
          <div
            style={{
              background: '#f5f3ff',
              borderRadius: '999px',
              color: '#7c3aed',
              fontSize: '14px',
              fontWeight: 700,
              padding: '10px 14px',
            }}
          >
            {activeAdminTab === 'All Product' && <>{visibleItems.length} {t('products')}</>}
            {activeAdminTab === 'Seller Messages' && <>{sellerConversations.length}</>}
            {activeAdminTab === 'Buyer Messages' && <>{buyerConversations.length}</>}
            {activeAdminTab === 'Orders' && <>{orders.length}</>}
            {activeAdminTab === 'Logs' && <>{logs.length}</>}
          </div>
        </div>

        {activeAdminTab === 'All Product' && (
        <>
        <div className="admin-status-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '14px 26px 0' }}>
          {[['all', t('All')], ...Object.keys(statusCounts).sort().map((st) => [st, formatStatusLabel(st)])].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={statusFilter === value}
              onClick={() => setStatusFilter(value)}
              style={{
                background: statusFilter === value ? '#7c3aed' : '#f1f5f9',
                border: 0,
                borderRadius: '999px',
                color: statusFilter === value ? '#fff' : '#475569',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '13px',
                fontWeight: 700,
                padding: '8px 14px',
              }}
            >
              {label} {value === 'all' ? adminItems.length : statusCounts[value]}
            </button>
          ))}
        </div>
        {visibleItems.length === 0 && (
          <div className="admin-empty" style={{ color: '#94a3b8', fontSize: '14px', padding: '36px 20px', textAlign: 'center' }}>
            {t('No products match.')}
            <div>
              <button type="button" onClick={() => { setSearch(''); setStatusFilter('all'); }} style={{ background: '#ede9fe', border: 0, borderRadius: '999px', color: '#7c3aed', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 700, marginTop: '12px', minHeight: '44px', padding: '10px 18px' }}>
                {t('Clear filters')}
              </button>
            </div>
          </div>
        )}
        <div className="admin-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="admin-table" style={{ borderCollapse: 'collapse', minWidth: '960px', width: '100%' }}>
            <thead>
              <tr style={{ background: '#f8fafc', color: '#64748b', fontSize: '12px', textAlign: 'left' }}>
                {['Product', 'Seller', 'Price', 'Condition', 'Location', 'Deal Type', 'Certified?', 'Status'].map((heading) => (
                  <th key={heading} style={{ padding: '14px 18px', textTransform: 'uppercase' }}>
                    {t(heading)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((item) => (
                <tr key={item.id} style={{ borderTop: '1px solid #eef2f7' }}>
                  <td className="admin-cell-product" data-label={t('Product')} style={{ padding: '18px' }}>
                    <div className="admin-product-cell" style={{ alignItems: 'center', display: 'flex', gap: '12px' }}>
                      <div
                        style={{
                          background: getAccent(item),
                          borderRadius: '12px',
                          boxShadow: `0 0 0 6px ${getAccent(item)}18`,
                          flexShrink: 0,
                          height: '38px',
                          width: '38px',
                        }}
                      />
                      <div>
                        <button
                          type="button"
                          onClick={() => openProductDetail(item)}
                          className="admin-product-title"
                          aria-label={`Open details for ${item.title}`}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#111827',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            fontSize: '15px',
                            fontWeight: 700,
                            padding: 0,
                            textAlign: 'left',
                          }}
                        >
                          {item.title}
                        </button>
                        <div style={{ color: '#7c3aed', fontSize: '11px', fontWeight: 700, marginTop: '4px' }}>
                          {item.product_id || `#${item.id}`}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td data-label={t('Seller')} style={{ color: '#475569', fontSize: '14px', padding: '18px' }}>{item.seller_name}</td>
                  <td data-label={t('Price')} style={{ padding: '18px' }}>
                    <input
                      className="admin-price-input"
                      type="text"
                      aria-label={`Price for ${item.title}`}
                      inputMode="decimal"
                      value={item.price}
                      onChange={(e) => handlePriceChange(item.id, e.target.value)}
                      style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        color: '#111827',
                        fontSize: '15px',
                        fontWeight: 700,
                        outline: 'none',
                        padding: '9px 11px',
                        width: '110px',
                      }}
                    />
                  </td>
                  <td data-label={t('Condition')} style={{ color: '#475569', fontSize: '14px', padding: '18px' }}>{formatCondition(item.condition)}</td>
                  <td data-label={t('Location')} style={{ color: '#475569', fontSize: '14px', padding: '18px' }}>{item.location}</td>
                  <td data-label={t('Deal Type')} style={{ color: '#475569', fontSize: '14px', padding: '18px' }}>{getDealType(item)}</td>
                  <td data-label={t('Certified?')} style={{ padding: '18px' }}>
                    <input
                      className="admin-certified-check"
                      type="checkbox"
                      checked={Boolean(item.is_certified)}
                      readOnly
                      aria-label={`Certified ${item.title}`}
                      style={{
                        accentColor: '#7c3aed',
                        cursor: 'pointer',
                        height: '18px',
                        width: '18px',
                      }}
                    />
                  </td>
                  <td className="admin-cell-status" data-label={t('Status')} style={{ padding: '18px' }}>
                    <StatusTag status={item.status} />
                    {(item.status==='pending' || (item.buyin_status && item.buyin_status!=='none')) && (
                      <div className="admin-buyin-status" style={{fontSize:'12px',color:'#64748b',marginTop:'6px',lineHeight:1.5}}>買入狀態: {{none:'待還價',countered:'已還價等賣家',rejected:'賣家拒絕',accepted:'賣家接受等收貨',received:'已收貨等付款',owned:'店舖擁有'}[item.buyin_status||'none'] || item.buyin_status}{item.buyin_counter_price ? ` · 還價 HK$${Number(item.buyin_counter_price).toLocaleString()}` : ''}{item.buyin_seller_payout ? ` · 結算 HK$${Number(item.buyin_seller_payout).toLocaleString()}（平台費 HK$${Number(item.buyin_platform_fee).toLocaleString()}）` : ''}</div>
                    )}
                    <div className="admin-buyin-actions" style={{display:'flex',gap:'6px',flexWrap:'wrap',marginTop:'8px'}}>
                      {(!item.buyin_status || item.buyin_status==='none' || item.buyin_status==='countered' || item.buyin_status==='rejected') && item.status==='pending' && (
                        <>
                          <input className="admin-buyin-input" type="number" inputMode="decimal" min="0.01" step="any" aria-label={`買入還價 ${item.title}`}
                            value={buyinInputs[item.id] !== undefined ? buyinInputs[item.id] : (item.buyin_counter_price || '')} placeholder={`開價 HK$${Number(item.price).toLocaleString()}`}
                            onChange={(e)=>{const v=e.target.value;setBuyinInputs(prev=>({...prev,[item.id]:v}));}}
                            style={{border:'1px solid #cbd5e1',borderRadius:'999px',fontSize:'14px',minHeight:'44px',padding:'6px 12px',width:'132px'}} />
                          <button type="button" disabled={buyinBusyId===item.id || !(Number(buyinInputs[item.id] !== undefined ? buyinInputs[item.id] : item.buyin_counter_price) > 0)} style={{minHeight:'44px',padding:'6px 12px',borderRadius:'999px',border:'1px solid #7c3aed',color:'#7c3aed',background:'#fff',cursor:'pointer',fontWeight:700,whiteSpace:'nowrap',opacity:buyinBusyId===item.id?0.6:1}}
                            onClick={()=>{const v=Number(buyinInputs[item.id] !== undefined ? buyinInputs[item.id] : item.buyin_counter_price); if(!(v>0)){setActionError('請輸入有效買入還價');return;} setBuyinBusyId(item.id); setActionError(''); adminCounterBuyin(item.id, v).then(loadListings).catch(e=>setActionError(e.message)).finally(()=>setBuyinBusyId(null));}}>買入還價</button>
                        </>
                      )}
                      {item.buyin_status==='accepted' && (
                        <button type="button" disabled={buyinBusyId===item.id} style={{minHeight:'44px',padding:'6px 12px',borderRadius:'999px',border:0,color:'#fff',background:'#7c3aed',cursor:'pointer',fontWeight:700,whiteSpace:'nowrap',opacity:buyinBusyId===item.id?0.6:1}}
                          onClick={()=>{if(!window.confirm('確認已收到賣家交貨？'))return; setBuyinBusyId(item.id); setActionError(''); adminReceiveBuyin(item.id).then(loadListings).catch(e=>setActionError(e.message)).finally(()=>setBuyinBusyId(null));}}>確認收貨</button>
                      )}
                      {item.buyin_status==='received' && (
                        <button type="button" disabled={buyinBusyId===item.id} style={{minHeight:'44px',padding:'6px 12px',borderRadius:'999px',border:0,color:'#fff',background:'#059669',cursor:'pointer',fontWeight:700,whiteSpace:'nowrap',opacity:buyinBusyId===item.id?0.6:1}}
                          onClick={()=>{if(!window.confirm(`確認已付款 HK$${Number(item.buyin_seller_payout||0).toLocaleString()} 俾賣家？`))return; setBuyinBusyId(item.id); setActionError(''); adminPaySeller(item.id).then(loadListings).catch(e=>setActionError(e.message)).finally(()=>setBuyinBusyId(null));}}>已付款俾賣家</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
        )}

        {(activeAdminTab === 'Seller Messages' || activeAdminTab === 'Buyer Messages') && (
          <AdminChatRoom
            conversations={activeAdminTab === 'Seller Messages' ? sellerConversations : buyerConversations}
            isSeller={activeAdminTab === 'Seller Messages'}
            adminId={admin.id}
            openThreadId={openThreadId}
            threadMessages={threadMessages}
            onSelect={(conv) => openThreadById(conv.id, conv.listing_id)}
            onSend={(conv, body) => adminSendMessage(conv.id, body).then(() => loadThread(conv.id))}
            onQuickReply={handleQuickReply}
            draftRef={draftSetterRef}
            mobileView={chatMobileView}
            onMobileViewChange={setChatMobileView}
            counterInput={adminCounterInput}
            onCounterInputChange={(v) => { setAdminCounterInput(v); setAdminCounterError(''); }}
            counterError={adminCounterError}
            onCounter={handleAdminCounter}
            counterLoading={offerActionLoading}
            onEditProduct={(conv) => {
              const item = adminItems.find((i) => i.id === conv.listing_id) || {
                id: conv.listing_id, title: conv.listing_title, price: conv.listing_price,
                condition: conv.listing_condition, location: conv.listing_location,
                gpu_model: conv.listing_gpu_model, brand: conv.listing_brand,
                description: conv.listing_description, status: conv.listing_status,
                product_id: conv.listing_product_id,
                seller_name: conv.seller_name, buyer_name: conv.buyer_name,
              };
              openProductDetail(item, {
                tab: activeAdminTab, convId: conv.id, listingId: conv.listing_id,
              });
            }}
            onChangeOffer={(conv) => {
              const item = adminItems.find((i) => i.id === conv.listing_id) || {};
              const proposed = parseOfferChanges(conv.buyin_offer_changes);
              const base = {
                title: conv.listing_title || '', price: conv.listing_price || '',
                condition: conv.listing_condition || 'used',
                location: conv.listing_location || '',
                gpu_model: conv.listing_gpu_model || '', brand: conv.listing_brand || '',
                description: conv.listing_description || '',
              };
              setOfferError('');
              setOfferDraft({
                convId: conv.id, listingId: conv.listing_id,
                productId: conv.listing_product_id,
                amount: conv.buyin_counter_price || item.buyin_counter_price || conv.buyin_ask_price || conv.listing_price || '',
                fields: { ...base, ...proposed },
              });
            }}
          />
        )}

        {activeAdminTab === 'Orders' && (
          <div className="admin-orders" style={{ display: 'grid', gap: '14px', minWidth: 0, padding: '18px' }}>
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
              <div style={{ color: '#94a3b8', fontSize: '14px', padding: '36px 20px', textAlign: 'center' }}>
                暫時未有訂單。買家接受還價後，訂單會喺呢度顯示。
              </div>
            )}
            {orders.map((order) => (
              <AdminOrderCard key={order.id} order={order} onChanged={loadOrders} />
            ))}
          </div>
        )}

        {activeAdminTab === 'Logs' && (
          <div className="admin-table-wrap" style={{ overflowX: 'auto' }}>
            <table className="admin-table admin-log-table" style={{ borderCollapse: 'collapse', minWidth: '760px', width: '100%' }}>
              <thead>
                <tr style={{ background: '#f8fafc', color: '#64748b', fontSize: '12px', textAlign: 'left' }}>
                  {['When', 'Admin', 'Action', 'Target'].map((heading) => (
                    <th key={heading} style={{ padding: '14px 18px', textTransform: 'uppercase' }}>
                      {t(heading)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} style={{ borderTop: '1px solid #eef2f7' }}>
                    <td data-label={t('When')} style={{ color: '#475569', fontSize: '14px', padding: '16px 18px' }}>
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td data-label={t('Admin')} style={{ color: '#111827', fontSize: '14px', fontWeight: 700, padding: '16px 18px' }}>
                      {log.admin_name || log.admin_id}
                    </td>
                    <td data-label={t('Action')} style={{ color: '#475569', fontSize: '14px', padding: '16px 18px' }}>
                      {log.action}
                    </td>
                    <td data-label={t('Target')} style={{ color: '#64748b', fontSize: '14px', padding: '16px 18px' }}>
                      {log.target_table} #{log.target_id}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td className="admin-log-empty" colSpan={4} style={{ color: '#94a3b8', fontSize: '14px', padding: '26px', textAlign: 'center' }}>
                      {t('No admin activity yet.')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>

    {selectedProduct && (
      <div
        className="admin-modal-overlay"
        role="presentation"
        onClick={closeProductDetail}
        style={{
          alignItems: 'center',
          background: 'rgba(15, 23, 42, 0.55)',
          bottom: 0,
          display: 'flex',
          justifyContent: 'center',
          left: 0,
          padding: '20px',
          position: 'fixed',
          right: 0,
          top: 0,
          zIndex: 99,
        }}
      >
        <div
          className="admin-modal-dialog"
          role="dialog"
          aria-modal="true"
          aria-label={t('Product detail card')}
          onClick={(e) => e.stopPropagation()}
          style={{
            background: '#ffffff',
            borderRadius: '22px',
            boxShadow: '0 30px 80px rgba(15, 23, 42, 0.28)',
            maxHeight: '88vh',
            maxWidth: '620px',
            overflowY: 'auto',
            width: '100%',
          }}
        >
          <div
            className="admin-modal-head"
            style={{
              alignItems: 'flex-start',
              borderBottom: '1px solid #eef2f7',
              display: 'flex',
              gap: '16px',
              justifyContent: 'space-between',
              padding: '24px 26px',
            }}
          >
            <div style={{ alignItems: 'center', display: 'flex', gap: '14px', minWidth: 0 }}>
              <div
                style={{
                  background: getAccent(selectedProduct),
                  borderRadius: '16px',
                  boxShadow: `0 0 0 7px ${getAccent(selectedProduct)}18`,
                  flexShrink: 0,
                  height: '48px',
                  width: '48px',
                }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ alignItems: 'center', display: 'flex', gap: '10px', marginBottom: '6px' }}>
                  <h2 style={{ color: '#111827', fontSize: '22px', margin: 0 }}>
                    {t('Product Detail Card')}
                  </h2>
                  {selectedProduct.product_id && (
                    <span
                      style={{
                        background: '#ede9fe',
                        borderRadius: '8px',
                        color: '#7c3aed',
                        fontSize: '13px',
                        fontWeight: 700,
                        letterSpacing: '0.03em',
                        padding: '4px 10px',
                      }}
                    >
                      {selectedProduct.product_id}
                    </span>
                  )}
                </div>
                <div style={{ color: '#64748b', fontSize: '14px' }}>
                  {t('View and edit this product information.')}
                </div>
              </div>
            </div>
            <button
              className="admin-modal-close"
              type="button"
              onClick={closeProductDetail}
              aria-label={t('Close product detail card')}
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '999px',
                color: '#475569',
                cursor: 'pointer',
                flexShrink: 0,
                fontSize: '18px',
                height: '36px',
                lineHeight: 1,
                width: '36px',
              }}
            >
              x
            </button>
          </div>

          <div className="admin-modal-body" style={{ display: 'grid', gap: '14px', padding: '24px 26px' }}>
            {actionError && (
              <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', color: '#b91c1c', fontSize: '14px', fontWeight: 600, overflowWrap: 'anywhere', padding: '12px 14px' }}>
                {actionError}
              </div>
            )}
            {adminDetailFields.map((field) => (
              <label key={field.key} style={{ display: 'grid', gap: '7px' }}>
                <span style={{ color: '#475569', fontSize: '13px', fontWeight: 700 }}>
                  {t(field.label)}
                </span>
                {field.key === 'status' ? (
                  <select
                    value={selectedProduct.status || 'pending'}
                    onChange={(e) => handleProductDetailChange('status', e.target.value)}
                    style={fieldInputStyle}
                  >
                    <option value="pending">{t('Pending')}</option>
                    <option value="active">{t('Approve')}</option>
                    {/* Shown only so the card never misreports the stored value */}
                    {!MODERATION_STATUSES.includes(selectedProduct.status) && (
                      <option value={selectedProduct.status}>
                        {formatStatusLabel(selectedProduct.status)}
                      </option>
                    )}
                  </select>
                ) : (
                  <input
                    type="text"
                    inputMode={field.key === 'price' ? 'decimal' : undefined}
                    readOnly={field.key === 'seller_name'}
                    value={selectedProduct[field.key] || ''}
                    onChange={(e) => handleProductDetailChange(field.key, e.target.value)}
                    style={fieldInputStyle}
                  />
                )}
              </label>
            ))}

            <button
              type="button"
              onClick={chatAboutProduct}
              style={{
                alignItems: 'center',
                background: '#ede9fe',
                border: '1px solid #ddd6fe',
                borderRadius: '12px',
                color: '#7c3aed',
                cursor: 'pointer',
                display: 'flex',
                fontFamily: 'inherit',
                fontSize: '15px',
                fontWeight: 700,
                gap: '8px',
                justifyContent: 'center',
                marginTop: '6px',
                padding: '13px',
                width: '100%',
              }}
            >
              {t('Chat')}
              <span style={{ fontSize: '13px', fontWeight: 500 }}>
                {'\u00b7'} {selectedProduct.seller_name}
              </span>
            </button>
          </div>

          <div
            className="admin-modal-foot"
            style={{
              borderTop: '1px solid #eef2f7',
              display: 'flex',
              gap: '12px',
              justifyContent: 'flex-end',
              padding: '18px 26px',
            }}
          >
            <button
              type="button"
              onClick={closeProductDetail}
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '999px',
                color: '#475569',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 700,
                padding: '11px 18px',
              }}
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              onClick={rejectProductDetail}
              style={{
                background: '#ffffff',
                border: '1px solid #fecaca',
                borderRadius: '999px',
                color: '#e11d48',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 700,
                padding: '11px 18px',
              }}
            >
              {t('Reject')}
            </button>
            <button
              type="button"
              onClick={saveProductDetail}
              style={{
                background: '#7c3aed',
                border: '1px solid #7c3aed',
                borderRadius: '999px',
                color: '#ffffff',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 700,
                padding: '11px 18px',
              }}
            >
              {t('Save Changes')}
            </button>
          </div>
        </div>
      </div>
    )}
    {offerDraft && (
      <div
        className="admin-modal-overlay"
        role="presentation"
        onClick={() => !offerBusy && setOfferDraft(null)}
        style={{
          alignItems: 'center', background: 'rgba(15, 23, 42, 0.55)', bottom: 0,
          display: 'flex', justifyContent: 'center', left: 0, padding: '20px',
          position: 'fixed', right: 0, top: 0, zIndex: 100,
        }}
      >
        <div
          className="admin-modal-dialog"
          role="dialog"
          aria-modal="true"
          aria-label="更改 Offer"
          onClick={(e) => e.stopPropagation()}
          style={{
            background: '#ffffff', borderRadius: '22px',
            boxShadow: '0 30px 80px rgba(15, 23, 42, 0.28)', maxHeight: '88vh',
            maxWidth: '620px', overflowY: 'auto', width: '100%',
          }}
        >
          <div style={{ alignItems: 'flex-start', borderBottom: '1px solid #eef2f7', display: 'flex', gap: '16px', justifyContent: 'space-between', padding: '24px 26px' }}>
            <div>
              <h2 style={{ color: '#111827', fontSize: '22px', margin: '0 0 6px' }}>更改 Offer{offerDraft.productId ? ` · ${offerDraft.productId}` : ''}</h2>
              <div style={{ color: '#64748b', fontSize: '14px', lineHeight: 1.6 }}>
                改咗邊個位會喺對話話俾賣家知。更改只適用於呢個對話嘅 Offer，賣家接受後先寫入真正商品資料。
              </div>
            </div>
            <button type="button" aria-label="關閉更改 Offer" onClick={() => !offerBusy && setOfferDraft(null)}
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '999px', color: '#475569', cursor: 'pointer', flexShrink: 0, fontSize: '18px', height: '36px', lineHeight: 1, width: '36px' }}>
              x
            </button>
          </div>
          <div style={{ display: 'grid', gap: '14px', padding: '24px 26px' }}>
            {offerError && (
              <div role="alert" style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', color: '#b91c1c', fontSize: '14px', fontWeight: 600, padding: '12px 14px' }}>{offerError}</div>
            )}
            <label style={{ display: 'grid', gap: '7px' }}>
              <span style={{ color: '#475569', fontSize: '13px', fontWeight: 700 }}>買入還價（HK$，唔可以係零或者負數）</span>
              <input type="number" inputMode="decimal" min="0.01" step="any" value={offerDraft.amount}
                onChange={(e) => setOfferDraft({ ...offerDraft, amount: e.target.value })}
                style={fieldInputStyle} />
            </label>
            {[
              ['title', '商品名稱', 'text'], ['price', '價格', 'decimal'],
              ['location', '地點', 'text'], ['gpu_model', '顯示卡型號', 'text'],
              ['brand', '品牌', 'text'],
            ].map(([key, label, mode]) => (
              <label key={key} style={{ display: 'grid', gap: '7px' }}>
                <span style={{ color: '#475569', fontSize: '13px', fontWeight: 700 }}>{label}</span>
                <input type="text" inputMode={mode === 'decimal' ? 'decimal' : undefined}
                  value={offerDraft.fields[key] || ''}
                  onChange={(e) => setOfferDraft({ ...offerDraft, fields: { ...offerDraft.fields, [key]: e.target.value } })}
                  style={fieldInputStyle} />
              </label>
            ))}
            <label style={{ display: 'grid', gap: '7px' }}>
              <span style={{ color: '#475569', fontSize: '13px', fontWeight: 700 }}>狀況</span>
              <select value={offerDraft.fields.condition || 'used'}
                onChange={(e) => setOfferDraft({ ...offerDraft, fields: { ...offerDraft.fields, condition: e.target.value } })}
                style={fieldInputStyle}>
                <option value="new">全新</option>
                <option value="like_new">近全新</option>
                <option value="used">二手</option>
                <option value="open_box">開盒</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: '7px' }}>
              <span style={{ color: '#475569', fontSize: '13px', fontWeight: 700 }}>描述</span>
              <textarea rows={3} value={offerDraft.fields.description || ''}
                onChange={(e) => setOfferDraft({ ...offerDraft, fields: { ...offerDraft.fields, description: e.target.value } })}
                style={fieldInputStyle} />
            </label>
          </div>
          <div style={{ borderTop: '1px solid #eef2f7', display: 'flex', gap: '12px', justifyContent: 'flex-end', padding: '18px 26px' }}>
            <button type="button" disabled={offerBusy} onClick={() => setOfferDraft(null)}
              style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '999px', color: '#475569', cursor: 'pointer', fontSize: '14px', fontWeight: 700, minHeight: '44px', padding: '11px 18px' }}>
              取消
            </button>
            <button type="button" disabled={offerBusy || !(Number(offerDraft.amount) > 0)}
              onClick={() => {
                const amount = Number(offerDraft.amount);
                if (!(amount > 0)) { setOfferError('還價唔可以係零或者負數'); return; }
                setOfferBusy(true); setOfferError('');
                adminCounterBuyin(offerDraft.listingId, amount, offerDraft.fields)
                  .then(() => {
                    const convId = offerDraft.convId;
                    const listingId = offerDraft.listingId;
                    setOfferDraft(null);
                    loadListings(); loadConversations();
                    if (convId) openThreadById(convId, listingId);
                  })
                  .catch((err) => setOfferError(err.message || '更改 Offer 失敗'))
                  .finally(() => setOfferBusy(false));
              }}
              style={{ background: '#7c3aed', border: '1px solid #7c3aed', borderRadius: '999px', color: '#ffffff', cursor: 'pointer', fontSize: '14px', fontWeight: 700, minHeight: '44px', opacity: offerBusy ? 0.6 : 1, padding: '11px 18px' }}>
              送出 Offer 更改
            </button>
          </div>
        </div>
      </div>
    )}
  </div>
  );
};

export default AdminPage;
