import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useHistory } from 'react-router-dom';
import {
  getNotifications, markNotificationRead, markAllNotificationsRead,
  adminGetNotifications, adminMarkNotificationRead, adminMarkAllNotificationsRead,
} from '../services/api';

// Point 4: bell + unread count + dropdown list. `admin` switches
// to the admin session token. Polls every 30s and on open.
const NotificationBell = ({ admin = false }) => {
  const history = useHistory();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const load = useCallback(() => {
    const fn = admin ? adminGetNotifications : getNotifications;
    fn().then((r) => { setItems(r.items || []); setUnread(r.unread || 0); })
      .catch(() => {});
  }, [admin]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.is_read) {
      try {
        await (admin ? adminMarkNotificationRead : markNotificationRead)(n.id);
      } catch (e) { /* ignore */ }
      load();
    }
    if (n.link) history.push(n.link);
  };

  const readAll = async () => {
    try {
      await (admin ? adminMarkAllNotificationsRead : markAllNotificationsRead)();
    } catch (e) { /* ignore */ }
    load();
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        aria-label={unread ? `通知，${unread} 個未讀` : '通知'}
        onClick={() => { setOpen(!open); if (!open) load(); }}
        style={{
          alignItems: 'center', background: 'rgba(255,255,255,0.06)',
          border: '1px solid rgba(255,255,255,0.12)', borderRadius: '999px',
          color: '#fff', cursor: 'pointer', display: 'flex', height: '44px',
          justifyContent: 'center', position: 'relative', width: '44px',
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span style={{
            alignItems: 'center', background: '#e11d48', borderRadius: '999px',
            color: '#fff', display: 'flex', fontSize: '11px', fontWeight: 700,
            height: '18px', justifyContent: 'center', minWidth: '18px',
            padding: '0 5px', position: 'absolute', right: '-4px', top: '-4px',
          }}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          className="notification-dropdown"
          style={{
            background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px',
            boxShadow: '0 18px 44px rgba(15,23,42,0.22)', color: '#0f172a',
            maxHeight: '70vh', overflowY: 'auto', position: 'absolute',
            right: 0, top: '52px', width: 'min(340px, 86vw)', zIndex: 60,
          }}
        >
          <div style={{
            alignItems: 'center', borderBottom: '1px solid #f1f5f9',
            display: 'flex', justifyContent: 'space-between', padding: '12px 14px',
          }}>
            <strong style={{ fontSize: '15px' }}>通知</strong>
            {unread > 0 && (
              <button type="button" onClick={readAll} style={{
                background: 'none', border: 0, color: '#7c3aed', cursor: 'pointer',
                fontFamily: 'inherit', fontSize: '13px', fontWeight: 700, minHeight: '32px',
              }}>
                全部已讀
              </button>
            )}
          </div>
          {items.length === 0 && (
            <div style={{ color: '#64748b', fontSize: '14px', padding: '18px 14px' }}>
              暫時冇通知
            </div>
          )}
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => openItem(n)}
              style={{
                background: n.is_read ? '#fff' : '#f5f3ff', border: 0,
                borderBottom: '1px solid #f8fafc', cursor: 'pointer', display: 'block',
                fontFamily: 'inherit', padding: '12px 14px', textAlign: 'left', width: '100%',
              }}
            >
              <div style={{ alignItems: 'center', display: 'flex', gap: '8px' }}>
                {!n.is_read && (
                  <span style={{ background: '#e11d48', borderRadius: '50%', flexShrink: 0, height: '8px', width: '8px' }} />
                )}
                <strong style={{ fontSize: '14px' }}>{n.title}</strong>
              </div>
              {n.body && (
                <div style={{ color: '#475569', fontSize: '13px', marginTop: '3px', overflowWrap: 'anywhere' }}>
                  {n.body}
                </div>
              )}
              <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '3px' }}>
                {new Date(n.created_at).toLocaleString()}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
