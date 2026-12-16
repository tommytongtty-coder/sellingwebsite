import React, { useState, useEffect } from 'react';

import { card } from '../styles/globals';
import {
  updateOrderDelivery,
  submitOrderPayment,
  completeOrder,
  adminConfirmOrderPayment,
  adminHandoverOrder,
  adminCompleteOrder,
} from '../services/api';

// Point 2 orders. Buyer and admin cards share labels/formatting; the buyer
// card only ever receives orders from /api/orders/mine (their own), the
// admin card only from /api/orders/admin/all.

export const ORDER_STATUS = {
  pending_payment: { label: '待付款', color: '#d97706', bg: '#fef3c7' },
  payment_submitted: { label: '已提交付款，等店舖確認', color: '#7c3aed', bg: '#ede9fe' },
  paid: { label: '已付款，等交收', color: '#0369a1', bg: '#e0f2fe' },
  handover: { label: '已交收，等確認完成', color: '#0f766e', bg: '#ccfbf1' },
  completed: { label: '已完成', color: '#059669', bg: '#d1fae5' },
  cancelled: { label: '已取消', color: '#dc2626', bg: '#fef2f2' },
};

export const deliveryLabel = (m) =>
  m === 'sf_express' ? '順豐速運' : m === 'meetup' ? '面交' : '未選擇';
export const paymentLabel = (m) =>
  m === 'fps' ? '轉數快 (FPS)' : m === 'bank_transfer' ? '銀行轉帳' : '未提交';

export function fmtMoney(n) {
  const v = Number(n);
  return 'HK$' + (isNaN(v) ? '0' : v.toLocaleString('en-HK', { maximumFractionDigits: 2 }));
}

// List endpoints may return a bare array or { orders: [...] }
export function normalizeOrders(rows) {
  if (Array.isArray(rows)) return rows;
  if (rows && Array.isArray(rows.orders)) return rows.orders;
  return [];
}

const inputStyle = {
  background: '#f8fafc',
  border: '1px solid #cbd5e1',
  borderRadius: '10px',
  boxSizing: 'border-box',
  color: '#111827',
  fontFamily: 'inherit',
  fontSize: '16px',
  minHeight: '44px',
  minWidth: 0,
  outline: 'none',
  padding: '10px 12px',
  width: '100%',
};
const labelStyle = { color: '#475569', display: 'grid', fontSize: '13px', fontWeight: 700, gap: '6px', minWidth: 0 };
const primaryBtn = (busy) => ({
  background: '#7c3aed', border: 0, borderRadius: '999px', color: '#fff',
  cursor: busy ? 'default' : 'pointer', fontFamily: 'inherit', fontSize: '14px',
  fontWeight: 700, minHeight: '44px', opacity: busy ? 0.6 : 1, padding: '10px 18px',
});
const radioRow = {
  alignItems: 'center', cursor: 'pointer', display: 'flex', fontSize: '14px',
  gap: '8px', minHeight: '44px', padding: '4px 0',
};
const radioInput = { accentColor: '#7c3aed', flexShrink: 0, height: '20px', width: '20px' };
const errorBox = {
  background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px',
  color: '#b91c1c', fontSize: '14px', fontWeight: 600, overflowWrap: 'anywhere', padding: '10px 12px',
};
const okBox = {
  background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px',
  color: '#065f46', fontSize: '14px', fontWeight: 600, overflowWrap: 'anywhere', padding: '10px 12px',
};
const sectionTitle = { fontSize: '14px', fontWeight: 700, marginBottom: '8px' };
const detailRow = {
  display: 'flex', flexWrap: 'wrap', fontSize: '14px', gap: '4px 12px',
  justifyContent: 'space-between', padding: '3px 0',
};

function StatusBadge({ status }) {
  const st = ORDER_STATUS[status] || { label: status || '—', color: '#475569', bg: '#f1f5f9' };
  return (
    <span style={{
      background: st.bg, borderRadius: '999px', color: st.color, flexShrink: 0,
      fontSize: '12px', fontWeight: 700, padding: '6px 12px', whiteSpace: 'nowrap',
    }}>
      {st.label}
    </span>
  );
}

function AmountBreakdown({ order }) {
  return (
    <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '12px 14px' }}>
      <div style={detailRow}><span style={{ color: '#64748b' }}>成交價</span><span>{fmtMoney(order.agreed_amount)}</span></div>
      <div style={detailRow}><span style={{ color: '#64748b' }}>平台費</span><span>{fmtMoney(order.platform_fee)}</span></div>
      <div style={detailRow}><span style={{ color: '#64748b' }}>安裝費</span><span>{fmtMoney(order.install_fee)}</span></div>
      <div style={{ ...detailRow, borderTop: '1px solid #e2e8f0', fontWeight: 700, marginTop: '6px', paddingTop: '8px' }}>
        <span>總額</span><span>{fmtMoney(order.total_amount)}</span>
      </div>
    </div>
  );
}

function OrderHead({ order, showBuyer }) {
  return (
    <div style={{ alignItems: 'flex-start', display: 'flex', flexWrap: 'wrap', gap: '8px 12px', justifyContent: 'space-between' }}>
      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
        <div style={{ fontSize: '15px', fontWeight: 700, overflowWrap: 'anywhere' }}>
          {order.listing_title || '商品'}
        </div>
        <div style={{ color: '#64748b', fontSize: '13px', lineHeight: 1.6, overflowWrap: 'anywhere' }}>
          訂單編號 {order.order_number || `#${order.id}`}
          {order.product_id ? ` · 商品編號 ${order.product_id}` : ''}
          {showBuyer && order.buyer_name ? ` · 買家 ${order.buyer_name}` : ''}
          {order.created_at ? ` · ${new Date(order.created_at).toLocaleDateString('zh-HK')}` : ''}
        </div>
      </div>
      <StatusBadge status={order.status} />
    </div>
  );
}

function DeliverySummary({ order }) {
  if (!order.delivery_method) {
    return <div style={{ color: '#94a3b8', fontSize: '14px' }}>交收方式：未選擇</div>;
  }
  return (
    <div style={{ color: '#334155', fontSize: '14px', lineHeight: 1.7, overflowWrap: 'anywhere' }}>
      <div>交收方式：{deliveryLabel(order.delivery_method)}</div>
      {(order.delivery_name || order.delivery_phone) && (
        <div>收件人：{order.delivery_name || '—'}{order.delivery_phone ? ` · ${order.delivery_phone}` : ''}</div>
      )}
      {order.delivery_method === 'sf_express' && order.delivery_address && (
        <div>送貨地址：{order.delivery_address}</div>
      )}
      {order.sf_tracking_number && <div>順豐單號：{order.sf_tracking_number}</div>}
    </div>
  );
}

function PaymentSummary({ order }) {
  if (!order.payment_method) {
    return <div style={{ color: '#94a3b8', fontSize: '14px' }}>付款：未提交</div>;
  }
  return (
    <div style={{ color: '#334155', fontSize: '14px', lineHeight: 1.7, overflowWrap: 'anywhere' }}>
      付款方式：{paymentLabel(order.payment_method)}
      {order.payment_reference ? ` · 參考編號 ${order.payment_reference}` : ''}
    </div>
  );
}

// ── Buyer card ────────────────────────────────────────────────
export function BuyerOrderCard({ order, onChanged }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [delivery, setDelivery] = useState({
    delivery_method: order.delivery_method || 'meetup',
    delivery_name: order.delivery_name || '',
    delivery_phone: order.delivery_phone || '',
    delivery_address: order.delivery_address || '',
  });
  const [payment, setPayment] = useState({
    payment_method: order.payment_method || 'fps',
    payment_reference: order.payment_reference || '',
  });

  // Re-sync when the server copy changes (e.g. after a refetch)
  useEffect(() => {
    setDelivery({
      delivery_method: order.delivery_method || 'meetup',
      delivery_name: order.delivery_name || '',
      delivery_phone: order.delivery_phone || '',
      delivery_address: order.delivery_address || '',
    });
  }, [order.delivery_method, order.delivery_name, order.delivery_phone, order.delivery_address]);
  useEffect(() => {
    setPayment({
      payment_method: order.payment_method || 'fps',
      payment_reference: order.payment_reference || '',
    });
  }, [order.payment_method, order.payment_reference]);

  const run = (key, fn, okText) => {
    if (busy) return;
    setBusy(key); setError(''); setNotice('');
    fn()
      .then(() => { setNotice(okText); return onChanged && onChanged(); })
      .catch((err) => setError(err.message || '操作失敗，請再試一次'))
      .finally(() => setBusy(''));
  };

  const saveDelivery = () => {
    const name = delivery.delivery_name.trim();
    const phone = delivery.delivery_phone.trim();
    const address = delivery.delivery_address.trim();
    if (!name) { setError('請填寫收件人姓名'); return; }
    if (!/^[+\d][\d\s-]{7,}$/.test(phone)) { setError('請填寫有效聯絡電話'); return; }
    if (delivery.delivery_method === 'sf_express' && !address) { setError('順豐送貨請填寫送貨地址'); return; }
    run('delivery', () => updateOrderDelivery(order.id, {
      delivery_method: delivery.delivery_method,
      delivery_name: name,
      delivery_phone: phone,
      delivery_address: delivery.delivery_method === 'sf_express' ? address : (address || null),
    }), '交收資料已儲存');
  };

  const submitPayment = () => {
    const ref = payment.payment_reference.trim();
    if (!ref) { setError('請填寫付款參考編號'); return; }
    if (!order.delivery_method) { setError('請先選擇並儲存交收方式，再提交付款'); return; }
    run('payment', () => submitOrderPayment(order.id, {
      payment_method: payment.payment_method,
      payment_reference: ref,
    }), '付款資料已提交，等店舖確認收款');
  };

  const confirmComplete = () => {
    if (!window.confirm('確認已收到貨品並完成訂單？')) return;
    run('complete', () => completeOrder(order.id), '訂單已完成，多謝惠顧');
  };

  const canEditDelivery = order.status === 'pending_payment';
  const canPay = order.status === 'pending_payment';

  return (
    <div className="order-card" style={{ ...card, display: 'grid', gap: '14px', minWidth: 0, padding: '20px' }}>
      <OrderHead order={order} />
      <AmountBreakdown order={order} />
      {error && <div role="alert" style={errorBox}>{error}</div>}
      {notice && <div role="status" style={okBox}>{notice}</div>}

      {canEditDelivery ? (
        <div>
          <div style={sectionTitle}>交收方式</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 20px' }}>
            <label style={radioRow}>
              <input type="radio" name={`delivery-${order.id}`} style={radioInput}
                checked={delivery.delivery_method === 'meetup'}
                onChange={() => setDelivery((d) => ({ ...d, delivery_method: 'meetup' }))} />
              面交
            </label>
            <label style={radioRow}>
              <input type="radio" name={`delivery-${order.id}`} style={radioInput}
                checked={delivery.delivery_method === 'sf_express'}
                onChange={() => setDelivery((d) => ({ ...d, delivery_method: 'sf_express' }))} />
              順豐速運
            </label>
          </div>
          <div style={{ display: 'grid', gap: '10px', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))' }}>
            <label style={labelStyle}>
              收件人姓名
              <input style={inputStyle} value={delivery.delivery_name} autoComplete="name"
                onChange={(e) => { const v = e.target.value; setDelivery((d) => ({ ...d, delivery_name: v })); }} />
            </label>
            <label style={labelStyle}>
              聯絡電話
              <input style={inputStyle} type="tel" inputMode="tel" autoComplete="tel" value={delivery.delivery_phone}
                onChange={(e) => { const v = e.target.value; setDelivery((d) => ({ ...d, delivery_phone: v })); }} />
            </label>
            {delivery.delivery_method === 'sf_express' && (
              <label style={{ ...labelStyle, gridColumn: '1 / -1' }}>
                送貨地址
                <input style={inputStyle} value={delivery.delivery_address} autoComplete="street-address"
                  placeholder="順豐站 / 智能櫃 / 送貨地址"
                  onChange={(e) => { const v = e.target.value; setDelivery((d) => ({ ...d, delivery_address: v })); }} />
              </label>
            )}
          </div>
          <button type="button" disabled={!!busy} onClick={saveDelivery}
            style={{ ...primaryBtn(!!busy), marginTop: '12px' }}>
            {busy === 'delivery' ? '儲存中…' : '儲存交收資料'}
          </button>
        </div>
      ) : (
        <DeliverySummary order={order} />
      )}

      {canPay ? (
        <div>
          <div style={sectionTitle}>付款（總額 {fmtMoney(order.total_amount)}）</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 20px' }}>
            <label style={radioRow}>
              <input type="radio" name={`payment-${order.id}`} style={radioInput}
                checked={payment.payment_method === 'fps'}
                onChange={() => setPayment((p) => ({ ...p, payment_method: 'fps' }))} />
              轉數快 (FPS)
            </label>
            <label style={radioRow}>
              <input type="radio" name={`payment-${order.id}`} style={radioInput}
                checked={payment.payment_method === 'bank_transfer'}
                onChange={() => setPayment((p) => ({ ...p, payment_method: 'bank_transfer' }))} />
              銀行轉帳
            </label>
          </div>
          <label style={labelStyle}>
            付款參考編號
            <input style={inputStyle} value={payment.payment_reference}
              placeholder="轉帳後填寫參考編號，方便店舖核對"
              onChange={(e) => { const v = e.target.value; setPayment((p) => ({ ...p, payment_reference: v })); }} />
          </label>
          <button type="button" disabled={!!busy} onClick={submitPayment}
            style={{ ...primaryBtn(!!busy), marginTop: '12px' }}>
            {busy === 'payment' ? '提交中…' : '提交付款資料'}
          </button>
        </div>
      ) : (
        <PaymentSummary order={order} />
      )}

      {order.status === 'handover' && (
        <div>
          <div style={{ color: '#334155', fontSize: '14px', marginBottom: '10px' }}>
            {order.sf_tracking_number
              ? `貨品已交順豐（單號 ${order.sf_tracking_number}），收到後請確認完成。`
              : '店舖已交收，收到貨品後請確認完成。'}
          </div>
          <button type="button" disabled={!!busy} onClick={confirmComplete} style={primaryBtn(!!busy)}>
            {busy === 'complete' ? '處理中…' : '確認收到貨品，完成訂單'}
          </button>
        </div>
      )}
      {order.status === 'completed' && (
        <div style={{ color: '#059669', fontSize: '14px', fontWeight: 700 }}>訂單已完成，多謝惠顧。</div>
      )}
      {order.status === 'cancelled' && (
        <div style={{ color: '#dc2626', fontSize: '14px', fontWeight: 700 }}>此訂單已取消。</div>
      )}
    </div>
  );
}

// ── Admin card ────────────────────────────────────────────────
export function AdminOrderCard({ order, onChanged }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tracking, setTracking] = useState(order.sf_tracking_number || '');

  useEffect(() => { setTracking(order.sf_tracking_number || ''); }, [order.sf_tracking_number]);

  const run = (key, fn, okText) => {
    if (busy) return;
    setBusy(key); setError(''); setNotice('');
    fn()
      .then(() => { setNotice(okText); return onChanged && onChanged(); })
      .catch((err) => setError(err.message || '操作失敗，請再試一次'))
      .finally(() => setBusy(''));
  };

  const isSf = order.delivery_method === 'sf_express';

  return (
    <div className="order-card" style={{ ...card, display: 'grid', gap: '12px', minWidth: 0, padding: '20px' }}>
      <OrderHead order={order} showBuyer />
      <AmountBreakdown order={order} />
      <DeliverySummary order={order} />
      <PaymentSummary order={order} />
      {error && <div role="alert" style={errorBox}>{error}</div>}
      {notice && <div role="status" style={okBox}>{notice}</div>}

      {order.status === 'pending_payment' && (
        <div style={{ color: '#94a3b8', fontSize: '14px' }}>等買家選擇交收方式並提交付款。</div>
      )}

      {order.status === 'payment_submitted' && (
        <div>
          <button type="button" disabled={!!busy} style={primaryBtn(!!busy)}
            onClick={() => {
              if (!window.confirm(`確認已收到買家付款 ${fmtMoney(order.total_amount)}？`)) return;
              run('confirm', () => adminConfirmOrderPayment(order.id), '已確認收款');
            }}>
            {busy === 'confirm' ? '處理中…' : '確認收款'}
          </button>
        </div>
      )}

      {order.status === 'paid' && (
        <div style={{ display: 'grid', gap: '10px' }}>
          {isSf && (
            <label style={labelStyle}>
              順豐單號
              <input style={inputStyle} value={tracking} placeholder="寄出後填寫順豐單號"
                onChange={(e) => setTracking(e.target.value)} />
            </label>
          )}
          <div>
            <button type="button" disabled={!!busy} style={primaryBtn(!!busy)}
              onClick={() => {
                if (isSf && !tracking.trim()) { setError('順豐交收請填寫單號'); return; }
                if (!window.confirm(isSf ? '確認已寄出順豐？' : '確認已與買家面交？')) return;
                run('handover', () => adminHandoverOrder(order.id, isSf ? tracking.trim() : null), '已記錄交收');
              }}>
              {busy === 'handover' ? '處理中…' : isSf ? '已寄出順豐，記錄交收' : '確認面交交收'}
            </button>
          </div>
        </div>
      )}

      {order.status === 'handover' && (
        <div>
          <button type="button" disabled={!!busy} style={primaryBtn(!!busy)}
            onClick={() => {
              if (!window.confirm('確認完成此訂單？')) return;
              run('complete', () => adminCompleteOrder(order.id), '訂單已完成');
            }}>
            {busy === 'complete' ? '處理中…' : '完成訂單'}
          </button>
        </div>
      )}
    </div>
  );
}
