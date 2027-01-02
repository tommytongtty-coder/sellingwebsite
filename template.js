export default ({markup, css}) => {
    return `<!doctype html>
      <html lang="zh-HK">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
          <title>Market | GPU Buyback &amp; Resale</title>
          <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Roboto:100,300,400">
          <link rel="stylesheet" href="https://fonts.googleapis.com/icon?family=Material+Icons">
          <style>
              html{ -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
              a{ text-decoration: none; }
              body{ background:#f6f7fb; overflow-x: clip; }
              img, svg, video{ max-width: 100%; }
              input, button, select, textarea{ font: inherit; }
              button, a{ -webkit-tap-highlight-color: transparent; }
              :focus-visible{ outline: 3px solid #7c3aed; outline-offset: 2px; }
              input:focus-visible, select:focus-visible, textarea:focus-visible{ outline: 3px solid #7c3aed !important; outline-offset: 1px; }
              @media (prefers-reduced-motion: reduce){
                *, *::before, *::after{ animation-duration: 0.01ms !important; scroll-behavior: auto !important; transition-duration: 0.01ms !important; }
              }


              /* Shop-first retail / buyback presentation */
              .market-hero{ display:grid;grid-template-columns:minmax(0,1fr) minmax(320px,.83fr);align-items:center;gap:28px;padding:28px 30px;background:linear-gradient(118deg,#111827 0%,#1b2540 72%,#302444 100%);border:1px solid #253047;border-radius:18px;color:#fff;margin-bottom:12px; }
              .market-hero h1{font-size:clamp(25px,3vw,36px);line-height:1.22;margin:0 0 10px;font-weight:800;letter-spacing:-.025em;}
              .market-hero p{font-size:14px;color:#d3dae8;line-height:1.6;margin:0;max-width:560px;}
              .market-hero-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}
              .market-action{display:flex;align-items:center;gap:9px;min-height:82px;box-sizing:border-box;padding:13px 12px;border:1px solid transparent;text-align:left;border-radius:12px;font:inherit;color:#fff;cursor:pointer;text-decoration:none;transition:background .15s,border-color .15s;}
              .market-action-buy{background:#7c3aed;border-color:#8b5cf6;}.market-action-buy:hover{background:#6d28d9;}
              .market-action-sell{background:#334155;border-color:#526078;}.market-action-sell:hover{background:#41516c;}
              .market-action-icon{display:flex;align-items:center;justify-content:center;width:34px;height:34px;background:#ffffff18;border-radius:9px;flex-shrink:0;}
              .market-action strong,.market-action small{display:block;}.market-action strong{font-size:15px;line-height:1.35;}.market-action small{font-size:11px;line-height:1.35;color:#e2e8f0;margin-top:4px;}.market-action>span:last-child{font-size:24px;margin-left:auto;}
              .stock-heading{scroll-margin-top:16px;display:flex;align-items:center;justify-content:space-between;margin:22px 0 12px;gap:12px;}.stock-heading h2{font-size:25px;line-height:1.3;margin:0 0 4px;color:#111827;}.stock-heading p{font-size:13px;color:#64748b;margin:0;}.stock-count{white-space:nowrap;color:#475569;font-size:13px;font-weight:700;}
              .stock-sort{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;color:#475569;font-size:13px;padding:5px 10px;}.stock-sort select{color:#111827;font-size:13px;font-weight:700;border:none;background:transparent;font-family:inherit;min-height:30px;cursor:pointer;}
              .listing-spec{font-size:12px;font-weight:600;color:#475569;background:#f1f5f9;border-radius:5px;padding:3px 6px;}.listing-card{transition:border-color .15s,box-shadow .15s;}.listing-card:hover{border-color:#c4b5fd!important;box-shadow:0 4px 18px #0f172a12!important;}
              .buyback-intro{margin-bottom:20px;}.buyback-intro .sell-title{font-size:32px;margin:0 0 8px;}.buyback-intro p{font-size:15px;line-height:1.5;color:#64748b;margin:0 0 20px;}
              .buyback-steps{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:12px;margin:0;background:#fff;border:1px solid #e2e8f0;border-radius:14px;}.buyback-steps li{display:flex;align-items:center;gap:10px;padding:10px;}.buyback-step-number{background:#ede9fe;color:#6d28d9;border-radius:50%;width:32px;height:32px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-weight:700;}.buyback-steps strong,.buyback-steps small{display:block;}.buyback-steps small{font-size:12px;line-height:1.35;margin-top:4px;color:#64748b;}
              .buyback-price-note{background:#f5f3ff;color:#5b21b6;padding:12px 14px;border-radius:9px;font-size:13px;line-height:1.5;margin:0 0 18px;}.account-browse-link{display:inline-block;padding:10px 16px;margin-top:12px;color:#fff;background:#7c3aed;border-radius:9px;font-size:14px;font-weight:700;}
              @media(max-width:900px){.market-hero{grid-template-columns:1fr;gap:16px;padding:22px;}.buyback-steps li{padding:6px;}.market-action{min-height:68px;}}
              @media(max-width:640px){.market-hero{padding:16px;gap:12px;border-radius:14px;}.market-hero h1{font-size:23px;margin-bottom:7px;}.market-hero p{font-size:12px;line-height:1.5;}.market-hero-actions{gap:8px;}.market-action{min-height:58px;padding:9px 8px;gap:7px;}.market-action strong{font-size:13px;}.market-action small{font-size:10px;}.market-action-icon{width:27px;height:27px;}.market-action-icon svg{width:17px;height:17px;}.market-action>span:last-child{display:none;}.stock-heading{margin:14px 0 10px;}.stock-heading h2{font-size:22px;}.stock-heading p{font-size:12px;}.stock-sort{gap:4px;}.stock-sort select{font-size:13px!important;max-width:135px;}.buyback-intro .sell-title{margin-bottom:6px!important;}.buyback-steps{gap:3px;padding:6px;}.buyback-steps li{padding:5px 3px;align-items:flex-start;flex-direction:column;gap:5px;}.buyback-steps strong{font-size:12px;}.buyback-steps small{font-size:11px;}.buyback-step-number{width:25px;height:25px;font-size:12px;}.listing-spec{font-size:11px;padding:2px 3px;}.listing-seller{line-height:1.4;}}

              /* Selling/Buying conversation rows (Carousell-style) */
              .conv-list{ display: grid; gap: 0; grid-template-columns: minmax(0, 1fr); min-width: 0; }
              .conv-row{
                align-items: flex-start; background: #fff; border-bottom: 1px solid #e8edf3;
                cursor: pointer; display: flex; gap: 14px; min-width: 0; padding: 18px 16px;
              }
              .conv-row:first-of-type{ border-radius: 16px 16px 0 0; }
              .conv-row:last-of-type{ border-bottom: 0; border-radius: 0 0 16px 16px; }
              .conv-row:hover{ background: #fafaff; }
              .conv-row-ava{
                align-items: center; background: linear-gradient(135deg,#8b5cf6,#ec4899);
                border-radius: 50%; color: #fff; display: flex; flex-shrink: 0;
                font-size: 20px; font-weight: 800; height: 52px; justify-content: center; width: 52px;
              }
              .conv-row-main{ flex: 1; min-width: 0; }
              .conv-row-top{ align-items: baseline; display: flex; gap: 10px; justify-content: space-between; }
              .conv-row-admin{ color: #475569; font-size: 14px; }
              .conv-row-dot{ background: #e53935; border-radius: 50%; display: inline-block; height: 9px; margin-left: 6px; width: 9px; }
              .conv-row-date{ color: #64748b; flex-shrink: 0; font-size: 13px; }
              .conv-row-title{ color: #111827; font-size: 16px; font-weight: 800; margin: 2px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              .conv-row-msg{ color: #475569; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              .conv-row-status{ color: #334155; font-size: 13px; margin-top: 12px; }
              .conv-row-status-label{ color: #0d9488; font-weight: 700; letter-spacing: .02em; }
              .conv-row-thumb{ border-radius: 8px; flex-shrink: 0; height: 58px; overflow: hidden; position: relative; width: 58px; }
              .conv-row-thumb img{ display: block; height: 100%; object-fit: cover; width: 100%; }
              .conv-row-thumb-empty{ background: linear-gradient(135deg,#8b5cf633,#8b5cf611); display: block; height: 100%; width: 100%; }
              .conv-row-sold{
                background: #14532d; bottom: 0; color: #fff; font-size: 11px; font-weight: 700;
                left: 0; letter-spacing: .06em; padding: 2px 0; position: absolute; right: 0; text-align: center;
              }
              .conv-row-negotiate{
                background: #fff; border: 1px solid #8b5cf6; border-radius: 999px; color: #7c3aed;
                cursor: pointer; font-weight: 700; margin-top: 10px; min-height: 44px; padding: 8px 16px;
              }
              .chat-status-line{ color: #64748b; font-size: 13px; font-weight: 700; padding: 10px 16px 0; }

              /* Admin chat room (Taobao-style three columns) */
              .admin-chat-shell{
                display: grid; grid-template-columns: 290px minmax(0, 1fr) 270px;
                height: min(760px, calc(100dvh - 250px)); min-height: 560px;
              }
              .admin-chat-list{ border-right: 1px solid #eef2f7; display: flex; flex-direction: column; min-height: 0; min-width: 0; }
              .admin-chat-list-head{ border-bottom: 1px solid #eef2f7; padding: 16px; }
              .admin-chat-list-title{ align-items: center; display: flex; font-size: 16px; font-weight: 700; gap: 8px; margin-bottom: 12px; }
              .admin-chat-list-count{ background: #f5f3ff; border-radius: 999px; color: #7c3aed; font-size: 12px; padding: 2px 9px; }
              .admin-chat-search{
                align-items: center; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 999px;
                color: #94a3b8; display: flex; gap: 6px; padding: 0 14px;
              }
              .admin-chat-search input{
                background: transparent; border: 0; color: #111827; flex: 1; font-size: 14px;
                min-height: 40px; min-width: 0; outline: none;
              }
              .admin-chat-list-scroll{ flex: 1; min-height: 0; overflow-y: auto; }
              .admin-chat-item{
                align-items: center; background: none; border: 0; border-bottom: 1px solid #f1f5f9;
                cursor: pointer; display: flex; font-family: inherit; gap: 12px; min-height: 72px;
                padding: 12px 16px; position: relative; text-align: left; width: 100%;
              }
              .admin-chat-item:hover{ background: #f8fafc; }
              .admin-chat-item.is-active{ background: #f5f3ff; }
              .admin-chat-item-main{ display: grid; flex: 1; gap: 2px; min-width: 0; }
              .admin-chat-item-top{ align-items: baseline; display: flex; gap: 8px; justify-content: space-between; }
              .admin-chat-item-name{ color: #111827; font-size: 15px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              .admin-chat-item-time{ color: #94a3b8; flex-shrink: 0; font-size: 11px; }
              .admin-chat-item-listing, .admin-chat-item-preview{
                color: #64748b; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
              }
              .admin-chat-item-preview{ color: #94a3b8; }
              .admin-chat-unread{
                background: #ec4899; border-radius: 999px; color: #fff; flex-shrink: 0;
                font-size: 11px; font-weight: 700; min-width: 20px; padding: 2px 6px; text-align: center;
              }
              .admin-chat-main{ display: flex; flex-direction: column; min-height: 0; min-width: 0; }
              .admin-chat-main .message-scroll{ flex: 1; height: auto !important; max-height: none !important; min-height: 0; }
              .admin-chat-head{
                align-items: center; border-bottom: 1px solid #eef2f7; display: flex; gap: 12px; padding: 12px 18px;
              }
              .admin-chat-back{
                align-items: center; background: #f1f5f9; border: 0; border-radius: 50%; color: #334155;
                cursor: pointer; display: none; flex-shrink: 0; font-size: 24px; height: 44px; justify-content: center; width: 44px;
              }
              .admin-chat-head-main{ flex: 1; min-width: 0; }
              .admin-chat-head-name{ align-items: center; display: flex; font-size: 16px; font-weight: 700; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              .admin-chat-head-name-text{ min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              .admin-chat-support{ background: #ede9fe; border-radius: 999px; color: #7c3aed; flex-shrink: 0; font-size: 11px; font-weight: 700; padding: 2px 8px; }
              .admin-chat-head-sub{ color: #94a3b8; font-size: 12px; margin-top: 2px; }
              .admin-chat-info-btn{
                background: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 999px; color: #7c3aed;
                cursor: pointer; display: none; font-family: inherit; font-size: 13px; font-weight: 700;
                min-height: 44px; padding: 8px 14px;
              }
              .admin-chat-product{
                align-items: center; background: #fff; border: 1px solid #eef2f7; border-radius: 14px;
                color: inherit; display: flex; gap: 12px; margin: 14px 18px 0; padding: 10px 12px;
              }
              .admin-chat-product img, .admin-chat-product-thumb{
                background: #e2e8f0; border-radius: 10px; flex-shrink: 0; height: 56px; object-fit: cover; width: 72px;
              }
              .admin-chat-product-main{ display: grid; flex: 1; gap: 3px; min-width: 0; }
              .admin-chat-product-title{ font-size: 14px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              .admin-chat-product-price{ color: #7c3aed; font-size: 16px; font-weight: 700; }
              .admin-chat-info{
                background: #fbfcfe; border-left: 1px solid #eef2f7; display: grid; gap: 14px;
                align-content: start; min-height: 0; overflow-y: auto; padding: 18px 16px; position: relative;
              }
              .admin-chat-info-close{
                align-items: center; background: #f1f5f9; border: 0; border-radius: 50%; color: #475569;
                cursor: pointer; display: none; font-size: 20px; height: 44px; justify-content: center;
                position: absolute; right: 12px; top: 12px; width: 44px;
              }
              .admin-chat-profile{ display: grid; gap: 6px; justify-items: center; padding: 6px 0 2px; text-align: center; }
              .admin-chat-profile-name{ font-size: 16px; font-weight: 700; overflow-wrap: anywhere; }
              .admin-chat-profile-role{ color: #94a3b8; font-size: 12px; }
              .admin-chat-profile-link{
                border: 1px solid #ddd6fe; border-radius: 999px; color: #7c3aed; font-size: 13px;
                font-weight: 700; margin-top: 4px; padding: 8px 16px;
              }
              .admin-chat-info-card{ background: #fff; border: 1px solid #eef2f7; border-radius: 14px; display: grid; gap: 10px; padding: 14px; }
              .admin-chat-info-card .admin-chat-product{ border: 0; margin: 0; padding: 0; }
              .admin-chat-info-title{ font-size: 13px; font-weight: 700; }
              .admin-chat-tags{ display: flex; flex-wrap: wrap; gap: 4px; }
              .admin-chat-tag{ background: #eef2f7; border-radius: 999px; color: #475569; font-size: 11px; font-weight: 600; padding: 3px 8px; }
              .admin-chat-desc{
                -webkit-box-orient: vertical; -webkit-line-clamp: 3; color: #64748b; display: -webkit-box;
                font-size: 13px; line-height: 1.5; margin: 0; overflow: hidden;
              }
              .admin-chat-info-row{ align-items: center; color: #64748b; display: flex; font-size: 13px; justify-content: space-between; }
              .admin-chat-edit-btn{
                background: #ede9fe; border: 1px solid #ddd6fe; border-radius: 12px; color: #7c3aed;
                cursor: pointer; font-family: inherit; font-size: 14px; font-weight: 700; min-height: 48px; padding: 12px;
              }
              .user-chat-shell{ height: min(760px, calc(100dvh - 210px)); }
              /* User chat review fixes, scoped so Admin chat is untouched */
              .user-chat-shell .admin-chat-product-title{ align-items: center; display: flex; gap: 8px; min-width: 0; overflow: visible; white-space: normal; }
              .user-chat-product-title-text{ min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              .user-chat-shell .admin-chat-head-name{ min-width: 0; }
              .user-chat-head-name-text{ min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
              .user-chat-shell .admin-chat-support{ flex-shrink: 0; }
              .user-chat-shell .admin-chat-tag{ max-width: 100%; overflow-wrap: anywhere; }
              .user-chat-shell .admin-chat-item.is-unread .admin-chat-item-preview{ color: #334155; font-weight: 600; }
              .user-chat-shell .admin-chat-main > .admin-chat-empty{ align-items: center; display: grid; flex: 1; justify-items: center; }
              .user-chat-shell .admin-chat-profile-link{ align-items: center; display: inline-flex; justify-content: center; min-height: 44px; }
              .user-chat-sr-only{ height: 1px; margin: -1px; overflow: hidden; position: absolute; white-space: nowrap; width: 1px; }
              .user-chat-clear-search{ background: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 999px; color: #7c3aed; cursor: pointer; font-family: inherit; font-size: 13px; font-weight: 700; margin-top: 14px; min-height: 44px; padding: 8px 20px; }
              .admin-chat-empty{ color: #94a3b8; font-size: 14px; padding: 36px 20px; text-align: center; }
              @media (max-width: 900px){
                *, *::before, *::after{ box-sizing: border-box; }
                .top-nav{
                  align-items: stretch !important;
                  gap: 12px !important;
                  padding-bottom: 14px !important;
                  padding-left: max(16px, env(safe-area-inset-left)) !important;
                  padding-right: max(16px, env(safe-area-inset-right)) !important;
                  padding-top: 14px !important;
                }
                .top-nav-brand{ order: 1; }
                .nav-actions{
                  flex-wrap: wrap !important;
                  justify-content: flex-start !important;
                  margin-left: 0 !important;
                  order: 2;
                  width: 100%;
                }
                .nav-actions a, .nav-actions button{
                  align-items: center;
                  display: inline-flex !important;
                  min-height: 44px;
                }
                .top-nav-search{
                  flex: 1 1 100% !important;
                  min-width: 0 !important;
                  order: 3;
                  width: 100%;
                }
                .top-nav-search input{ font-size: 16px !important; min-height: 48px; }
                .top-nav-search button{ min-height: 44px; }
                .hero-row{ grid-template-columns: 1fr !important; }
                .content-layout{ grid-template-columns: 1fr !important; }
                .feature-strip{ gap: 6px !important; padding: 8px 10px !important; }
                .feature-strip-label{ font-size: 12px !important; }
                .page-shell{
                  padding-left: max(16px, env(safe-area-inset-left)) !important;
                  padding-right: max(16px, env(safe-area-inset-right)) !important;
                }
                .listing-layout{ grid-template-columns: minmax(0, 1fr) !important; }
                .sell-layout{ grid-template-columns: minmax(0, 1fr) !important; }
                .negotiate-layout{ grid-template-columns: minmax(0, 1fr) !important; }
                .negotiate-panel{ max-height: none !important; overflow: visible !important; }
                .admin-header-row{ flex-wrap: wrap !important; gap: 10px !important; }
                .admin-tabs{ flex: 1 1 100%; margin-left: 0 !important; order: 3; overflow-x: auto; -webkit-overflow-scrolling: touch; }
                .admin-tabs button{ flex: 0 0 auto; min-height: 44px; white-space: nowrap; }
                .admin-actions{ margin-left: auto; order: 2; width: auto !important; }
                .fav-btn{ align-items: center; display: inline-flex !important; height: 44px; justify-content: center; margin: -8px -8px -8px 0; width: 44px; }
                .breadcrumb{ overflow-wrap: anywhere; }
                h1, h2, h3{ overflow-wrap: anywhere; }
                .message-composer, .message-composer > div{ min-width: 0; }
                .message-input{ flex: 1 1 0 !important; width: 100%; }
                .listing-layout > *, .sell-layout > *, .negotiate-layout > *, .content-layout > *{ min-width: 0; }
                .sell-upload{ min-height: 180px !important; padding: 20px 14px !important; }
                .sell-card{ min-width: 0; }
                .sell-select{ min-width: 0; width: 100%; }
                .breadcrumb a{ display: inline-block; margin: -14px 0; padding: 14px 2px; }
                .auth-switch-link{ display: inline-block; margin: -12px -8px; padding: 12px 8px; }

                /* Admin chat room: list -> full-screen thread on phones */
                .admin-chat-shell{ grid-template-columns: minmax(0, 1fr); height: calc(100dvh - 340px); min-height: 420px; }
                .admin-chat-shell[data-mobile-view="list"] .admin-chat-main,
                .admin-chat-shell[data-mobile-view="list"] .admin-chat-info{ display: none; }
                .admin-chat-shell[data-mobile-view="chat"] .admin-chat-list{ display: none; }
                .admin-chat-shell[data-mobile-view="chat"] .admin-chat-info{ display: none; }
                .admin-chat-shell.admin-chat-show-info[data-mobile-view="chat"] .admin-chat-info{
                  border-radius: 22px 22px 0 0; bottom: 0; box-shadow: 0 -18px 50px rgba(15,23,42,.25);
                  display: grid; left: 0; max-height: 72dvh; padding-bottom: max(18px, env(safe-area-inset-bottom));
                  position: fixed; right: 0; top: auto; z-index: 60;
                }
                .admin-chat-back{ display: inline-flex; }
                .admin-chat-info-btn{ display: inline-flex; align-items: center; }
                .admin-chat-info-close{ display: inline-flex; }
                .admin-chat-search input{ font-size: 16px; min-height: 44px; }
                .admin-chat-item{ min-height: 76px; }
                .admin-chat-product{ margin: 12px 14px 0; }
                .admin-chat-main .message-scroll{ padding: 16px 14px !important; }
                .admin-chat-main .message-input{ font-size: 16px !important; min-height: 48px; }
                .admin-chat-main .message-send{ min-height: 48px; }
                .admin-counter-input{ font-size: 16px !important; min-height: 44px; }
                .admin-counter-btn{ min-height: 44px; }
                /* User chat page has no admin tabs, so the shell can be taller */
                .user-chat-shell{ height: calc(100dvh - 215px); }
                .user-chat-shell .admin-chat-info{ overscroll-behavior: contain; }
                /* Mobile conversation thread is full-screen (Carousell-style):
                   no site header/search/breadcrumb, chat fills the viewport.
                   Back returns to Selling/Buying where the header is back. */
                .chat-page[data-mobile-view="chat"] > header{ display: none; }
                .chat-page[data-mobile-view="chat"] .breadcrumb{ display: none !important; }
                .chat-page[data-mobile-view="chat"] .page-shell{
                  max-width: none !important; padding: 0 !important;
                }
                .chat-page[data-mobile-view="chat"] .chat-page-card{
                  border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
                }
                .chat-page[data-mobile-view="chat"] .user-chat-shell{
                  height: 100dvh; min-height: 0;
                }
                .chat-page[data-mobile-view="chat"] .admin-chat-head{
                  padding-left: max(14px, env(safe-area-inset-left));
                  padding-right: max(14px, env(safe-area-inset-right));
                  padding-top: max(12px, env(safe-area-inset-top));
                }
                .chat-page[data-mobile-view="chat"] .message-composer{
                  padding-bottom: max(16px, env(safe-area-inset-bottom)) !important;
                  padding-left: max(14px, env(safe-area-inset-left)) !important;
                  padding-right: max(14px, env(safe-area-inset-right)) !important;
                }
                /* Admin mobile thread is full-screen too: no admin header,
                   tabs or page title, chat fills the viewport. Back returns
                   to the list where header/tabs reappear. Desktop untouched. */
                .admin-page[data-mobile-view="chat"] > .admin-header{ display: none; }
                .admin-page[data-mobile-view="chat"] .admin-page-head{ display: none !important; }
                .admin-page[data-mobile-view="chat"] .admin-shell{
                  max-width: none !important; padding: 0 !important;
                }
                .admin-page[data-mobile-view="chat"] .admin-section{
                  border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
                }
                .admin-page[data-mobile-view="chat"] .admin-chat-shell{
                  height: 100dvh; min-height: 0;
                }
                .admin-page[data-mobile-view="chat"] .admin-chat-head{
                  padding-left: max(14px, env(safe-area-inset-left));
                  padding-right: max(14px, env(safe-area-inset-right));
                  padding-top: max(12px, env(safe-area-inset-top));
                }
                .admin-page[data-mobile-view="chat"] .message-composer{
                  padding-bottom: max(16px, env(safe-area-inset-bottom)) !important;
                  padding-left: max(14px, env(safe-area-inset-left)) !important;
                  padding-right: max(14px, env(safe-area-inset-right)) !important;
                }
              }
              @media (max-width: 640px){
                /* Listings-first mobile home: compact hero, 2-column grid
                   (reference: jawa.gg), ~6 items per phone screen. */
                .feature-strip{ margin-bottom: 10px !important; padding: 8px !important; }
                .feature-strip-item{ flex: 1 1 0; flex-direction: column; gap: 4px !important; text-align: center; }
                .feature-strip-label{ font-size: 11px !important; }
                .popular-models{ flex-wrap: nowrap !important; margin-bottom: 10px !important; overflow-x: auto; padding-bottom: 2px; -webkit-overflow-scrolling: touch; }
                .popular-models > *{ flex: 0 0 auto; }
                .popular-model-chip{ min-height: 44px !important; }
                .top-nav{ gap: 8px 10px !important; min-height: 0 !important; padding-bottom: 10px !important; padding-top: 10px !important; }
                .top-nav-logo{ border-radius: 10px !important; height: 36px !important; width: 36px !important; }
                .top-nav-title{ font-size: 19px !important; }
                .top-nav-tagline{ display: none !important; }
                .nav-actions{ width: auto !important; }
                .top-nav-search input{ min-height: 44px !important; padding: 10px 16px !important; }
                .page-shell{ padding-top: 10px !important; }
                .breadcrumb{ display: none !important; }
                .hero-card{ border-radius: 16px !important; margin-bottom: 12px !important; padding: 14px 16px !important; }
                .hero-title{ font-size: 22px !important; line-height: 1.2 !important; margin-bottom: 0 !important; }
                .hero-desc{ display: none !important; }
                .hero-stats{ display: none !important; }
                .hero-categories{ flex-wrap: nowrap !important; margin-top: 10px !important; overflow-x: auto; padding-bottom: 2px; -webkit-overflow-scrolling: touch; }
                .hero-categories > span{ flex: 0 0 auto; padding: 6px 12px !important; }
                .toolbar-row{ gap: 8px !important; margin-bottom: 12px !important; }
                .toolbar-row > *{ min-height: 44px !important; padding: 10px 14px !important; }
                .listing-grid{ gap: 12px !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
                .listing-card{
                  border-radius: 16px !important;
                  display: flex !important;
                  flex-direction: column;
                  min-width: 0;
                  padding: 8px !important;
                  position: relative;
                }
                .listing-thumb-wrap{ margin-bottom: 8px !important; order: 1; }
                .listing-thumb{ aspect-ratio: 16 / 10; border-radius: 12px !important; height: auto !important; width: 100%; }
                .listing-thumb > div{ transform: rotate(-8deg) scale(0.62); }
                .listing-card-top{
                  left: 14px; margin-bottom: 0 !important; order: 0;
                  pointer-events: none; position: absolute; right: 14px; top: 14px; z-index: 2;
                }
                .listing-badge{
                  background: #6d28d9 !important; color: #fff !important;
                  font-size: 10px !important; letter-spacing: .02em;
                  max-width: calc(100% - 48px); overflow: hidden;
                  padding: 5px 8px !important; text-overflow: ellipsis; white-space: nowrap;
                }
                .listing-card-top .fav-btn{
                  background: rgba(255,255,255,.92) !important; border-radius: 50%;
                  box-shadow: 0 2px 8px rgba(15,23,42,.18);
                  height: 36px !important; margin: 0 !important; pointer-events: auto; width: 36px !important;
                }
                .listing-card-title{
                  -webkit-box-orient: vertical; -webkit-line-clamp: 2;
                  display: -webkit-box; font-size: 14.5px !important; line-height: 1.35 !important;
                  min-height: 2.7em; order: 2; overflow: hidden; overflow-wrap: anywhere;
                }
                .listing-price-row{ align-items: baseline !important; gap: 6px; margin-top: 4px !important; order: 3; }
                .listing-price{ color: #6d28d9 !important; font-size: 16px !important; white-space: nowrap; }
                .listing-deal{ font-size: 11px !important; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .listing-seller{
                  font-size: 12.5px !important; margin-top: 2px !important; order: 4;
                  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
                }
                .listing-chips{ display: none !important; }
                .listing-seller-location{ display: inline !important; }
                .listing-chip{ font-size: 11px !important; padding: 4px 8px !important; }
                .listing-chip-condition{ display: none !important; }
                .listing-chip-location{ max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .filter-card{ padding: 18px !important; }
                .toolbar-row{ align-items: stretch !important; }
                .toolbar-row > *{ flex: 1 1 auto; justify-content: center; min-height: 48px; text-align: center; }
                .fav-btn{
                  align-items: center;
                  display: inline-flex !important;
                  height: 44px;
                  justify-content: center;
                  margin: -8px -8px -8px 0;
                  width: 44px;
                }
                .toast{
                  bottom: calc(16px + env(safe-area-inset-bottom)) !important;
                  left: 16px !important;
                  right: 16px;
                  transform: none !important;
                }
                input, select, textarea{ font-size: 16px !important; }
                .listing-gallery-card, .listing-summary-card{ padding: 18px !important; }
                .listing-transaction-card{ padding: 20px 18px !important; }
                .listing-title{ font-size: 21px !important; overflow-wrap: anywhere; }
                .auth-shell{ padding-bottom: 40px !important; padding-top: 24px !important; }
                .auth-card{ padding: 24px 20px !important; }
                .auth-switch-link{ display: inline-block; margin: -12px -8px; padding: 12px 8px; }
                .register-role-pill{ align-items: center; display: flex !important; justify-content: center; min-height: 44px; }
                .sell-title{ font-size: 26px !important; margin-bottom: 20px !important; }
                .sell-card{ padding: 18px !important; }
                .sell-two-col{ grid-template-columns: minmax(0, 1fr) !important; }
                .sell-select{ -webkit-appearance: auto !important; appearance: auto !important; }
                .sell-pill{ align-items: center; display: inline-flex !important; min-height: 44px; }
                .sell-checkbox-row{ align-items: center !important; min-height: 44px; }
                .sell-checkbox{ height: 24px !important; width: 24px !important; }
                .sell-thumb-remove{ height: 36px !important; right: 2px !important; top: 2px !important; width: 36px !important; }
                .sell-price-input{ min-height: 44px; min-width: 0; }
                .sell-success-shell{ padding-bottom: 40px !important; padding-top: 32px !important; }
                .sell-success-card{ padding: 32px 20px !important; }
                .sell-success-actions{ flex-direction: column !important; }
                .sell-success-actions button{ min-height: 48px; width: 100%; }
                .sell-submit-wrap{ justify-content: stretch !important; }
                .sell-submit{ min-height: 52px; width: 100%; }
                .user-profile-card{ padding: 20px !important; }
                .user-profile-row{ flex-wrap: wrap !important; gap: 14px !important; }
                .user-profile-avatar{ font-size: 22px !important; height: 56px !important; width: 56px !important; }
                .user-profile-identity{ flex: 1 1 calc(100% - 70px) !important; min-width: 0; }
                .user-profile-name, .user-profile-meta{ overflow-wrap: anywhere; }
                .user-profile-stats{ flex: 1 1 100%; gap: 12px !important; justify-content: space-between; width: 100%; }
                .user-profile-stat{ flex: 1; }
                .user-tabs{ overflow-x: auto; -webkit-overflow-scrolling: touch; }
                .user-tab{ flex-shrink: 0; min-height: 44px; padding: 12px 14px !important; }
                .user-empty-card{ padding: 28px 20px !important; }
                .user-item{
                  align-items: center !important;
                  display: grid !important;
                  gap: 6px 12px !important;
                  grid-template-columns: 52px minmax(0, 1fr) auto;
                  padding: 16px !important;
                }
                .user-item > img, .user-item > div:first-child{ height: 52px !important; width: 52px !important; }
                .user-item-main{ min-width: 0; }
                .user-item-title{ overflow-wrap: anywhere; }
                .user-item-price{ min-width: 0 !important; }
                .user-item-badge{ grid-column: 2 / 4; justify-self: start; min-width: 0 !important; }
                .user-item-heart{ grid-column: 3; justify-self: end; }
                .user-buyin-actions{ grid-column: 2 / 4; }
                .user-buyin-actions button{ flex: 1; }
                .order-card{ padding: 16px !important; }
                .admin-orders{ padding: 14px !important; }
                .language-menu .dropdown-panel{ left: 0; max-width: calc(100vw - 24px); right: auto !important; }
                .dropdown-panel{ max-width: calc(100vw - 24px); }
                .account-name{ max-width: 104px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .filter-pill{ align-items: center; display: inline-flex !important; min-height: 44px; }
                .filter-reset{ align-items: center; display: inline-flex; min-height: 44px; padding: 0 8px; }
                .listing-main-thumb{ height: min(72vw, 300px) !important; }
                .listing-card{ overflow-wrap: anywhere; }
                .flex-input{ min-width: 0 !important; min-height: 44px; }
                .chat-head{ padding: 16px !important; }
                .chat-heading{ flex-wrap: wrap !important; }
                .chat-heading > div:first-child{ min-width: 0; overflow-wrap: anywhere; }
                .item-summary{ gap: 12px !important; padding: 12px !important; }
                .item-summary > img, .item-summary > div:first-child{ height: 64px !important; width: 64px !important; }
                .message-scroll{ max-height: min(420px, 52dvh) !important; padding: 16px 14px !important; }
                .negotiate-chat-panel .message-scroll{ max-height: min(420px, 55dvh) !important; }
                .message-composer{ padding: 12px 14px max(12px, env(safe-area-inset-bottom)) !important; }
                .message-input{ min-height: 48px; padding: 12px 14px !important; }
                .message-send{ flex-shrink: 0; min-height: 48px; padding: 12px 16px !important; }
                .quick-reply-bar{ padding: 10px 12px !important; }
                .quick-reply-list{ flex-wrap: nowrap !important; overflow-x: auto; padding-bottom: 4px; -webkit-overflow-scrolling: touch; }
                .quick-reply-pill{ flex: 0 0 auto; min-height: 44px; padding: 10px 14px !important; }
                .quick-reply-delete{ align-items: center; display: inline-flex; height: 28px; justify-content: center; margin: -4px -8px -4px 0; width: 28px; }
                .quick-reply-add-row button{ min-height: 44px; }
                .admin-actions{ flex: 1 1 100%; flex-wrap: wrap !important; justify-content: flex-start !important; margin-left: 0; }
                .admin-username{ max-width: 72px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .admin-actions button, .admin-actions a{ align-items: center; display: inline-flex !important; min-height: 44px; }
                .admin-page-head{ flex-wrap: wrap !important; gap: 10px; padding: 18px 16px !important; }
                .admin-page-head h1{ font-size: 24px !important; }
                .admin-shell{ padding-bottom: calc(32px + env(safe-area-inset-bottom)) !important; padding-top: 14px !important; }
                .admin-section{ border-radius: 18px !important; }
                .admin-table-wrap{ overflow-x: visible !important; }
                .admin-table{ min-width: 0 !important; width: 100% !important; }
                .admin-table thead{ display: none; }
                .admin-table tbody{ display: grid; gap: 12px; padding: 14px; }
                .admin-table tbody tr{
                  background: #fff; border: 1px solid #e8edf5; border-radius: 16px;
                  box-shadow: 0 6px 18px rgba(15,23,42,.05); display: grid;
                  grid-template-columns: 1fr 1fr; overflow: hidden;
                }
                .admin-table td{
                  align-items: center; border-top: 1px solid #f1f5f9;
                  display: flex; gap: 8px; justify-content: space-between;
                  min-height: 48px; min-width: 0; overflow-wrap: anywhere; padding: 10px 14px !important;
                }
                .admin-table td::before{
                  color: #94a3b8; content: attr(data-label); flex-shrink: 0;
                  font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase;
                }
                .admin-table td.admin-cell-product{ grid-column: 1 / -1; }
                .admin-table td.admin-cell-product::before{ display: none; }
                .admin-table td.admin-cell-status{ align-items: flex-start; flex-wrap: wrap; grid-column: 1 / -1; justify-content: flex-start; }
                .admin-buyin-status{ flex: 1 1 100%; }
                .admin-buyin-actions{ flex: 1 1 100%; }
                .admin-buyin-input{ flex: 1 1 130px; font-size: 16px !important; min-width: 0; }
                .admin-product-cell{ min-width: 0; width: 100%; }
                .admin-product-title{
                  align-items: center; display: inline-flex; min-height: 44px;
                  overflow-wrap: anywhere; padding: 6px 0 !important; text-align: left;
                }
                .admin-price-input{ font-size: 16px !important; min-height: 44px; width: 104px !important; }
                .admin-certified-check{ height: 24px !important; width: 24px !important; }
                .admin-log-table td{ grid-column: 1 / -1; justify-content: flex-start; }
                .admin-log-table td::before{ min-width: 64px; }
                .admin-conv-list{ padding: 14px !important; }
                .admin-conv-row{ gap: 8px !important; padding: 12px !important; }
                .admin-conv-row{ flex-wrap: wrap !important; }
                .admin-conv-preview{ flex: 1 1 100%; max-width: none !important; order: 5; text-align: left; }
                .admin-conv-price{ font-size: 13px !important; min-width: 0 !important; }
                .admin-conv-title-row{ flex-wrap: wrap !important; }
                .admin-counter-row{ flex-wrap: wrap !important; }
                .admin-counter-row > div{ flex: 1 1 140px !important; min-width: 0; }
                .admin-counter-row > button{ flex: 1 1 140px; min-height: 44px; }
                .status-tag{ flex-shrink: 0; }
                .admin-modal-overlay{
                  align-items: flex-end !important;
                  padding: 0 !important;
                }
                .admin-modal-dialog{
                  border-radius: 22px 22px 0 0 !important;
                  max-height: calc(100dvh - max(12px, env(safe-area-inset-top))) !important;
                  max-width: none !important;
                  padding-bottom: env(safe-area-inset-bottom);
                }
                .admin-modal-head, .admin-modal-body{ padding: 18px 16px !important; }
                .admin-modal-close{ height: 44px !important; width: 44px !important; }
                .admin-modal-foot{ display: grid !important; grid-template-columns: 1fr 1fr; padding: 14px 16px !important; }
                .admin-modal-foot button{ min-height: 44px; }
                .admin-modal-foot button:last-child{ grid-column: 1 / -1; }
                .admin-login-wrap{ min-height: 100dvh !important; padding: 14px !important; }
                .admin-login-card{ padding: 24px 20px !important; }
                .toggle{ position: relative; }
                .toggle::before{ content: ''; inset: -9px -2px; position: absolute; }
                #root > div{ min-height: 100dvh !important; }
                .empty-card{ padding: 28px 20px !important; }
                .breadcrumb{ overflow-wrap: anywhere; }
                .breadcrumb a{ display: inline-block; margin: -14px 0; padding: 14px 2px; }
              }
              @media (max-width: 640px){
                /* Admin round 2: compact header, conversation cards, sticky modal */
                .admin-header{ padding-top: env(safe-area-inset-top); }
                .admin-header-row{
                  display: grid !important; gap: 8px !important;
                  grid-template-areas: "brand actions" "tabs tabs";
                  grid-template-columns: minmax(0, auto) minmax(0, 1fr);
                  min-height: 0 !important;
                }
                .admin-brand{ grid-area: brand; }
                .admin-header-row .admin-actions{ grid-area: actions; justify-content: flex-end !important; }
                .admin-header-row .admin-tabs{ grid-area: tabs; }
                .admin-brand > div:first-child{ height: 36px !important; width: 36px !important; }
                .admin-username{ display: none !important; }
                .admin-actions{ flex-wrap: nowrap !important; }
                .admin-actions a{ padding: 9px 12px !important; white-space: nowrap; }
                .admin-actions button{ white-space: nowrap; }
                .admin-error{ margin-bottom: 12px !important; overflow-wrap: anywhere; padding: 14px !important; }
                .admin-empty{ padding: 36px 20px !important; }
                .admin-actions{ gap: 8px !important; }
                .admin-page-head{ padding: 16px !important; }
                .admin-page-head h1{ font-size: 22px !important; margin-bottom: 2px !important; }
                .admin-page-subtitle{ font-size: 13px !important; }
                .message-bubble-wrap{ max-width: 86% !important; }
                .admin-status-chips{
                  flex-wrap: nowrap !important; overflow-x: auto; padding: 12px 14px 2px !important;
                  scrollbar-width: none; -webkit-overflow-scrolling: touch;
                }
                .admin-status-chips::-webkit-scrollbar{ display: none; }
                .admin-status-chips button{ flex: 0 0 auto; min-height: 44px; }
                .admin-top-nav{ gap: 10px !important; padding-bottom: 12px !important; padding-top: 12px !important; }
                .admin-search input{ min-height: 44px; }
                .admin-tabs{ scrollbar-width: none; }
                .admin-tabs::-webkit-scrollbar{ display: none; }
                .admin-conv-list{ gap: 10px !important; padding: 14px !important; }
                .admin-conv-row{
                  display: grid !important;
                  grid-template-columns: 44px minmax(0, 1fr) auto;
                  grid-template-areas: "cover main meta" "preview preview preview";
                  row-gap: 6px !important;
                }
                .admin-conv-row > img, .admin-conv-row > div:first-child{ grid-area: cover; }
                .admin-conv-main{ grid-area: main; }
                .admin-conv-preview{ grid-area: preview; }
                .admin-conv-meta{ grid-area: meta; justify-self: end; }
                .admin-conv-price{ display: none !important; }
                .admin-conv-who{ overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .admin-thread-specs{ padding: 12px 14px !important; }
                .admin-specs-row{ gap: 10px !important; }
                .admin-specs-row > img, .admin-specs-row > div:first-child{ height: 56px !important; width: 56px !important; }
                .admin-thread-counter{ padding: 10px 14px !important; }
                .admin-thread .message-scroll{ max-height: min(360px, 46dvh) !important; overscroll-behavior: contain; }
                .admin-modal-head{
                  background: #fff; position: sticky; top: 0; z-index: 2;
                }
                .admin-modal-foot{
                  background: #fff; bottom: 0; position: sticky; z-index: 2;
                  padding-bottom: max(14px, env(safe-area-inset-bottom)) !important;
                }
                .admin-modal-overlay{ overscroll-behavior: contain; }
                .admin-log-table tbody{ gap: 8px; }
                .admin-log-table td{ min-height: 0; padding: 7px 14px !important; }
                .admin-log-table td.admin-log-empty{ justify-content: center; padding: 26px !important; }
                .admin-log-table td.admin-log-empty::before{ display: none; }
                .quick-reply-list{ overscroll-behavior-x: contain; scrollbar-width: none; }
                .quick-reply-list::-webkit-scrollbar{ display: none; }
                .quick-reply-pill{ max-width: 78vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
                .quick-reply-delete{ height: 36px; margin: -6px -10px -6px 0; width: 36px; }
                .admin-thread-specs button{ min-height: 44px; }
                .admin-counter-row button{ min-height: 44px; }
                .admin-login-card input{ min-height: 52px; }
                .admin-login-card button[type="submit"]{ min-height: 52px; }
                .admin-tabs{
                  background: #0b1020;
                  padding: 4px 0; position: sticky; top: env(safe-area-inset-top); z-index: 20;
                }
                .admin-conv-row{ min-height: 64px; }
                .admin-table td{ font-size: 14px; }
                .status-tag{ font-size: 12px !important; padding: 5px 10px !important; }
              }
              @media (max-width: 640px){
                /* Admin header: brand / actions / tabs each get their own row.
                   One row cannot fit brand + ADMIN badge + language + bell +
                   log out + exit on a phone; they used to overlap. */
                .admin-header-row{
                  grid-template-areas: "brand brand" "actions actions" "tabs tabs" !important;
                  grid-template-columns: minmax(0, 1fr) !important;
                }
                .admin-brand{ flex-wrap: nowrap; min-width: 0; }
                .admin-brand-name{ white-space: nowrap; }
                .admin-badge{ flex-shrink: 0; white-space: nowrap; }
                .admin-header-row .admin-actions{
                  flex-wrap: nowrap !important; gap: 8px !important;
                  justify-content: space-between !important; width: 100% !important;
                }
                .admin-actions > *{ flex-shrink: 0; }
                .admin-actions .language-menu button{ min-height: 44px; min-width: 44px; justify-content: center; }
                .admin-logout-pill{ min-height: 44px; padding: 0 !important; }
                .admin-logout-pill button{ min-height: 44px; padding: 6px 14px !important; }
                .admin-exit-link{
                  align-items: center; display: inline-flex !important;
                  min-height: 44px; padding: 9px 12px !important; white-space: nowrap;
                }
              }
              .notification-dropdown button{ white-space: normal !important; }
              /* Notification items are <button>s inside .nav-actions, whose
                 mobile rule forces inline-flex; keep them stacked full-width. */
              .nav-actions .notification-dropdown button,
              .admin-actions .notification-dropdown button{
                display: block !important; max-width: 100%; min-width: 0;
                overflow-wrap: anywhere; text-align: left; width: 100%;
              }
              .notification-dropdown{ max-width: calc(100vw - 24px); overflow-x: hidden; }
              @media (max-width: 640px){
                .notification-dropdown{ position: fixed !important; left: 12px !important; right: 12px !important; top: 76px !important; width: auto !important; }
              }
              @media (max-width: 340px){
                .hero-stats{ grid-template-columns: 1fr !important; }
                .hero-card{ padding: 16px !important; }
                .nav-actions{ gap: 6px !important; }
                .item-summary > img, .item-summary > div:first-child{ height: 56px !important; width: 56px !important; }
                .listing-card{ padding: 6px !important; }
              }
              @media (max-width: 420px){
                .nav-actions{ gap: 6px !important; min-width: 0; width: 100% !important; }
                .nav-actions > a:last-child{ font-size: 14px !important; padding: 10px 10px !important; }
                .account-name{ max-width: 72px !important; }
                .top-nav-search button{ padding-left: 16px !important; padding-right: 16px !important; }
                .hero-title{ font-size: 27px !important; }
                .page-shell{ padding-left: max(12px, env(safe-area-inset-left)) !important; padding-right: max(12px, env(safe-area-inset-right)) !important; }
                .top-nav{ padding-left: max(12px, env(safe-area-inset-left)) !important; padding-right: max(12px, env(safe-area-inset-right)) !important; }
              }
          </style>
        </head>
        <body style="margin:0">
          <div id="root">${markup}</div>
          <style id="jss-server-side">${css}</style>
          <script id="stripe-js" src="https://js.stripe.com/v3/" async></script>
          <script type="text/javascript" src="/dist/bundle.js"></script>
        </body>
      </html>`
}
