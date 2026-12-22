import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useHistory, Redirect, Link } from 'react-router-dom';

import { shell, card } from '../styles/globals';
import SiteHeader from '../components/SiteHeader';
import UserChatRoom from '../components/UserChatRoom';
import { useAuth } from '../auth';
import { getConversations, getConversation, getMessages, sendMessage, markAsRead } from '../services/api';
import { useLanguage } from '../i18n';

const ChatPage = () => {
  const { id } = useParams();
  const history = useHistory();
  const { t } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [mobileView, setMobileView] = useState(id ? 'chat' : 'list');
  const markedRef = useRef(null);

  const loadMessages = useCallback(() => (
    id ? getMessages(id).then((rows) => setMessages(rows)) : Promise.resolve()
  ), [id]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    let loadError = '';
    Promise.all([
      getConversations().catch(() => []),
      // A bad/stale conversation id must not lose the whole list:
      // keep the error, fall back to the first conversation.
      id ? getConversation(id).catch((err) => { loadError = err.message || 'Failed to load conversation'; return null; }) : Promise.resolve(null),
      loadMessages().catch(() => {}),
    ])
      .then(([list, conv]) => {
        const rows = Array.isArray(list) ? list : [];
        setConversations(rows);
        setConversation(conv || rows[0] || null);
        if (!conv && rows[0]) {
          getConversation(rows[0].id).then(setConversation).catch(() => {});
          getMessages(rows[0].id).then(setMessages).catch(() => {});
        }
        setError(loadError);
      })
      .catch((err) => setError(err.message || 'Failed to load conversation'))
      .finally(() => setLoading(false));
  }, [id, user, loadMessages]);

  useEffect(() => {
    if (!conversation || markedRef.current === conversation.id) return;
    markedRef.current = conversation.id;
    markAsRead(conversation.id)
      .then(() => setConversations((list) => list.map((c) => (
        String(c.id) === String(conversation.id) ? { ...c, unread_count: 0 } : c
      ))))
      .catch(() => {});
  }, [conversation, id]);

  const handleSend = (body) => {
    if (!conversation) return Promise.reject(new Error('No conversation selected'));
    // Reload by the selected conversation, not the route id: on /chat the
    // first conversation is auto-selected without an id in the URL.
    return sendMessage(conversation.id, body).then(() => Promise.all([
    getMessages(conversation.id).then((rows) => setMessages(rows)),
    getConversations().then((list) => setConversations(Array.isArray(list) ? list : [])).catch(() => {}),
  ]));
  };

  const handleSelect = (conv) => {
    if (String(conv.id) !== String(id)) history.push(`/chat/${conv.id}`);
  };

  // Mobile full-screen thread: back returns to the Selling/Buying list
  // the conversation belongs to (site header comes back with that page).
  const handleMobileViewChange = (view) => {
    if (view === 'list' && id) {
      const tab = conversation && user && String(conversation.seller_id) === String(user.id)
        ? 'Selling' : 'Buying';
      history.push(`/user?tab=${tab}`);
      return;
    }
    setMobileView(view);
  };

  if (!authLoading && !user) return <Redirect to="/login" />;

  return (
    <div className="chat-page" data-mobile-view={mobileView} style={{
      background: 'radial-gradient(circle at top left, rgba(139, 92, 246, 0.08), transparent 28%), #f6f7fb',
      color: '#111827', fontFamily: 'Roboto, sans-serif', minHeight: '100vh',
    }}>
      <SiteHeader />
      <div className="page-shell" style={{ ...shell, maxWidth: '1280px', paddingBottom: '40px', paddingTop: '24px' }}>
        <div className="breadcrumb" style={{ color: '#7c3aed', fontSize: '13px', fontWeight: 700, marginBottom: '16px' }}>
          <Link to="/user" style={{ color: '#7c3aed', textDecoration: 'none' }}>{t('My listings')}</Link>
          {' / '}
          <span style={{ color: '#111827' }}>{t('Chat')}</span>
        </div>

        {error && (
          <div role="alert" style={{
            background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '14px',
            color: '#b91c1c', fontSize: '14px', fontWeight: 600, marginBottom: '18px', padding: '16px 18px',
          }}>{error}</div>
        )}

        {loading && !conversation ? (
          <div className="empty-card" style={{ ...card, color: '#94a3b8', padding: '40px', textAlign: 'center' }}>
            {t('Loading messages...')}
          </div>
        ) : (
          <section className="chat-page-card" style={{ ...card, overflow: 'hidden', padding: 0 }}>
            <UserChatRoom
              conversations={conversations.length ? conversations : (conversation ? [conversation] : [])}
              selected={conversation}
              messages={messages}
              currentUserId={user ? user.id : null}
              onSelect={handleSelect}
              onSend={handleSend}
              mobileView={mobileView}
              onMobileViewChange={handleMobileViewChange}
            />
          </section>
        )}
      </div>
    </div>
  );
};

export default ChatPage;
