import React, { useState } from 'react';
import { Link, useHistory } from 'react-router-dom';
import { shell } from '../styles/globals';
import { useLanguage } from '../i18n';
import { useAuth } from '../auth';
import { LanguageMenu, AccountMenu } from './headerMenus';
import NotificationBell from './NotificationBell';

const SiteHeader = ({ compact = false, searchValue, onSearchChange }) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const history = useHistory();
  const [localSearch, setLocalSearch] = useState('');
  const query = onSearchChange ? (searchValue || '') : localSearch;
  const submitSearch = (event) => {
    event.preventDefault();
    if (onSearchChange) {
      const results = document.getElementById('shop-stock');
      if (results) results.scrollIntoView({ block: 'start' });
    } else {
      history.push('/?q=' + encodeURIComponent(query.trim()));
    }
  };

  return (
    <header
      style={{
        background: '#0f172a',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        color: '#fff',
      }}
    >
      <div
        className="top-nav"
        style={{
          ...shell,
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: compact ? '8px 14px' : '14px 18px',
          minHeight: compact ? '56px' : '76px',
          paddingBottom: compact ? '8px' : '16px',
          paddingTop: compact ? '8px' : '16px',
        }}
      >
        <Link
          to="/"
          className="top-nav-brand"
          style={{
            alignItems: 'center',
            color: '#fff',
            display: 'flex',
            flexShrink: 0,
            gap: '10px',
            textDecoration: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <div
            className="top-nav-logo"
            style={{
              alignItems: 'center',
              background: '#7c3aed',
              borderRadius: compact ? '10px' : '14px',
              display: 'flex',
              flexShrink: 0,
              fontSize: compact ? '15px' : '18px',
              fontWeight: 700,
              height: compact ? '34px' : '42px',
              justifyContent: 'center',
              width: compact ? '34px' : '42px',
            }}
          >
            M
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="top-nav-title" style={{ fontSize: compact ? '19px' : '22px', fontWeight: 700, lineHeight: 1, whiteSpace: 'nowrap' }}>
              {t('Market')}
            </div>
            {!compact && (<div className="top-nav-tagline" style={{ color: '#94a3b8', fontSize: '11px', marginTop: '4px', whiteSpace: 'nowrap' }}>
              {t('buy. sell. upgrade.')}
            </div>)}
          </div>
        </Link>

        <form onSubmit={submitSearch}
          className="top-nav-search"
          style={{
            alignItems: 'center',
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '999px',
            display: 'flex',
            flex: '1 1 260px',
            minWidth: '220px',
            overflow: 'hidden',
          }}
        >
          <input
            value={query}
            onChange={(e) => (onSearchChange || setLocalSearch)(e.target.value)}
            aria-label={t('Search GPUs or parts')}
            placeholder={t('Search GPUs or parts')}
            style={{
              background: 'transparent',
              border: 0,
              color: '#fff',
              flex: 1,
              fontSize: '15px',
              minWidth: 0,
              outline: 'none',
              padding: compact ? '9px 16px' : '14px 18px',
            }}
          />
          <button
            type="submit"
            style={{
              background: '#7c3aed',
              border: 0,
              borderRadius: '999px',
              color: '#fff',
              cursor: 'pointer',
              flexShrink: 0,
              fontSize: '14px',
              fontWeight: 700,
              margin: '6px',
              padding: compact ? '7px 18px' : '10px 22px',
              whiteSpace: 'nowrap',
            }}
          >
            {t('Search')}
          </button>
        </form>

        <div
          className="nav-actions"
          style={{
            alignItems: 'center',
            display: 'flex',
            flexShrink: 0,
            gap: '12px',
            marginLeft: 'auto',
            whiteSpace: 'nowrap',
          }}
        >
          <LanguageMenu />
          {user && <NotificationBell />}
          {user ? (
            <AccountMenu items={[{ key: 'listings', label: t('Transaction management center'), to: '/user' }]} />
          ) : (
            <>
              <Link
                to="/login"
                style={{
                  color: '#cbd5e1',
                  flexShrink: 0,
                  fontSize: '14px',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                {t('Log in')}
              </Link>
              <Link
                to="/register"
                style={{
                  background: '#ffffff',
                  borderRadius: '999px',
                  color: '#111827',
                  flexShrink: 0,
                  fontSize: '14px',
                  fontWeight: 700,
                  padding: '10px 16px',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                {t('Sign up')}
              </Link>
            </>
          )}
          <Link
            to="/sell"
            style={{
              background: '#f5f3ff',
              borderRadius: '8px',
              color: '#5b21b6',
              flexShrink: 0,
              fontSize: '16px',
              fontWeight: 700,
              padding: '10px 20px',
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {t('Sell a GPU')}
          </Link>
        </div>
      </div>
    </header>
  );
};

export default SiteHeader;
