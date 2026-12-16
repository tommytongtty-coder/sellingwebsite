import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Redirect, Link } from 'react-router-dom';

import { shell, card } from '../styles/globals';
import SiteHeader from '../components/SiteHeader';
import { formatPrice } from '../components/ListingCard';
import MessageThread from '../components/MessageThread';
import { useAuth } from '../auth';
import { useLanguage } from '../i18n';
import {
  getListing,
  openBuyerAdminChat,
  getMessages,
  sendMessage,
  markAsRead,
  getMyOfferForListing,
  updateOffer,
  acceptCounterOffer,
  buyerCounterOffer,
  startNegotiation,
  getMyOrders,
} from '../services/api';

function fmtHKD(n) {
  return 'HK$' + Number(n).toLocaleString('en-HK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtHKDShort(n) {
  return 'HK$' + Number(n).toLocaleString();
}
function formatCondition(c) {
  if (!c) return '';
  return c.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

// Note: 預計總額 = 買家出價 (no additional fees per business requirement)

// Shared styles
const radioRow = {
  minHeight: '44px',
  alignItems: 'center',
  cursor: 'pointer',
  display: 'flex',
  fontSize: '14px',
  gap: '10px',
  padding: '5px 0',
};
const radioCircle = (sel) => ({
  alignItems: 'center', border: `2px solid ${sel ? '#8b5cf6' : '#cbd5e1'}`,
  borderRadius: '50%', display: 'flex', flexShrink: 0,
  height: '20px', justifyContent: 'center', width: '20px',
});
const radioInner = { background: '#8b5cf6', borderRadius: '50%', height: '10px', width: '10px' };
const dividerLine = { background: '#e2e8f0', height: '1px', margin: '16px 0' };
const costRow = { display: 'flex', gap: '12px', fontSize: '13px', justifyContent: 'space-between', padding: '4px 0' };

const readOnlyRow = { display: 'flex', fontSize: '14px', justifyContent: 'space-between', padding: '6px 0' };

const NegotiatePage = () => {
  const { id } = useParams();
  const { t } = useLanguage();
  const { user, loading: authLoading } = useAuth();

  const [listing, setListing] = useState(null);
  const [listingError, setListingError] = useState('');
  const [listingLoading, setListingLoading] = useState(true);

  const [existingOffer, setExistingOffer] = useState(null);
  const [offerLoaded, setOfferLoaded] = useState(false);

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(true);
  const markedRef = useRef(false);

  // Edit mode
  const [editMode, setEditMode] = useState(false);

  // Editable form state (used in edit mode)
  const [offerInput, setOfferInput] = useState('');
  const [offerError, setOfferError] = useState('');
  const [delivery, setDelivery] = useState('meetup');
  const [payment, setPayment] = useState('payme');
  const [installation, setInstallation] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Counter-offer response
  const [acceptedOrder, setAcceptedOrder] = useState(null);
  const [counterInput, setCounterInput] = useState('');
  const [showCounterInput, setShowCounterInput] = useState(false);

  // Sync form state from offer
  const syncFormFromOffer = (offer) => {
    setOfferInput(offer.amount != null ? String(Number(offer.amount)) : '');
    setDelivery(offer.delivery || 'meetup');
    setPayment(offer.payment || 'payme');
    setInstallation(!!offer.installation);
  };

  // Load listing
  useEffect(() => {
    setListingLoading(true);
    getListing(id)
      .then((row) => { setListing(row); setListingError(''); })
      .catch((err) => setListingError(err.message || 'Failed to load listing'))
      .finally(() => setListingLoading(false));
  }, [id]);

  // Load existing offer (created by ListingPage's startNegotiation)
  useEffect(() => {
    if (!user) return;
    getMyOfferForListing(id)
      .then((offer) => {
        if (offer) {
          setExistingOffer(offer);
          syncFormFromOffer(offer);
        }
      })
      .catch(() => {})
      .finally(() => setOfferLoaded(true));
  }, [id, user]);

  // Open conversation
  useEffect(() => {
    if (!user) return;
    setChatLoading(true);
    openBuyerAdminChat(id)
      .then((conv) => {
        setConversation(conv);
        return getMessages(conv.id).then((rows) => setMessages(rows));
      })
      .catch(() => {})
      .finally(() => setChatLoading(false));
  }, [id, user]);

  // If no offer exists yet (direct URL access), create one
  useEffect(() => {
    if (!user || !offerLoaded || existingOffer) return;
    startNegotiation(id)
      .then((result) => {
        setExistingOffer(result.offer);
        syncFormFromOffer(result.offer);
        if (conversation) {
          getMessages(conversation.id).then((rows) => setMessages(rows));
        }
      })
      .catch(() => {});
  }, [user, offerLoaded, existingOffer, id]);

  useEffect(() => {
    if (!conversation || markedRef.current) return;
    markedRef.current = true;
    markAsRead(conversation.id).catch(() => {});
  }, [conversation]);

  useEffect(() => {
    if (!existingOffer || existingOffer.status !== 'accepted' || acceptedOrder) return;
    getMyOrders()
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : (rows && rows.orders) || [];
        const found = list.find((o) => o.offer_id === existingOffer.id);
        if (found) setAcceptedOrder(found);
      })
      .catch(() => {});
  }, [existingOffer, acceptedOrder]);

  const loadMessages = useCallback(() => {
    if (!conversation) return Promise.resolve();
    return getMessages(conversation.id).then((rows) => setMessages(rows));
  }, [conversation]);

  const handleSend = (body) => sendMessage(conversation.id, body).then(loadMessages);

  if (!authLoading && !user) return <Redirect to="/login" />;

  // Price calculations
  const basePrice = listing ? Number(listing.price) || 0 : 0;
  const minOffer = Math.round(basePrice * 0.6);
  const maxOffer = Math.round(basePrice * 1.4);

  // Saved offer values (for read-only display and cost calc)
  const savedAmount = existingOffer && existingOffer.amount != null ? Number(existingOffer.amount) : null;
  const savedDelivery = existingOffer ? existingOffer.delivery || 'meetup' : 'meetup';
  const savedPayment = existingOffer ? existingOffer.payment || 'payme' : 'payme';
  const savedInstall = existingOffer ? !!existingOffer.installation : false;

  // Fees based on current mode
  const displayAmount = editMode ? (offerInput ? Number(offerInput) : 0) : (savedAmount || 0);
  const displayDelivery = editMode ? delivery : savedDelivery;

  // Enter edit mode
  const handleEnterEdit = () => {
    if (existingOffer) syncFormFromOffer(existingOffer);
    setOfferError('');
    setEditMode(true);
  };

  // Cancel edit
  const handleCancelEdit = () => {
    if (existingOffer) syncFormFromOffer(existingOffer);
    setOfferError('');
    setEditMode(false);
  };

  // Save changes (update existing offer)
  const handleSaveChanges = () => {
    if (!existingOffer || submitting) return;
    if (offerInput) {
      const n = Number(offerInput);
      if (isNaN(n) || n <= 0) { setOfferError(t('Please enter a valid amount')); return; }
      if (n < minOffer) { setOfferError(t('Offer too low, minimum is') + ' ' + fmtHKD(minOffer)); return; }
      if (n > maxOffer) { setOfferError(t('Offer too high, maximum is') + ' ' + fmtHKD(maxOffer)); return; }
    }
    setSubmitting(true);
    setOfferError('');

    updateOffer(existingOffer.id, {
      amount: offerInput ? Number(offerInput) : null,
      delivery,
      payment,
      installation,
    })
      .then((result) => {
        if (result.offer) {
          setExistingOffer(result.offer);
          syncFormFromOffer(result.offer);
        }
        setEditMode(false);
        return loadMessages();
      })
      .catch((err) => setOfferError(err.message || 'Failed to save'))
      .finally(() => setSubmitting(false));
  };

  // Accept admin counter-offer
  const handleAcceptCounter = () => {
    if (!existingOffer || submitting) return;
    setSubmitting(true);
    acceptCounterOffer(existingOffer.id)
      .then((result) => {
        setExistingOffer(result.offer);
        syncFormFromOffer(result.offer);
        if (result.order) setAcceptedOrder(result.order);
        setShowCounterInput(false);
        return loadMessages();
      })
      .catch((err) => setOfferError(err.message || 'Failed to accept'))
      .finally(() => setSubmitting(false));
  };

  // Buyer counter after admin counter
  const handleBuyerCounter = () => {
    if (!existingOffer || submitting) return;
    const n = Number(counterInput);
    if (isNaN(n) || n <= 0) { setOfferError(t('Please enter a valid amount')); return; }
    setSubmitting(true);
    setOfferError('');
    buyerCounterOffer(existingOffer.id, n)
      .then((result) => {
        setExistingOffer(result.offer);
        syncFormFromOffer(result.offer);
        setShowCounterInput(false);
        setCounterInput('');
        return loadMessages();
      })
      .catch((err) => setOfferError(err.message || 'Failed to counter'))
      .finally(() => setSubmitting(false));
  };

  const deliveryLabel = (d) => d === 'meetup' ? t('Meet-up / Pickup') : t('Shipping');
  const paymentLabel = (p) => p === 'payme' ? 'PayMe' : t('Credit Card');
  const installLabel = (i) => i ? t('GPU installation service (+HK$200)') : t('Not required');

  const pendingCounter = existingOffer && existingOffer.pending_counter;
  const isAccepted = existingOffer && existingOffer.status === 'accepted';
  const refNumber = existingOffer && existingOffer.ref_number;

  const statusBadge = () => {
    if (!existingOffer) return null;
    const s = existingOffer.status;
    const styles = {
      pending: { bg: '#fef3c7', color: '#d97706', label: t('Negotiating') },
      countered: { bg: '#ede9fe', color: '#7c3aed', label: t('Countered') },
      accepted: { bg: '#d1fae5', color: '#059669', label: t('Accepted') },
      rejected: { bg: '#fee2e2', color: '#dc2626', label: t('Rejected') },
    };
    const st = styles[s] || styles.pending;
    return (
      <span style={{
        background: st.bg, borderRadius: '999px', color: st.color,
        fontSize: '12px', fontWeight: 700, padding: '4px 12px',
      }}>
        {st.label}
      </span>
    );
  };

  // ═══════════════════════════════════════════════════════════════
  //  READ-ONLY left panel content
  // ═══════════════════════════════════════════════════════════════
  const renderReadOnly = () => (
    <div style={{ padding: '20px' }}>
      {/* Original Price vs Buyer Offer */}
      <div style={{ marginBottom: '12px' }}>
        <div style={readOnlyRow}>
          <span style={{ color: '#64748b' }}>{t('Original Price')}</span>
          <span style={{ fontWeight: 700 }}>{listing ? formatPrice(listing.price) : '—'}</span>
        </div>
        <div style={readOnlyRow}>
          <span style={{ color: '#64748b' }}>{t('Buyer Offer')}</span>
          <span style={{ color: savedAmount ? '#111827' : '#94a3b8', fontWeight: 700 }}>
            {savedAmount ? fmtHKDShort(savedAmount) : t('Not specified')}
          </span>
        </div>
      </div>

      <div style={dividerLine} />

      {/* Transaction details */}
      <div style={readOnlyRow}>
        <span style={{ color: '#64748b' }}>{t('Delivery Method')}</span>
        <span style={{ fontWeight: 600 }}>{deliveryLabel(savedDelivery)}</span>
      </div>
      <div style={readOnlyRow}>
        <span style={{ color: '#64748b' }}>{t('Payment Method')}</span>
        <span style={{ fontWeight: 600 }}>{paymentLabel(savedPayment)}</span>
      </div>
      <div style={readOnlyRow}>
        <span style={{ color: '#64748b' }}>{t('Installation Service')}</span>
        <span style={{ fontWeight: 600 }}>{installLabel(savedInstall)}</span>
      </div>

      <div style={dividerLine} />

      {/* Estimated Total = Buyer Offer (no additional fees) */}
      <div style={{
        borderTop: '2px solid #111827', display: 'flex', fontSize: '15px', fontWeight: 700,
        justifyContent: 'space-between', marginTop: '10px', paddingTop: '10px',
      }}>
        <span>{t('Estimated Total')}</span>
        <span>{savedAmount ? fmtHKD(savedAmount) : '—'}</span>
      </div>

      {/* Pending counter-offer from admin */}
      {pendingCounter && !isAccepted && (
        <div style={{
          background: '#ede9fe', borderRadius: '12px', marginTop: '16px', padding: '14px 16px',
        }}>
          <div style={{ color: '#7c3aed', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
            {t('Admin Counter Offer')}
          </div>
          <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '10px' }}>
            {fmtHKDShort(pendingCounter.amount)}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" onClick={handleAcceptCounter} disabled={submitting}
              style={{
                background: '#059669', border: 0, borderRadius: '8px', color: '#fff',
                cursor: submitting ? 'default' : 'pointer', flex: 1,
                fontSize: '14px', fontWeight: 700, minHeight: '44px', padding: '10px',
              }}>
              {t('Accept')}
            </button>
            <button type="button" onClick={() => { setShowCounterInput(!showCounterInput); setCounterInput(''); }}
              style={{
                background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', color: '#475569',
                cursor: 'pointer', flex: 1, fontSize: '14px', fontWeight: 700, minHeight: '44px', padding: '10px',
              }}>
              {t('Counter')}
            </button>
          </div>
          {showCounterInput && (
            <div style={{ marginTop: '10px' }}>
              <div style={{
                alignItems: 'center', background: '#fff', border: '1px solid #e2e8f0',
                borderRadius: '8px', display: 'flex', gap: '4px', padding: '4px 10px',
              }}>
                <span style={{ color: '#64748b', fontSize: '13px', fontWeight: 700 }}>HK$</span>
                <input type="number" inputMode="decimal" className="flex-input" value={counterInput}
                  onChange={(e) => setCounterInput(e.target.value)}
                  placeholder={t('Your counter amount')}
                  style={{
                    background: 'transparent', border: 0, color: '#111827', flex: 1,
                    fontFamily: 'inherit', fontSize: '16px', fontWeight: 700, minHeight: '44px', minWidth: 0,
                    outline: 'none', padding: '8px 0',
                  }} />
              </div>
              <button type="button" onClick={handleBuyerCounter} disabled={submitting || !counterInput}
                style={{
                  background: '#7c3aed', border: 0, borderRadius: '8px', color: '#fff',
                  cursor: submitting || !counterInput ? 'default' : 'pointer',
                  fontSize: '14px', fontWeight: 700, marginTop: '8px', minHeight: '44px',
                  padding: '10px', width: '100%',
                }}>
                {t('Submit Counter')}
              </button>
            </div>
          )}
        </div>
      )}

      {offerError && !editMode && (
        <div role="alert" style={{
          background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px',
          color: '#b91c1c', fontSize: '14px', fontWeight: 600, marginTop: '16px',
          overflowWrap: 'anywhere', padding: '12px 14px',
        }}>
          {offerError}
        </div>
      )}

      {/* Accepted badge + order handoff */}
      {isAccepted && (
        <div style={{
          background: '#d1fae5', borderRadius: '12px', color: '#065f46',
          fontSize: '14px', marginTop: '16px', padding: '14px 16px',
        }}>
          <div style={{ fontWeight: 700, textAlign: 'center' }}>{t('Transaction confirmed')}</div>
          {acceptedOrder ? (
            <div style={{ lineHeight: 1.7, marginTop: '8px', overflowWrap: 'anywhere', textAlign: 'center' }}>
              訂單已建立，編號 <strong>{acceptedOrder.order_number || `#${acceptedOrder.id}`}</strong>
              {acceptedOrder.total_amount != null && <>，總額 {fmtHKD(acceptedOrder.total_amount)}</>}
              。請去訂單頁選擇交收方式同提交付款。
            </div>
          ) : (
            <div style={{ lineHeight: 1.7, marginTop: '8px', textAlign: 'center' }}>
              請去訂單頁選擇交收方式同提交付款。
            </div>
          )}
          <Link to="/user?tab=Orders" style={{
            alignItems: 'center', background: '#059669', borderRadius: '999px', color: '#fff',
            display: 'flex', fontWeight: 700, justifyContent: 'center', marginTop: '12px',
            minHeight: '44px', padding: '10px 18px', textDecoration: 'none',
          }}>
            去我的訂單
          </Link>
        </div>
      )}

      {/* Edit button */}
      {!isAccepted && (
        <button type="button" onClick={handleEnterEdit}
          style={{
            background: '#111827', border: 0, borderRadius: '12px', color: '#fff',
            cursor: 'pointer', fontFamily: 'inherit', fontSize: '14px', fontWeight: 700,
            marginTop: '16px', padding: '14px 0', textAlign: 'center', width: '100%',
          }}>
          {t('Edit Transaction Details')}
        </button>
      )}
    </div>
  );

  // ═══════════════════════════════════════════════════════════════
  //  EDIT MODE left panel content
  // ═══════════════════════════════════════════════════════════════
  const renderEditForm = () => (
    <div style={{ padding: '20px' }}>
      {/* Offer input */}
      <div style={{ marginBottom: '16px' }}>
        <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '10px' }}>
          {t('Your Offer')}
        </div>
        <div style={{
          alignItems: 'center', background: '#f8fafc', border: '1px solid #e2e8f0',
          borderRadius: '10px', display: 'flex', gap: '6px', padding: '4px 12px',
        }}>
          <span style={{ color: '#64748b', fontSize: '15px', fontWeight: 700 }}>HK$</span>
          <input type="number" inputMode="decimal" className="flex-input" placeholder={t('Enter your offer amount')}
            value={offerInput}
            onChange={(e) => { setOfferInput(e.target.value); setOfferError(''); }}
            style={{
              background: 'transparent', border: 0, color: '#111827', flex: 1,
              fontFamily: 'inherit', fontSize: '15px', fontWeight: 700,
              outline: 'none', padding: '10px 0',
            }} />
        </div>
        {offerError && (
          <div style={{ color: '#dc2626', fontSize: '12px', fontWeight: 600, marginTop: '6px' }}>
            {offerError}
          </div>
        )}
        <div style={{ color: '#94a3b8', fontSize: '11px', marginTop: '4px' }}>
          {t('Acceptable range:')} {fmtHKD(minOffer)} – {fmtHKD(maxOffer)}
        </div>
      </div>

      <div style={dividerLine} />

      {/* Delivery */}
      <div style={{ marginBottom: '14px' }}>
        <div style={{ color: '#111827', fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
          {t('Delivery Method')}
        </div>
        <div onClick={() => setDelivery('meetup')} style={radioRow}>
          <div style={radioCircle(delivery === 'meetup')}>
            {delivery === 'meetup' && <div style={radioInner} />}
          </div>
          <span>{t('Meet-up / Pickup — Free')}</span>
        </div>
        <div onClick={() => setDelivery('shipping')} style={radioRow}>
          <div style={radioCircle(delivery === 'shipping')}>
            {delivery === 'shipping' && <div style={radioInner} />}
          </div>
          <span>{t('Shipping — Buyer pays freight')}</span>
        </div>
      </div>

      <div style={dividerLine} />

      {/* Payment */}
      <div style={{ marginBottom: '14px' }}>
        <div style={{ color: '#111827', fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
          {t('Payment Method')}
        </div>
        <div onClick={() => setPayment('payme')} style={radioRow}>
          <div style={radioCircle(payment === 'payme')}>
            {payment === 'payme' && <div style={radioInner} />}
          </div>
          <span>{t('PayMe — No surcharge')}</span>
        </div>
        <div onClick={() => setPayment('credit_card')} style={radioRow}>
          <div style={radioCircle(payment === 'credit_card')}>
            {payment === 'credit_card' && <div style={radioInner} />}
          </div>
          <span>{t('Credit Card — Extra 5%')}</span>
        </div>
      </div>

      <div style={dividerLine} />

      {/* Installation */}
      <div style={{ marginBottom: '14px' }}>
        <div style={{ color: '#111827', fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
          {t('Installation Service')}
        </div>
        <div onClick={() => setInstallation((prev) => !prev)} style={radioRow}>
          <div style={radioCircle(installation)}>
            {installation && <div style={radioInner} />}
          </div>
          <span>{t('GPU installation service (+HK$200)')}</span>
        </div>
      </div>

      <div style={dividerLine} />

      {/* Estimated Total = Buyer Offer (no additional fees) */}
      <div style={{
        borderTop: '2px solid #111827', display: 'flex', fontSize: '15px', fontWeight: 700,
        justifyContent: 'space-between', marginTop: '10px', paddingTop: '10px',
      }}>
        <span>{t('Estimated Total')}</span>
        <span>{displayAmount ? fmtHKD(displayAmount) : '—'}</span>
      </div>

      {/* Auto-notify hint */}
      <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '16px', textAlign: 'center' }}>
        {t('Auto notify seller on save')}
      </div>

      {/* Save + Cancel buttons */}
      <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
        <button type="button" onClick={handleCancelEdit}
          style={{
            background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', color: '#475569',
            cursor: 'pointer', flex: 1, fontFamily: 'inherit', fontSize: '14px', fontWeight: 700,
            padding: '14px 0', textAlign: 'center',
          }}>
          {t('Cancel')}
        </button>
        <button type="button" disabled={submitting} onClick={handleSaveChanges}
          style={{
            background: '#111827', border: 0, borderRadius: '12px', color: '#fff',
            cursor: submitting ? 'default' : 'pointer', flex: 2,
            fontFamily: 'inherit', fontSize: '14px', fontWeight: 700,
            opacity: submitting ? 0.7 : 1,
            padding: '14px 0', textAlign: 'center',
          }}>
          {submitting ? t('Submitting...') : t('Save Changes')}
        </button>
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════
  //  RENDER
  // ═══════════════════════════════════════════════════════════════
  return (
    <div style={{
      background: 'radial-gradient(circle at top left, rgba(139, 92, 246, 0.08), transparent 28%), #f6f7fb',
      color: '#111827', fontFamily: 'Roboto, sans-serif', minHeight: '100vh',
    }}>
      <SiteHeader />

      <div className="page-shell" style={{ ...shell, paddingBottom: '60px', paddingTop: '28px' }}>
        {/* Breadcrumb + status */}
        <div className="breadcrumb" style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', marginBottom: '18px' }}>
          <div style={{ color: '#7c3aed', fontSize: '13px', fontWeight: 700 }}>
            <Link to="/" style={{ color: '#7c3aed', textDecoration: 'none' }}>{t('Listings')}</Link>
            {' / '}
            <Link to={`/listing/${id}`} style={{ color: '#7c3aed', textDecoration: 'none' }}>
              {listing ? listing.title : '...'}
            </Link>
            {' / '}
            <span style={{ color: '#111827' }}>{t('Negotiate')}</span>
          </div>
          <div style={{ alignItems: 'center', display: 'flex', gap: '10px' }}>
            {refNumber && (
              <span style={{
                background: '#f1f5f9', borderRadius: '999px', color: '#475569',
                fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, padding: '4px 12px',
              }}>
                {refNumber}
              </span>
            )}
            {statusBadge()}
          </div>
        </div>

        {listingLoading && (
          <div className="empty-card" style={{ ...card, color: '#94a3b8', padding: '40px', textAlign: 'center' }}>
            {t('Loading listings...')}
          </div>
        )}

        {listingError && (
          <div style={{
            background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '14px',
            color: '#b91c1c', fontSize: '14px', fontWeight: 600, marginBottom: '18px', padding: '16px 18px',
          }}>
            {listingError}
          </div>
        )}

        {!listingLoading && listing && (
          <div className="negotiate-layout" style={{ display: 'grid', gap: '20px', gridTemplateColumns: '2fr 3fr', alignItems: 'start' }}>

            {/* ═══ LEFT PANEL — Transaction Info ═══ */}
            <div className="negotiate-panel" style={{ ...card, overflow: 'hidden', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>

              {/* Section header with REF */}
              <div style={{ borderBottom: '1px solid #eef2f7', padding: '16px 20px' }}>
                <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
                  <div style={{ fontSize: '15px', fontWeight: 700 }}>
                    {t('Transaction Info (Latest)')}
                  </div>
                  {refNumber && (
                    <span style={{
                      background: '#f1f5f9', borderRadius: '6px', color: '#475569',
                      fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, padding: '3px 10px',
                    }}>
                      {refNumber}
                    </span>
                  )}
                </div>
              </div>

              {/* Item info (no location) */}
              <div style={{ borderBottom: '1px solid #eef2f7', padding: '16px 20px' }}>
                <div className="item-summary" style={{ display: 'flex', gap: '14px' }}>
                  {listing.images && listing.images[0] ? (
                    <img src={listing.images[0].image_url} alt=""
                      style={{ borderRadius: '12px', flexShrink: 0, height: '70px', objectFit: 'cover', width: '70px' }} />
                  ) : (
                    <div style={{ background: '#e2e8f0', borderRadius: '12px', flexShrink: 0, height: '70px', width: '70px' }} />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '4px' }}>{listing.title}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                      {[listing.brand, listing.gpu_model, listing.vram_gb ? `${listing.vram_gb}GB` : null,
                        listing.condition ? t(formatCondition(listing.condition)) : null,
                      ].filter(Boolean).map((tag) => (
                        <span key={tag} style={{
                          background: '#eef2f7', borderRadius: '999px', color: '#475569',
                          fontSize: '10px', fontWeight: 600, padding: '2px 7px',
                        }}>{tag}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Read-only or Edit form */}
              {editMode ? renderEditForm() : renderReadOnly()}
            </div>

            {/* ═══ RIGHT PANEL: Chat ═══ */}
            <div className="negotiate-panel negotiate-chat-panel" style={{ ...card, display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 120px)', overflow: 'hidden' }}>
              <div style={{ borderBottom: '1px solid #eef2f7', padding: '16px 20px' }}>
                <div style={{ alignItems: 'center', display: 'flex', gap: '8px' }}>
                  <div style={{ fontSize: '16px', fontWeight: 700 }}>{t('Shop Chat Room')}</div>
                  <span style={{
                    background: '#ede9fe', borderRadius: '999px', color: '#7c3aed',
                    fontSize: '11px', fontWeight: 700, padding: '3px 8px',
                  }}>{t('Support')}</span>
                  {refNumber && (
                    <span style={{
                      background: '#f1f5f9', borderRadius: '999px', color: '#475569',
                      fontFamily: 'monospace', fontSize: '11px', fontWeight: 700,
                      marginLeft: 'auto', padding: '3px 10px',
                    }}>
                      {refNumber}
                    </span>
                  )}
                </div>
              </div>

              {chatLoading && (
                <div className="empty-card" style={{ color: '#94a3b8', fontSize: '14px', padding: '40px', textAlign: 'center' }}>
                  {t('Loading messages...')}
                </div>
              )}

              {!chatLoading && conversation && (
                <MessageThread
                  messages={messages}
                  currentUserId={user.id}
                  onSend={handleSend}
                  height="calc(100vh - 290px)"
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default NegotiatePage;
