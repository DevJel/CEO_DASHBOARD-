export const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<title>CEO Command · Executive Center</title>
<meta name="description" content="Private executive workspace for CEO actions, governed approvals, directives, verified reports, email-handling policies, and CEO-private records.">
<meta property="og:title" content="CEO Command · Executive Center">
<meta property="og:description" content="Private executive workspace for CEO actions, governed approvals, directives, verified reports, email-handling policies, and CEO-private records.">
<style>
:root{
  color-scheme:light;
  --bg:#ffffff;
  --rail:#fafafa;
  --surface:#ffffff;
  --subtle:#f4f4f5;
  --hover:#ececef;
  --line:#e4e4e7;
  --line-strong:#d4d4d8;
  --text:#09090b;
  --text-2:#27272a;
  --muted:#52525b;
  --accent:#09090b;
  --accent-hover:#18181b;
  --accent-ink:#ffffff;
  --good:#166534;
  --good-bg:#f0fdf4;
  --good-line:#bbf7d0;
  --warn:#92400e;
  --warn-bg:#fffbeb;
  --warn-line:#fde68a;
  --bad:#991b1b;
  --bad-bg:#fef2f2;
  --bad-line:#fecaca;
  --radius-sm:6px;
  --radius-md:8px;
  --radius-lg:12px;
  --radius-xl:14px;
  --sidebar-w:256px;
  --topbar-h:58px;
  --font-sans:"Plus Jakarta Sans","Avenir Next","SF Pro Display","Segoe UI",ui-sans-serif,system-ui,-apple-system,sans-serif;
  --font-mono:"IBM Plex Mono","SFMono-Regular",ui-monospace,Menlo,Consolas,monospace;
  --ease:cubic-bezier(0.16,1,0.3,1);
}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;min-height:100%;background:var(--bg);color:var(--text);font:400 13.5px/1.55 var(--font-sans);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:clip}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer}
.tabular{font-variant-numeric:tabular-nums}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.skip-link{position:absolute;left:-9999px;top:8px;z-index:120;background:var(--accent);color:var(--accent-ink);padding:10px 14px;border-radius:var(--radius-md);font-weight:600;text-decoration:none}
.skip-link:focus{left:12px}

/* Shell Layout */
.shell{min-height:100vh;min-height:100dvh;display:flex;width:100%;max-width:100%;overflow-x:clip}
.sidebar{width:var(--sidebar-w);flex:0 0 var(--sidebar-w);background:var(--rail);border-right:1px solid var(--line);display:flex;flex-direction:column;position:sticky;top:0;height:100vh;height:100dvh;z-index:40;padding:16px 12px calc(14px + env(safe-area-inset-bottom))}
.sidebar-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 6px 14px}
.brand{display:flex;align-items:center;gap:10px;min-width:0;color:var(--text);text-decoration:none}
.brandmark{display:grid;place-items:center;width:32px;height:32px;border-radius:var(--radius-md);background:var(--accent);color:var(--accent-ink);flex:0 0 32px}
.brandmark svg{width:18px;height:18px}
.brand-text{min-width:0;display:flex;flex-direction:column}
.brand-name{font-size:13px;font-weight:700;letter-spacing:-0.01em;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.brand-sub{font-size:11px;color:var(--muted);line-height:1.25;white-space:nowrap}
.drawer-close{display:none}
.connection-strip{margin:0 4px 12px;padding:8px 10px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--surface);font-size:11.5px;font-weight:600;color:var(--text-2);display:flex;align-items:center;gap:8px;line-height:1.3}
.connection-strip .ico{color:var(--muted);flex:0 0 15px}
.connection-strip.is-online{border-color:var(--good-line);background:var(--good-bg);color:var(--good)}
.connection-strip.is-online .ico{color:var(--good)}
.nav{flex:1;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:2px;padding:2px 0 10px}
.nav button{display:flex;align-items:center;gap:9px;width:100%;min-height:36px;text-align:left;border:1px solid transparent;background:transparent;color:var(--muted);border-radius:var(--radius-md);padding:7px 10px;font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background 150ms var(--ease),color 150ms var(--ease),border-color 150ms var(--ease)}
.nav button .ico{flex:0 0 15px;opacity:.85}
.nav button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nav button:hover{background:var(--subtle);color:var(--text)}
.nav button.active{background:var(--accent);color:var(--accent-ink);font-weight:600}
.nav button.active .ico{opacity:1}
.nav-divider{height:1px;background:var(--line);margin:8px 6px}
.sidebar-foot{border-top:1px solid var(--line);padding:12px 6px 0;display:flex;flex-direction:column;gap:8px}
.sidebar-note{font-size:11px;color:var(--muted);line-height:1.4}
.drawer-backdrop{position:fixed;inset:0;background:rgba(9,9,11,0.42);z-index:35;opacity:0;pointer-events:none;transition:opacity 180ms var(--ease)}
.drawer-backdrop.open{opacity:1;pointer-events:auto}

/* Main Column */
.main{min-width:0;flex:1;display:flex;flex-direction:column;background:var(--bg)}
.topbar{height:var(--topbar-h);min-height:var(--topbar-h);border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 24px;position:sticky;top:0;background:rgba(255,255,255,0.92);backdrop-filter:blur(12px);z-index:20}
.topbar-left{display:flex;align-items:center;gap:10px;min-width:0;flex:1}
.breadcrumb{display:flex;align-items:center;gap:8px;min-width:0;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.breadcrumb-root{color:var(--muted);font-weight:500;flex-shrink:0}
.breadcrumb-sep{color:var(--line-strong);flex-shrink:0}
.breadcrumb-cur{color:var(--text);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.topbar-right{display:flex;align-items:center;gap:8px;flex:0 0 auto}
.mobile-menu{display:none}

/* Uniform SVG Icon System */
.ico{width:15px;height:15px;flex:0 0 15px;display:inline-block;vertical-align:middle}
.ico-lg{width:18px;height:18px;flex:0 0 18px}
.ico-xl{width:28px;height:28px;flex:0 0 28px}

/* Uniform Button System */
.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:7px;
  min-height:38px;padding:0 14px;border-radius:var(--radius-md);
  border:1px solid var(--accent);background:var(--accent);color:var(--accent-ink);
  font-size:12.5px;font-weight:600;line-height:1;letter-spacing:-0.005em;
  white-space:nowrap;flex-shrink:0;text-decoration:none;
  transition:background 150ms var(--ease),border-color 150ms var(--ease),color 150ms var(--ease),transform 120ms var(--ease),opacity 150ms var(--ease);
}
.btn:hover{background:var(--accent-hover)}
.btn:active{transform:scale(0.985)}
.btn.secondary{background:var(--surface);border-color:var(--line-strong);color:var(--text)}
.btn.secondary:hover{background:var(--subtle);border-color:var(--text)}
.btn.ghost{background:transparent;border-color:transparent;color:var(--text-2)}
.btn.ghost:hover{background:var(--subtle);color:var(--text)}
.btn.danger{background:var(--surface);border-color:var(--bad-line);color:var(--bad)}
.btn.danger:hover{background:var(--bad-bg);border-color:var(--bad)}
.btn.small{min-height:32px;padding:0 11px;font-size:12px;gap:6px;border-radius:var(--radius-sm)}
.btn.icon-only{width:38px;padding:0}
.btn.icon-only.small{width:32px;padding:0}
.btn.full{width:100%}
.btn:disabled{opacity:.45;cursor:not-allowed;transform:none}
.btn:focus-visible,.nav button:focus-visible,select:focus-visible,input:focus-visible,textarea:focus-visible,.metric-card:focus-visible,.skip-link:focus-visible{outline:2px solid var(--text);outline-offset:2px}

/* Content Area */
.content{width:100%;max-width:1400px;margin:0 auto;padding:24px 28px 36px;flex:1;min-width:0}
.heading{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding-bottom:18px;margin-bottom:20px;border-bottom:1px solid var(--line)}
.heading-copy{min-width:0}
.heading h1{font-size:clamp(20px,2.2vw,26px);line-height:1.2;margin:0;font-weight:700;letter-spacing:-0.025em;color:var(--text);text-wrap:balance}
.sub{color:var(--muted);font-size:12.5px;line-height:1.45;margin-top:4px;max-width:74ch}
.heading-meta{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0;font-size:12px;color:var(--muted);white-space:nowrap}
.meta-line{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:12px;font-weight:500}

/* Grids & Surfaces (Single-Elevation) */
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-lg);padding:18px;min-width:0}
.panel.flush{padding:0;overflow:hidden}
.panel.pad-list{padding:0 18px}
.section{margin-top:24px}
.section:first-child{margin-top:0}
.section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;flex-wrap:wrap}
.section-title{font-size:14px;font-weight:600;letter-spacing:-0.01em;margin:0;color:var(--text);display:flex;align-items:center;gap:8px}
.section-count{color:var(--muted);font-size:12px;font-weight:500}

/* Metric Cards */
.metric-card{
  display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:10px;
  text-align:left;width:100%;min-height:92px;padding:16px;
  background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-lg);
  transition:border-color 150ms var(--ease),background 150ms var(--ease),transform 150ms var(--ease);
}
button.metric-card:hover{border-color:var(--text);background:var(--rail);transform:translateY(-1px)}
.metric-top{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px}
.metric-label{font-size:12px;font-weight:500;color:var(--muted);line-height:1.3}
.metric-icon{color:var(--muted);flex:0 0 15px}
.metric-val{font-size:26px;font-weight:700;letter-spacing:-0.03em;line-height:1.05;color:var(--text);font-variant-numeric:tabular-nums;word-break:break-word}
.metric-val.compact{font-size:15px;font-weight:600;letter-spacing:-0.01em;line-height:1.3}
.metric-sub{font-size:11.5px;color:var(--muted);line-height:1.3}

/* Notice Banner (No thick left accent stripe) */
.notice{display:flex;align-items:flex-start;gap:10px;border:1px solid var(--line);background:var(--rail);color:var(--text-2);padding:12px 14px;border-radius:var(--radius-lg);margin-bottom:18px;font-size:12.5px;line-height:1.45}
.notice .ico{color:var(--text);margin-top:2px}
.notice strong{color:var(--text)}
.notice-body{min-width:0;flex:1}
.notice.error{background:var(--bad-bg);border-color:var(--bad-line);color:var(--bad)}
.notice.error .ico{color:var(--bad)}
.notice.good{background:var(--good-bg);border-color:var(--good-line);color:var(--good)}
.notice.good .ico{color:var(--good)}

/* Records & Lists */
.item{border-bottom:1px solid var(--line);padding:16px 0;min-width:0}
.item:last-child{border-bottom:0}
.item-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;min-width:0}
.item-title-wrap{display:flex;align-items:center;gap:7px;min-width:0;flex:1}
.item-title-wrap .ico{color:var(--muted);flex:0 0 14px}
.item-title{font-size:13.5px;font-weight:600;color:var(--text);line-height:1.35;overflow-wrap:anywhere}
.item-detail{font-size:12.5px;color:var(--text-2);white-space:pre-wrap;overflow-wrap:anywhere;margin-top:6px;max-width:85ch;line-height:1.5}
.item-detail strong{color:var(--text);font-weight:600}
.item-meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;font-size:12px;color:var(--muted);margin-top:8px;line-height:1.4}
.item-sep{color:var(--line-strong)}
.mono{font-family:var(--font-mono);font-size:11.5px;color:var(--text-2);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.state-text{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;line-height:1;padding:5px 8px;border-radius:var(--radius-sm);border:1px solid var(--line);background:var(--subtle);color:var(--text-2);white-space:nowrap;flex:0 0 auto;text-transform:capitalize}
.state-text.approved,.state-text.issued,.state-text.resolved,.state-text.allowed,.state-text.verified,.state-text.enforced{background:var(--good-bg);border-color:var(--good-line);color:var(--good)}
.state-text.rejected,.state-text.blocked,.state-text.escalated,.state-text.alert,.state-text.failed{background:var(--bad-bg);border-color:var(--bad-line);color:var(--bad)}
.state-text.pending,.state-text.pending_review,.state-text.previewed,.state-text.proposed,.state-text.deferred,.state-text.info_requested,.state-text.returned,.state-text.hold,.state-text.changes_requested,.state-text.unread{background:var(--warn-bg);border-color:var(--warn-line);color:var(--warn)}
.actions-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center}

/* Segmented Filter Controls */
.seg-bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:4px;background:var(--subtle);border:1px solid var(--line);border-radius:var(--radius-md);margin-bottom:12px;overflow-x:auto}
.seg-bar button{display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:0 10px;border:0;border-radius:var(--radius-sm);background:transparent;color:var(--muted);font-size:12px;font-weight:500;white-space:nowrap;flex-shrink:0;transition:background 140ms var(--ease),color 140ms var(--ease)}
.seg-bar button:hover{color:var(--text)}
.seg-bar button.active{background:var(--surface);color:var(--text);font-weight:600;box-shadow:0 1px 2px rgba(9,9,11,0.06)}
.filter-bar{display:flex;gap:10px;align-items:center;margin-bottom:12px;flex-wrap:wrap}
.filter-bar input,.filter-bar select{width:auto;min-width:170px;flex:1 1 180px;max-width:300px}

/* Toolbar & Documents */
.toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.doc-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-bottom:1px solid var(--line)}
.doc-row:last-child{border-bottom:0}
.doc-title{font-weight:600;font-size:13.5px;color:var(--text)}
.doc-meta{color:var(--muted);font-size:12px;margin-top:3px}

/* Forms */
.form-grid{display:grid;gap:12px}
label.field{display:flex;flex-direction:column;gap:5px;color:var(--text-2);font-size:12px;font-weight:600;margin:0;min-width:0}
label.check{display:flex;flex-direction:row;align-items:center;gap:8px;color:var(--text);font-size:12.5px;font-weight:500;min-height:36px;margin:0;cursor:pointer}
.field-label{display:block;color:var(--text-2);font-size:12px;font-weight:600;margin:14px 0 6px}
select,input:not([type=checkbox]),textarea{width:100%;min-height:38px;background:var(--surface);color:var(--text);border:1px solid var(--line-strong);border-radius:var(--radius-md);padding:8px 11px;font-size:13px;transition:border-color 140ms var(--ease)}
textarea{min-height:76px;resize:vertical}
select:hover,input:not([type=checkbox]):hover,textarea:hover{border-color:#a1a1aa}
select:focus,input:not([type=checkbox]):focus,textarea:focus{border-color:var(--text);outline:none}
input[type=checkbox]{accent-color:var(--accent);width:16px;height:16px;flex:0 0 16px;margin:0}
.dept-checks{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px 10px;margin:4px 0 14px;padding:10px 12px;background:var(--rail);border:1px solid var(--line);border-radius:var(--radius-md)}
.form-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}

/* Code / Result Output */
.data-pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.6 var(--font-mono);color:var(--text-2);background:var(--rail);border:1px solid var(--line);border-radius:var(--radius-md);padding:12px;max-height:55vh;overflow:auto;margin:12px 0 0}

/* Empty & Skeleton */
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:36px 18px;text-align:center;color:var(--muted)}
.empty-icon{width:44px;height:44px;border-radius:var(--radius-lg);border:1px solid var(--line);background:var(--rail);display:grid;place-items:center;color:var(--muted);margin-bottom:2px}
.empty-title{font-size:13.5px;font-weight:600;color:var(--text)}
.empty-sub{font-size:12px;color:var(--muted);max-width:44ch}
.skeleton{min-height:92px;border:1px solid var(--line);border-radius:var(--radius-lg);background:linear-gradient(90deg,#f4f4f5 25%,#e9e9ec 45%,#f4f4f5 65%);background-size:220% 100%;animation:shimmer 1.4s ease-in-out infinite}
@keyframes shimmer{to{background-position:-220% 0}}

/* Table Wrap for Responsive Controls */
.table-wrap{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}
.gov-table{width:100%;border-collapse:collapse;font-size:12.5px}
.gov-table th{text-align:left;padding:10px 14px;font-size:11.5px;font-weight:600;color:var(--muted);border-bottom:1px solid var(--line);background:var(--rail);white-space:nowrap}
.gov-table td{padding:11px 14px;border-bottom:1px solid var(--line);color:var(--text-2);vertical-align:middle}
.gov-table tr:last-child td{border-bottom:0}
.gov-table tr:hover td{background:var(--rail)}
.gov-table td.num-col{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}

/* Toast */
.toast{position:fixed;right:20px;bottom:calc(20px + env(safe-area-inset-bottom));max-width:min(420px,calc(100vw - 32px));display:flex;align-items:center;gap:9px;background:var(--accent);color:var(--accent-ink);padding:11px 14px;border-radius:var(--radius-lg);font-size:12.5px;font-weight:500;z-index:110;box-shadow:0 16px 36px rgba(9,9,11,0.22)}

/* Confirmation Modal & Lock Overlay */
.modal-backdrop{position:fixed;inset:0;background:rgba(9,9,11,0.48);display:flex;align-items:center;justify-content:center;padding:16px;z-index:90}
.modal-backdrop[hidden]{display:none}
.modal{background:var(--surface);border:1px solid var(--line-strong);border-radius:var(--radius-xl);max-width:540px;width:100%;padding:22px;box-shadow:0 24px 64px rgba(9,9,11,0.22);max-height:90dvh;overflow-y:auto}
.modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.modal h2{margin:0;font-size:16.5px;font-weight:700;letter-spacing:-0.02em;color:var(--text)}
.modal-meta{background:var(--rail);border:1px solid var(--line);border-radius:var(--radius-md);padding:11px 12px;margin:14px 0;font-size:12px;display:grid;gap:6px}
.modal-meta-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;min-width:0}
.modal-meta-row strong{color:var(--muted);font-weight:500;flex-shrink:0}
.modal-meta-row span{color:var(--text);text-align:right;overflow-wrap:anywhere}
.modal-fields{display:grid;gap:10px}
.modal-footer{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
.lock-screen{max-width:420px;margin:64px auto;text-align:center;padding:32px 24px;border:1px solid var(--line);border-radius:var(--radius-xl);background:var(--surface)}
.lock-icon{width:48px;height:48px;margin:0 auto 14px;border-radius:var(--radius-lg);background:var(--accent);color:var(--accent-ink);display:grid;place-items:center}

/* Footer */
.footer{padding:14px 28px calc(14px + env(safe-area-inset-bottom));color:var(--muted);border-top:1px solid var(--line);font-size:11.5px;background:var(--rail);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}

/* Spacer utility */
.mt-12{margin-top:12px}
.mt-14{margin-top:14px}
.inline-wrap{display:flex;flex-wrap:wrap;gap:8px;align-items:center}

/* Print */
@media print{
  body{background:#fff!important;color:#111!important}
  .skip-link,.sidebar,.topbar,.drawer-backdrop,.footer,.toolbar,.actions-row,.toast,.filter-bar,.seg-bar,.modal-backdrop,.btn{display:none!important}
  .main,.content{display:block!important;padding:0!important;max-width:none!important}
  .panel,.item{background:#fff!important;color:#111!important;border-color:#d4d4d8!important;break-inside:avoid}
}

/* Tablet (<= 1024px) — Slide-over Drawer */
@media(max-width:1024px){
  .sidebar{position:fixed;left:0;top:0;bottom:0;transform:translateX(-100%);transition:transform 200ms var(--ease);box-shadow:0 20px 50px rgba(9,9,11,0.18);width:min(288px,84vw);flex:0 0 auto}
  .sidebar.open{transform:translateX(0)}
  .drawer-close{display:inline-flex}
  .mobile-menu{display:inline-flex}
  .topbar{padding:0 16px}
  .content{padding:20px 18px 32px}
  .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .grid-3{grid-template-columns:repeat(2,minmax(0,1fr))}
  .dept-checks{grid-template-columns:repeat(3,minmax(0,1fr))}
  .footer{padding:14px 18px calc(14px + env(safe-area-inset-bottom))}
}

/* Mobile (<= 640px) — Touch-friendly 44px controls */
@media(max-width:640px){
  :root{--topbar-h:54px}
  .topbar{padding:0 12px;gap:8px}
  .breadcrumb-root,.breadcrumb-sep{display:none}
  .breadcrumb-cur{font-size:13.5px}
  .btn,.btn.small{min-height:42px;padding:0 12px}
  .btn.icon-only,.btn.icon-only.small{width:42px;padding:0}
  .nav button{min-height:42px;font-size:13px}
  .content{padding:16px 12px 28px}
  .heading{flex-direction:column;align-items:flex-start;gap:8px;padding-bottom:14px;margin-bottom:16px}
  .heading-meta{align-items:flex-start}
  .grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .grid-2,.grid-3{grid-template-columns:1fr}
  .dept-checks{grid-template-columns:repeat(2,minmax(0,1fr))}
  .panel{padding:14px}
  .panel.pad-list{padding:0 14px}
  .metric-card{min-height:80px;padding:12px}
  .metric-val{font-size:22px}
  .form-foot{flex-direction:column;align-items:stretch}
  .form-foot .btn{width:100%}
  .actions-row .btn{flex:1 1 calc(50% - 4px)}
  .filter-bar input,.filter-bar select{max-width:none;width:100%;flex:1 1 100%;min-height:42px}
  select,input:not([type=checkbox]),textarea{min-height:42px;font-size:16px}
  .doc-row{flex-direction:column;align-items:flex-start}
  .modal-backdrop{align-items:flex-end;padding:0}
  .modal{border-radius:16px 16px 0 0;max-width:none;padding:20px 16px calc(20px + env(safe-area-inset-bottom))}
  .modal-footer{flex-direction:column-reverse}
  .modal-footer .btn{width:100%}
  .toast{left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:none}
  .footer{padding:12px 14px calc(14px + env(safe-area-inset-bottom));font-size:11px}
}

/* Reduced Motion */
@media(prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}
}
</style>
</head>
<body>
<a class="skip-link" href="#view">Skip to main content</a>
<div class="shell">
  <div class="drawer-backdrop" id="drawerBackdrop" aria-hidden="true"></div>
  <aside class="sidebar" id="sidebar" aria-label="Primary navigation">
    <div class="sidebar-head">
      <div class="brand">
        <span class="brandmark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2 20 6.5v11L12 22 4 17.5v-11L12 2Z"/>
            <path d="M12 7v10M8 12h8"/>
          </svg>
        </span>
        <div class="brand-text">
          <span class="brand-name">CEO Command</span>
        </div>
      </div>
      <button type="button" class="btn ghost icon-only small drawer-close" id="drawerClose" aria-label="Close navigation menu"></button>
    </div>
    <div class="connection-strip" id="sideStatus" role="status" aria-live="polite"></div>
    <nav class="nav" id="nav" aria-label="Workspace modules"></nav>
    <div class="sidebar-foot">
      <button type="button" class="btn secondary small full" id="lockBtn"></button>
    </div>
  </aside>

  <div class="main">
    <header class="topbar">
      <div class="topbar-left">
        <button type="button" class="btn secondary icon-only small mobile-menu" id="mobileToggle" aria-expanded="false" aria-controls="sidebar" aria-label="Open navigation menu"></button>
        <div class="breadcrumb" aria-label="Current location">
          <span class="breadcrumb-root">CEO Command</span>
          <span class="breadcrumb-sep" aria-hidden="true">/</span>
          <span class="breadcrumb-cur" id="crumbCurrent">Overview</span>
        </div>
      </div>
      <div class="topbar-right">
        <button type="button" class="btn secondary small" id="topLock" aria-label="Lock workspace view"></button>
        <button type="button" class="btn secondary small" id="refresh" aria-label="Refresh current view"></button>
      </div>
    </header>

    <main class="content" id="view" tabindex="-1"><div class="empty">Loading workspace…</div></main>

    <footer class="footer">
      <span>CEO Command</span>
    </footer>
  </div>
</div>

<div class="modal-backdrop" id="confirmModal" hidden role="dialog" aria-modal="true" aria-labelledby="modalTitle">
  <div class="modal">
    <div class="modal-head">
      <h2 id="modalTitle">Confirm Action</h2>
      <button type="button" class="btn ghost icon-only small" id="modalCloseX" aria-label="Close dialog"></button>
    </div>
    <div class="modal-meta" id="modalMeta"></div>
    <div class="modal-fields" id="modalFields"></div>
    <div class="modal-footer">
      <button type="button" class="btn secondary" id="modalCancel"></button>
      <button type="button" class="btn" id="modalConfirm"></button>
    </div>
  </div>
</div>

<script>
const DEPTS = ["finance", "hr", "sales", "marketing", "engineering", "operations", "support", "analytics", "legal", "compliance"];
const APPROVAL_CATS = ["budget_spend", "hiring", "recruitment_exception", "operational_exception", "project_launch", "policy_change", "contract_commitment", "client_escalation", "system_change", "agent_action"];

const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>',
  scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z"/>',
  archive: '<rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
  note: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>',
  info: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  xCircle: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'
};

function icon(name, cls = "ico") {
  const path = ICONS[name] || ICONS.info;
  return '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + "</svg>";
}

function btnHtml(label, iconName, attrs = "", variant = "", size = "") {
  const cls = ["btn", variant, size].filter(Boolean).join(" ");
  return '<button type="button" class="' + cls + '" ' + attrs + ">" + icon(iconName) + "<span>" + esc(label) + "</span></button>";
}

const modules = [
  { id: "overview", group: "core", icon: "grid", label: "Overview", name: "Executive Command Center", mode: "Action Queue", desc: "Executive summary, live queue counts, quick actions, and governance posture." },
  { id: "inbox", group: "core", icon: "inbox", label: "Executive Inbox", name: "Executive Inbox", mode: "Interactive", desc: "Record, triage, pin, archive, annotate, and follow up on executive items." },
  { id: "approvals", group: "core", icon: "checkCircle", label: "Approvals", name: "Approvals & Authorization Queue", mode: "Hash-bound", desc: "Review and decide requests with SHA-256 content binding and duplicate protection." },
  { id: "decisions", group: "core", icon: "scale", label: "Decisions", name: "Decisions Register", mode: "Hash-bound", desc: "Track executive decisions, options, rationale, risk, and department delegation." },
  { id: "directives", group: "core", icon: "send", label: "Directives", name: "Directives & Actions", mode: "Draft to Issue", desc: "Draft, preview, hash-confirm, issue, and close targeted department directives." },
  { id: "reports", group: "core", icon: "file", label: "Reports & Intelligence", name: "Reports & Intelligence", mode: "Dual Review", desc: "Submit reports and enforce GM and WQC dual approval before CEO release." },
  { id: "documents", group: "core", icon: "folder", label: "Documents", name: "Approved Documents", mode: "Approved only", desc: "Browse reports with completed dual review for clean print or export." },
  { id: "risks", group: "core", icon: "alert", label: "Risks & Issues", name: "Risks, Issues & Incidents", mode: "Interactive", desc: "Register, escalate, mitigate, and resolve organizational risks with notes." },
  { id: "email-review", group: "ops", icon: "mail", label: "Email Review", name: "Email Intake & Drafts", mode: "Draft only", desc: "Inspect inbound cases, attachments, HTML response drafts, and PDFs." },
  { id: "email-handling", group: "ops", icon: "sliders", label: "Email Handling", name: "Email Handling Policies", mode: "Local policy", desc: "Independent policy workspace for routing, SLAs, and verification controls." },
  { id: "departments", group: "ops", icon: "building", label: "Departments", name: "Departments Directory", uri: "mcp://organization/departments", mode: "Read-only", desc: "Canonical CEO-only department directory." },
  { id: "strategy", group: "ops", icon: "target", label: "Strategy & Goals", name: "Strategy & Goals", dataKey: "goals", mode: "MCP Read-only", desc: "Strategic goals and OKRs from the authoritative MCP service." },
  { id: "projects", group: "ops", icon: "layers", label: "Projects & Initiatives", name: "Projects & Initiatives", dataKey: "projects", mode: "MCP Read-only", desc: "Portfolio projection from the authoritative MCP service." },
  { id: "ai", group: "ops", icon: "terminal", label: "CEO AI / Command", name: "CEO AI / Command", mode: "Tool discovery", desc: "Read-only discovery of registered MCP tools." },
  { id: "diole", group: "gov", icon: "book", label: "Organizational Learning", name: "Organizational Learning · DIOLE", mode: "Governed", desc: "Propose and review lessons without autonomous policy changes." },
  { id: "audit", group: "gov", icon: "history", label: "Audit & Governance", name: "Audit & Governance", mode: "Hash-chained", desc: "Tamper-evident append-only timeline recording actions, blocks, and replays." },
  { id: "notifications", group: "gov", icon: "bell", label: "Notifications", name: "Notifications & Follow-up", dataKey: "notifications", mode: "MCP Read-only", desc: "Unread executive notifications from the MCP overview." },
  { id: "memory", group: "gov", icon: "lock", label: "CEO Private Memory", name: "CEO Private Memory", mode: "CEO private", desc: "Isolated private notes excluded from summaries and audit log contents." },
  { id: "agenda", group: "gov", icon: "calendar", label: "Agenda & Calendar", name: "Agenda & Calendar", dataKey: "agenda", mode: "MCP Read-only", desc: "Compliance calendar projection." },
  { id: "settings", group: "gov", icon: "shield", label: "Settings & Security", name: "Settings & Security", mode: "Diagnostics", desc: "Service readiness, audit chain integrity, and active security controls." }
];

let current = "overview";
let loadGeneration = 0;
let approvedReports = [];
let pendingModalAction = null;
let approvalFilter = "all";
let auditFilter = { resourceType: "", outcome: "", search: "" };
let isLocked = false;

const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function makeKey(prefix) {
  const rand = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + "-" + Math.random().toString(16).slice(2));
  return (prefix + "-" + rand).slice(0, 96);
}

function hydrateStaticChrome() {
  $("drawerClose").innerHTML = icon("close", "ico-lg");
  $("mobileToggle").innerHTML = icon("menu", "ico-lg");
  $("modalCloseX").innerHTML = icon("close", "ico-lg");
  $("refresh").innerHTML = icon("refresh") + "<span>Refresh</span>";
  $("topLock").innerHTML = icon("lock") + "<span>Lock</span>";
  $("lockBtn").innerHTML = icon("lock") + "<span>Lock workspace</span>";
  $("modalCancel").innerHTML = icon("close") + "<span>Cancel</span>";
  $("modalConfirm").innerHTML = icon("check") + "<span>Confirm Action</span>";
}

function showToast(msg, iconName = "info") {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    el.setAttribute("role", "alert");
    document.body.appendChild(el);
  }
  el.innerHTML = icon(iconName) + "<span>" + esc(msg) + "</span>";
  clearTimeout(el.__t);
  el.__t = setTimeout(() => el.remove(), 4800);
}

function showConnection(ok, label) {
  const side = $("sideStatus");
  side.className = "connection-strip" + (ok ? " is-online" : "");
  side.innerHTML = icon(ok ? "shield" : "info") + "<span>" + esc(label) + "</span>";
}

function setDrawerOpen(open) {
  $("sidebar").classList.toggle("open", open);
  $("drawerBackdrop").classList.toggle("open", open);
  $("mobileToggle").setAttribute("aria-expanded", String(open));
}

function renderNav() {
  const renderGroup = (group) => modules.filter(m => m.group === group).map(m =>
    '<button type="button" data-id="' + esc(m.id) + '" class="' + (m.id === current ? "active" : "") + '"' +
    (m.id === current ? ' aria-current="page"' : "") + ">" + icon(m.icon) + "<span>" + esc(m.label) + "</span></button>"
  ).join("");
  $("nav").innerHTML =
    renderGroup("core") +
    '<div class="nav-divider" aria-hidden="true"></div>' +
    renderGroup("ops") +
    '<div class="nav-divider" aria-hidden="true"></div>' +
    renderGroup("gov");
  const cur = modules.find(m => m.id === current);
  if (cur) $("crumbCurrent").textContent = cur.label;
}

function select(id) {
  if (!modules.some(m => m.id === id)) return;
  if (isLocked) return;
  current = id;
  setDrawerOpen(false);
  renderNav();
  loadPage();
}

function lockWorkspace() {
  isLocked = true;
  closeConfirmModal();
  setDrawerOpen(false);
  $("view").innerHTML =
    '<div class="lock-screen">' +
      '<div class="lock-icon">' + icon("lock", "ico-lg") + "</div>" +
      '<h1>Workspace Locked</h1>' +
      '<div class="mt-14">' + btnHtml("Unlock", "unlock", 'data-action="unlock-workspace"', "", "") + "</div>" +
    "</div>";
}

async function apiJson(path, opts = {}) {
  const r = await fetch(path, {
    method: opts.method || "GET",
    cache: "no-store",
    headers: {
      accept: "application/json",
      ...(opts.body ? { "content-type": "application/json" } : {})
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || ("Request failed (" + r.status + ")"));
  return data;
}

function openConfirmModal(config) {
  pendingModalAction = config;
  $("modalTitle").textContent = config.title;
  $("modalConfirm").innerHTML = icon(config.confirmIcon || "check") + "<span>" + esc(config.confirmLabel || "Confirm") + "</span>";
  $("modalMeta").innerHTML = (config.meta || []).map(([k, v]) =>
    '<div class="modal-meta-row"><strong>' + esc(k) + '</strong><span class="mono">' + esc(v) + "</span></div>"
  ).join("");
  $("modalFields").innerHTML = config.fieldsHtml || "";
  $("confirmModal").hidden = false;
  $("modalConfirm").focus();
}

function closeConfirmModal() {
  pendingModalAction = null;
  $("confirmModal").hidden = true;
}

async function executeModalConfirm() {
  if (!pendingModalAction) return;
  const action = pendingModalAction;
  try {
    $("modalConfirm").disabled = true;
    await action.onConfirm();
    closeConfirmModal();
    await loadPage(true);
  } catch (err) {
    showToast(err instanceof Error ? err.message : "Action failed.", "alert");
  } finally {
    $("modalConfirm").disabled = false;
  }
}

function modeBanner() {
  return "";
}

function deptOptions(selected) {
  return DEPTS.map(d => '<option value="' + esc(d) + '"' + (d === selected ? " selected" : "") + ">" + esc(d.toUpperCase()) + "</option>").join("");
}

function stateLabel(status) {
  const s = String(status || "");
  const ico = ["approved", "issued", "resolved", "allowed", "verified", "enforced"].includes(s)
    ? "checkCircle"
    : ["rejected", "blocked", "escalated", "alert", "failed"].includes(s)
    ? "xCircle"
    : "clock";
  return '<span class="state-text ' + esc(s) + '">' + icon(ico) + "<span>" + esc(s.replace(/_/g, " ")) + "</span></span>";
}

function emptyState(iconName, title, _sub, actionHtml = "") {
  return '<div class="empty"><div class="empty-icon">' + icon(iconName, "ico-lg") +
    '</div><div class="empty-title">' + esc(title) + "</div>" +
    (actionHtml ? '<div class="mt-12">' + actionHtml + "</div>" : "") + "</div>";
}

function shortHash(h) {
  return h ? String(h).slice(0, 12) + "…" : "n/a";
}

function metaRow(parts) {
  const filtered = parts.filter(Boolean);
  return '<div class="item-meta">' + filtered.join('<span class="item-sep" aria-hidden="true">·</span>') + "</div>";
}

function safeDownloadFilename(rawTitle, ext) {
  const stem = String(rawTitle || "executive-report").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").slice(0, 70) || "executive-report";
  return stem + ext;
}

function triggerBlobDownload(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function records(title, rows, searchable = false) {
  if (!Array.isArray(rows) || !rows.length) {
    return '<section class="section"><div class="section-head"><h2 class="section-title">' + esc(title) +
      '</h2></div><div class="panel">' + emptyState("file", "No records yet", "Items matching this section will appear here once recorded.") + "</div></section>";
  }
  const searchHtml = searchable
    ? '<div class="filter-bar"><input type="search" data-filter-input placeholder="Filter ' + esc(title.toLowerCase()) + '…" aria-label="Filter ' + esc(title) + '"></div>'
    : "";
  return '<section class="section" data-record-section><div class="section-head"><h2 class="section-title">' + esc(title) +
    ' <span class="section-count tabular">(' + rows.length + ')</span></h2></div>' + searchHtml +
    '<div class="panel pad-list">' + rows.map(r => {
      const heading = r.title || r.subject || r.report_type || r.lesson || r.action || r.name || r.id || "Record";
      const detail = r.description || r.content || r.rationale || r.lesson || r.outcome || "";
      const meta = [r.priority, r.severity, r.department, r.created_at || r.approved_at || r.reviewed_at].filter(Boolean).map(esc);
      const searchText = (String(heading) + " " + String(detail) + " " + meta.join(" ")).toLowerCase();
      return '<article class="item" data-search="' + esc(searchText) + '"><div class="item-head"><div class="item-title-wrap"><span class="item-title">' + esc(heading) + "</span></div>" +
        (r.status ? stateLabel(r.status) : "") + "</div>" +
        (detail ? '<div class="item-detail">' + esc(detail) + "</div>" : "") +
        (meta.length ? metaRow(meta) : "") + "</article>";
    }).join("") + "</div></section>";
}

async function downloadReport(index, format) {
  if (!["html", "word", "slides"].includes(format)) return;
  const meta = approvedReports[index];
  if (!meta || !meta.id) return;
  let r;
  try {
    const detail = await apiJson("/api/report?id=" + encodeURIComponent(meta.id));
    r = detail.report;
  } catch {
    showToast("The approved report could not be loaded.", "alert");
    return;
  }
  if (!r || r.status !== "approved") {
    showToast("Only reports with completed GM and WQC approval can be exported.", "alert");
    return;
  }
  const title = String(r.report_type || r.title || r.id || "Executive Report");
  const body = String(r.content || "");
  const reportMeta = [r.department, r.period, r.approved_at || r.created_at].filter(Boolean).join(" · ");
  const paragraphs = body.split(/\\r?\\n/).map(line => "<p>" + esc(line) + "</p>").join("");
  const doc = '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) +
    "</title><style>body{font-family:Arial,sans-serif;color:#111;line-height:1.55;margin:48px}h1{font-size:24px;border-bottom:2px solid #111;padding-bottom:12px}small{color:#555}p{white-space:pre-wrap}</style></head><body><h1>" +
    esc(title) + "</h1><small>" + esc(reportMeta) + "</small>" + paragraphs +
    "<hr><small>Prepared from an approved executive report.</small></body></html>";
  if (format === "word") {
    triggerBlobDownload(doc, "application/msword", safeDownloadFilename(title, ".doc"));
    return;
  }
  triggerBlobDownload(doc, "text/html;charset=utf-8", safeDownloadFilename(title, format === "slides" ? "-slides.html" : ".html"));
}

async function renderApprovals() {
  const res = await apiJson("/api/ceo/approvals");
  const all = res.items || [];
  const rows = approvalFilter === "all" ? all : all.filter(x => x.status === approvalFilter);
  const statuses = ["all", "pending", "approved", "approved_with_conditions", "rejected", "returned", "info_requested", "deferred"];
  const decIcons = { approved: "check", approved_with_conditions: "checkCircle", returned: "undo", info_requested: "info", deferred: "clock", rejected: "xCircle" };
  return modeBanner(res.mode) +
    '<section class="section"><div class="section-head"><h2 class="section-title">New Approval Request</h2></div><form class="panel" id="form-approval">' +
    '<div class="grid-3">' +
      '<label class="field">Title<input name="title" required maxlength="160" placeholder="e.g., Q1 Infrastructure Spend"></label>' +
      '<label class="field">Category<select name="category">' + APPROVAL_CATS.map(c => '<option value="' + esc(c) + '">' + esc(c.replace(/_/g, " ")) + "</option>").join("") + "</select></label>" +
      '<label class="field">Department<select name="department">' + deptOptions("finance") + "</select></label>" +
      '<label class="field">Requester<input name="requester" required maxlength="120" placeholder="Name or department lead"></label>' +
      '<label class="field">Impact or Amount<input name="impact" required maxlength="500" placeholder="e.g., $12,000 one-time"></label>' +
      '<label class="field">Priority<select name="priority"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>' +
    '</div><div class="grid-2 mt-12">' +
      '<label class="field">Justification<textarea name="justification" required rows="2" maxlength="2000" placeholder="Explain why this approval is required."></textarea></label>' +
      '<label class="field">Expiry (optional)<input name="expiresAt" type="datetime-local"></label>' +
    '</div><div class="form-foot"><button type="submit" class="btn">' + icon("plus") + "<span>Queue Approval Request</span></button></div></form></section>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Approval Queue <span class="section-count tabular">(' + rows.length + ')</span></h2></div>' +
    '<div class="seg-bar" role="tablist" aria-label="Filter approvals by status">' +
      statuses.map(s =>
        '<button type="button" role="tab" aria-selected="' + (s === approvalFilter) + '" class="' + (s === approvalFilter ? "active" : "") + '" data-action="approval-filter-set" data-status="' + esc(s) + '">' + esc(s.replace(/_/g, " ")) + "</button>"
      ).join("") +
    '</div><div class="panel pad-list">' + (rows.length ? rows.map(item =>
      '<article class="item"><div class="item-head"><div class="item-title-wrap"><span class="item-title">' + esc(item.title) + "</span></div>" + stateLabel(item.status) + "</div>" +
      '<div class="item-detail">' + esc(item.justification) + "</div>" +
      metaRow([
        esc(item.category.replace(/_/g, " ")),
        esc(item.department.toUpperCase()),
        "Requester: " + esc(item.requester),
        "Impact: " + esc(item.impact),
        '<span class="tabular">v' + esc(item.version) + "</span>",
        'Hash <span class="mono">' + esc(shortHash(item.contentHash)) + "</span>",
        item.expiresAt ? "Expires " + esc(item.expiresAt.slice(0, 16).replace("T", " ")) : ""
      ]) +
      (item.conditions ? '<div class="item-detail"><strong>Conditions:</strong> ' + esc(item.conditions) + "</div>" : "") +
      (item.rationale ? '<div class="item-detail"><strong>Rationale:</strong> ' + esc(item.rationale) + "</div>" : "") +
      '<div class="actions-row">' +
      ["approved", "approved_with_conditions", "returned", "info_requested", "deferred", "rejected"].map(dec =>
        btnHtml(
          dec.replace(/_/g, " "),
          decIcons[dec],
          'data-action="approval-decide" data-item-id="' + esc(item.id) + '" data-hash="' + esc(item.contentHash) + '" data-version="' + esc(item.version) + '" data-title="' + esc(item.title) + '" data-decision="' + esc(dec) + '"',
          dec === "approved" ? "" : dec === "rejected" ? "danger" : "secondary",
          "small"
        )
      ).join("") + "</div></article>"
    ).join("") : emptyState("checkCircle", "No approval requests here", "Queue a new request above or switch the status filter.")) + "</div></section>";
}

async function renderDecisions() {
  const res = await apiJson("/api/ceo/decisions");
  const rows = res.items || [];
  const outIcons = { approved: "check", deferred: "clock", info_requested: "info", delegated: "share", rejected: "xCircle" };
  return modeBanner(res.mode) +
    '<section class="section"><div class="section-head"><h2 class="section-title">New Executive Decision</h2></div><form class="panel" id="form-decision">' +
    '<div class="grid-3">' +
      '<label class="field">Title<input name="title" required maxlength="160" placeholder="Decision title"></label>' +
      '<label class="field">Owner<input name="owner" required maxlength="120" placeholder="Accountable owner"></label>' +
      '<label class="field">Risk level<select name="risk"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>' +
    '</div><div class="grid-2 mt-12">' +
      '<label class="field">Context / Problem<textarea name="context" required rows="2" maxlength="2500"></textarea></label>' +
      '<label class="field">Options<textarea name="options" rows="2" maxlength="1500" placeholder="Option A / Option B"></textarea></label>' +
      '<label class="field">Recommendation<textarea name="recommendation" rows="2" maxlength="1000"></textarea></label>' +
      '<label class="field">Deadline (optional)<input name="deadline" type="date"></label>' +
    '</div><div class="form-foot"><button type="submit" class="btn">' + icon("plus") + "<span>Create Decision Entry</span></button></div></form></section>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Decision Register <span class="section-count tabular">(' + rows.length + ')</span></h2></div><div class="panel pad-list">' +
    (rows.length ? rows.map(item =>
      '<article class="item"><div class="item-head"><div class="item-title-wrap"><span class="item-title">' + esc(item.title) + "</span></div>" + stateLabel(item.status) + "</div>" +
      '<div class="item-detail">' + esc(item.context) + "</div>" +
      (item.options ? '<div class="item-detail"><strong>Options:</strong> ' + esc(item.options) + "</div>" : "") +
      (item.recommendation ? '<div class="item-detail"><strong>Recommendation:</strong> ' + esc(item.recommendation) + "</div>" : "") +
      metaRow([
        "Owner: " + esc(item.owner),
        "Risk: " + esc(item.risk),
        item.delegatedTo ? "Delegated: " + esc(item.delegatedTo.toUpperCase()) : "",
        '<span class="tabular">v' + esc(item.version) + "</span>",
        'Hash <span class="mono">' + esc(shortHash(item.contentHash)) + "</span>"
      ]) +
      (item.rationale ? '<div class="item-detail"><strong>Rationale:</strong> ' + esc(item.rationale) + "</div>" : "") +
      '<div class="actions-row">' +
      ["approved", "deferred", "info_requested", "delegated", "rejected"].map(out =>
        btnHtml(
          out.replace(/_/g, " "),
          outIcons[out],
          'data-action="decision-decide" data-item-id="' + esc(item.id) + '" data-hash="' + esc(item.contentHash) + '" data-version="' + esc(item.version) + '" data-title="' + esc(item.title) + '" data-outcome="' + esc(out) + '"',
          out === "approved" ? "" : out === "rejected" ? "danger" : "secondary",
          "small"
        )
      ).join("") + "</div></article>"
    ).join("") : emptyState("scale", "No decisions recorded", "Log your first executive decision above to start tracking rationale and delegation.")) + "</div></section>";
}

async function renderDirectives() {
  const res = await apiJson("/api/ceo/directives");
  const rows = res.items || [];
  return modeBanner(res.mode) +
    '<section class="section"><div class="section-head"><h2 class="section-title">Draft Executive Directive</h2></div><form class="panel" id="form-directive">' +
    '<div class="grid-3">' +
      '<label class="field">Title<input name="title" required maxlength="160" placeholder="Directive headline"></label>' +
      '<label class="field">Scope<input name="scope" required maxlength="300" placeholder="e.g., Q1 compliance audit"></label>' +
      '<label class="field">Priority<select name="priority"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>' +
    '</div>' +
    '<div class="field-label">Recipient Departments</div>' +
    '<div class="dept-checks">' + DEPTS.map(d => '<label class="check"><input type="checkbox" name="recipients" value="' + esc(d) + '"><span>' + esc(d.toUpperCase()) + "</span></label>").join("") + "</div>" +
    '<div class="grid-2">' +
      '<label class="field">Instructions<textarea name="instructions" required rows="3" maxlength="3000"></textarea></label>' +
      '<label class="field">Deliverables<textarea name="deliverables" rows="3" maxlength="1000"></textarea></label>' +
      '<label class="field">Due date (optional)<input name="dueDate" type="date"></label>' +
    '</div><div class="form-foot"><button type="submit" class="btn">' + icon("file") + "<span>Save Directive Draft</span></button></div></form></section>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Directives Register <span class="section-count tabular">(' + rows.length + ')</span></h2></div><div class="panel pad-list">' +
    (rows.length ? rows.map(item =>
      '<article class="item"><div class="item-head"><div class="item-title-wrap"><span class="item-title">' + esc(item.title) + "</span></div>" + stateLabel(item.status) + "</div>" +
      '<div class="item-detail">' + esc(item.instructions) + "</div>" +
      (item.deliverables ? '<div class="item-detail"><strong>Deliverables:</strong> ' + esc(item.deliverables) + "</div>" : "") +
      metaRow([
        "Recipients: " + esc(item.recipients.map(r => r.toUpperCase()).join(", ")),
        "Scope: " + esc(item.scope),
        "Priority: " + esc(item.priority),
        '<span class="tabular">v' + esc(item.version) + "</span>",
        'Hash <span class="mono">' + esc(shortHash(item.contentHash)) + "</span>"
      ]) +
      '<div class="actions-row">' +
      (item.status === "draft" ? btnHtml("Preview & Bind Hash", "eye", 'data-action="directive-preview" data-item-id="' + esc(item.id) + '"', "secondary", "small") : "") +
      (item.status === "previewed" ? btnHtml("Confirm & Issue", "send", 'data-action="directive-issue" data-item-id="' + esc(item.id) + '" data-hash="' + esc(item.contentHash) + '" data-title="' + esc(item.title) + '" data-recipients="' + esc(item.recipients.join(", ")) + '"', "", "small") : "") +
      (item.status === "issued" ? btnHtml("Close Directive", "checkCircle", 'data-action="directive-close" data-item-id="' + esc(item.id) + '" data-title="' + esc(item.title) + '"', "secondary", "small") : "") +
      "</div></article>"
    ).join("") : emptyState("send", "No directives drafted", "Draft a directive, preview it to bind its hash, then confirm to issue.")) + "</div></section>";
}

async function renderReports() {
  const res = await apiJson("/api/ceo/reports");
  const rows = res.items || [];
  return modeBanner(res.mode) +
    '<section class="section"><div class="section-head"><h2 class="section-title">Submit Report</h2></div><form class="panel" id="form-report">' +
    '<div class="grid-3">' +
      '<label class="field">Title<input name="title" required maxlength="160" placeholder="Monthly Executive Summary"></label>' +
      '<label class="field">Department<select name="department">' + deptOptions("operations") + "</select></label>" +
      '<label class="field">Period<input name="period" required maxlength="60" placeholder="e.g., 2026-12"></label>' +
      '<label class="field">Author<input name="author" required maxlength="120" placeholder="Report author"></label>' +
    '</div><div class="grid-2 mt-12">' +
      '<label class="field">Summary<textarea name="summary" required rows="2" maxlength="1000"></textarea></label>' +
      '<label class="field">Content<textarea name="content" required rows="3" maxlength="10000"></textarea></label>' +
    '</div><div class="form-foot"><button type="submit" class="btn">' + icon("plus") + "<span>Submit Report Version</span></button></div></form></section>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Reports &amp; Review Evidence <span class="section-count tabular">(' + rows.length + ')</span></h2></div><div class="panel pad-list">' +
    (rows.length ? rows.map(r => {
      const gm = r.reviews.find(x => x.reviewer_role === "general_manager" && x.version === r.version && x.contentHash === r.contentHash);
      const wqc = r.reviews.find(x => x.reviewer_role === "work_quality_checker" && x.version === r.version && x.contentHash === r.contentHash);
      return '<article class="item"><div class="item-head"><div class="item-title-wrap"><span class="item-title">' + esc(r.title) + "</span></div>" + stateLabel(r.status) + "</div>" +
        '<div class="item-detail">' + esc(r.summary) + "</div>" +
        metaRow([
          esc(r.department.toUpperCase()),
          esc(r.period),
          "Author: " + esc(r.author),
          '<span class="tabular">v' + esc(r.version) + "</span>",
          'Hash <span class="mono">' + esc(shortHash(r.contentHash)) + "</span>",
          "GM: " + esc(gm ? gm.decision : "missing"),
          "WQC: " + esc(wqc ? wqc.decision : "missing")
        ]) +
        '<div class="actions-row">' +
          btnHtml("Approve Release", "checkCircle", 'data-action="report-disposition" data-item-id="' + esc(r.id) + '" data-hash="' + esc(r.contentHash) + '" data-title="' + esc(r.title) + '" data-disposition="approved_release"', "", "small") +
          btnHtml("Hold", "clock", 'data-action="report-disposition" data-item-id="' + esc(r.id) + '" data-hash="' + esc(r.contentHash) + '" data-title="' + esc(r.title) + '" data-disposition="hold"', "secondary", "small") +
          btnHtml("Request Revision", "undo", 'data-action="report-disposition" data-item-id="' + esc(r.id) + '" data-hash="' + esc(r.contentHash) + '" data-title="' + esc(r.title) + '" data-disposition="request_revision"', "secondary", "small") +
        "</div></article>";
    }).join("") : emptyState("file", "No reports submitted", "Submit a report version above to begin dual-review tracking.")) + "</div></section>";
}

async function renderInbox() {
  const res = await apiJson("/api/ceo/inbox");
  const rows = res.items || [];
  return modeBanner(res.mode) +
    '<section class="section"><div class="section-head"><h2 class="section-title">Record Executive Inbox Item</h2></div><form class="panel" id="form-inbox">' +
    '<div class="grid-3">' +
      '<label class="field">Subject<input name="subject" required maxlength="180"></label>' +
      '<label class="field">Source<input name="source" required maxlength="120" placeholder="Department / Stakeholder"></label>' +
      '<label class="field">Category<input name="category" required maxlength="60" placeholder="escalation / report / request"></label>' +
      '<label class="field">Department<select name="department">' + deptOptions("operations") + "</select></label>" +
      '<label class="field">Priority<select name="priority"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>' +
    '</div><div class="mt-12"><label class="field">Summary<textarea name="summary" required rows="2" maxlength="2000"></textarea></label></div>' +
    '<div class="form-foot"><button type="submit" class="btn">' + icon("plus") + "<span>Add to Executive Inbox</span></button></div></form></section>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Inbox Queue <span class="section-count tabular">(' + rows.length + ')</span></h2></div><div class="panel pad-list">' +
    (rows.length ? rows.map(item =>
      '<article class="item"><div class="item-head"><div class="item-title-wrap">' + (item.pinned ? icon("pin") : "") + '<span class="item-title">' + esc(item.subject) + "</span></div>" +
      stateLabel(item.archived ? "archived" : item.read ? "read" : "unread") + "</div>" +
      '<div class="item-detail">' + esc(item.summary) + "</div>" +
      (item.ceoNote ? '<div class="item-detail"><strong>CEO Note:</strong> ' + esc(item.ceoNote) + "</div>" : "") +
      metaRow([esc(item.source), esc(item.category), esc(item.department.toUpperCase()), esc(item.priority), item.followUpDepartment ? "Follow-up: " + esc(item.followUpDepartment.toUpperCase()) : ""]) +
      '<div class="actions-row">' +
        btnHtml(item.read ? "Mark unread" : "Mark read", item.read ? "mail" : "check", 'data-action="inbox-toggle" data-item-id="' + esc(item.id) + '" data-field="read" data-value="' + (!item.read) + '"', "secondary", "small") +
        btnHtml(item.pinned ? "Unpin" : "Pin", "pin", 'data-action="inbox-toggle" data-item-id="' + esc(item.id) + '" data-field="pinned" data-value="' + (!item.pinned) + '"', "secondary", "small") +
        btnHtml(item.archived ? "Unarchive" : "Archive", "archive", 'data-action="inbox-toggle" data-item-id="' + esc(item.id) + '" data-field="archived" data-value="' + (!item.archived) + '"', "secondary", "small") +
        btnHtml("Note / Follow-up", "note", 'data-action="inbox-note" data-item-id="' + esc(item.id) + '" data-title="' + esc(item.subject) + '"', "secondary", "small") +
      "</div></article>"
    ).join("") : emptyState("inbox", "Executive inbox is empty", "Record incoming executive items above to triage and assign follow-ups.")) + "</div></section>";
}

async function renderRisks() {
  const res = await apiJson("/api/ceo/risks");
  const rows = res.items || [];
  return modeBanner(res.mode) +
    '<section class="section"><div class="section-head"><h2 class="section-title">Register Risk or Incident</h2></div><form class="panel" id="form-risk">' +
    '<div class="grid-3">' +
      '<label class="field">Title<input name="title" required maxlength="160"></label>' +
      '<label class="field">Department<select name="department">' + deptOptions("compliance") + "</select></label>" +
      '<label class="field">Owner<input name="owner" required maxlength="120"></label>' +
      '<label class="field">Severity<select name="severity"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>' +
      '<label class="field">Likelihood<select name="likelihood"><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>' +
    '</div><div class="mt-12"><label class="field">Mitigation Plan<textarea name="mitigation" required rows="2" maxlength="1500"></textarea></label></div>' +
    '<div class="form-foot"><button type="submit" class="btn">' + icon("plus") + "<span>Register Risk</span></button></div></form></section>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Risk Register <span class="section-count tabular">(' + rows.length + ')</span></h2></div><div class="panel pad-list">' +
    (rows.length ? rows.map(r =>
      '<article class="item"><div class="item-head"><div class="item-title-wrap"><span class="item-title">' + esc(r.title) + "</span></div>" + stateLabel(r.status) + "</div>" +
      '<div class="item-detail">' + esc(r.mitigation) + "</div>" +
      (r.resolutionNote ? '<div class="item-detail"><strong>Note:</strong> ' + esc(r.resolutionNote) + "</div>" : "") +
      metaRow([esc(r.department.toUpperCase()), "Severity: " + esc(r.severity), "Likelihood: " + esc(r.likelihood), "Owner: " + esc(r.owner)]) +
      '<div class="actions-row">' +
        btnHtml("Escalate", "alert", 'data-action="risk-transition" data-item-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '" data-status="escalated"', "danger", "small") +
        btnHtml("Mark Mitigating", "sliders", 'data-action="risk-transition" data-item-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '" data-status="mitigating"', "secondary", "small") +
        btnHtml("Resolve", "checkCircle", 'data-action="risk-transition" data-item-id="' + esc(r.id) + '" data-title="' + esc(r.title) + '" data-status="resolved"', "", "small") +
      "</div></article>"
    ).join("") : emptyState("alert", "No risks registered", "Register organizational risks or incidents to track mitigation and resolution.")) + "</div></section>";
}

async function renderLearning() {
  const res = await apiJson("/api/ceo/learning");
  const rows = res.items || [];
  return modeBanner(res.mode) +
    '<section class="section"><div class="section-head"><h2 class="section-title">Propose DIOLE Lesson</h2></div><form class="panel" id="form-learning">' +
    '<div class="grid-3">' +
      '<label class="field">Title<input name="title" required maxlength="160"></label>' +
      '<label class="field">Department<select name="department">' + deptOptions("operations") + "</select></label>" +
      '<label class="field">Provenance<input name="provenance" required maxlength="300" placeholder="Incident ID / Decision ref"></label>' +
    '</div><div class="mt-12"><label class="field">Lesson<textarea name="lesson" required rows="2" maxlength="2000"></textarea></label></div>' +
    '<div class="form-foot"><button type="submit" class="btn">' + icon("plus") + "<span>Propose Lesson</span></button></div></form></section>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Organizational Lessons <span class="section-count tabular">(' + rows.length + ')</span></h2></div><div class="panel pad-list">' +
    (rows.length ? rows.map(l =>
      '<article class="item"><div class="item-head"><div class="item-title-wrap"><span class="item-title">' + esc(l.title) + "</span></div>" + stateLabel(l.status) + "</div>" +
      '<div class="item-detail">' + esc(l.lesson) + "</div>" +
      metaRow([esc(l.department.toUpperCase()), "Provenance: " + esc(l.provenance), "Autonomous policy changes: disabled"]) +
      (l.rationale ? '<div class="item-detail"><strong>CEO rationale:</strong> ' + esc(l.rationale) + "</div>" : "") +
      '<div class="actions-row">' +
        btnHtml("Approve Lesson", "check", 'data-action="learning-decide" data-item-id="' + esc(l.id) + '" data-title="' + esc(l.title) + '" data-status="approved"', "", "small") +
        btnHtml("Reject", "xCircle", 'data-action="learning-decide" data-item-id="' + esc(l.id) + '" data-title="' + esc(l.title) + '" data-status="rejected"', "danger", "small") +
      "</div></article>"
    ).join("") : emptyState("book", "No learning proposals yet", "Propose lessons with provenance for explicit CEO approval.")) + "</div></section>";
}

async function renderMemory() {
  const res = await apiJson("/api/ceo/memory");
  const rows = res.items || [];
  return '<section class="section"><div class="section-head"><h2 class="section-title">Add Private Note</h2></div><form class="panel" id="form-memory">' +
    '<div class="grid-2">' +
      '<label class="field">Title<input name="title" required maxlength="160"></label>' +
      '<label class="field">Provenance<select name="provenance"><option value="user_provided">User provided</option><option value="reviewed">Reviewed</option><option value="inferred">Inferred</option></select></label>' +
    '</div><div class="mt-12"><label class="field">Private Content<textarea name="content" required rows="3" maxlength="4000"></textarea></label></div>' +
    '<div class="form-foot"><button type="submit" class="btn">' + icon("lock") + "<span>Save Private Note</span></button></div></form></section>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Private Memory Records <span class="section-count tabular">(' + rows.length + ')</span></h2></div><div class="panel pad-list">' +
    (rows.length ? rows.map(m =>
      '<article class="item"><div class="item-head"><div class="item-title-wrap">' + icon("lock") + '<span class="item-title">' + esc(m.title) + "</span></div>" +
      stateLabel(m.provenance.replace(/_/g, " ")) + "</div>" +
      '<div class="item-detail">' + esc(m.content) + "</div>" +
      metaRow(["Scope: ceo_private", 'Hash <span class="mono">' + esc(shortHash(m.contentHash)) + "</span>"]) +
      '<div class="actions-row">' + btnHtml("Forget Record", "trash", 'data-action="memory-forget" data-item-id="' + esc(m.id) + '" data-title="' + esc(m.title) + '"', "danger", "small") + "</div></article>"
    ).join("") : emptyState("lock", "No private notes saved", "Store confidential notes strictly isolated inside CEO Private Memory.")) + "</div></section>";
}

async function renderAudit() {
  const qs = new URLSearchParams();
  if (auditFilter.resourceType) qs.set("resourceType", auditFilter.resourceType);
  if (auditFilter.outcome) qs.set("outcome", auditFilter.outcome);
  if (auditFilter.search) qs.set("search", auditFilter.search);
  const res = await apiJson("/api/ceo/audit" + (qs.toString() ? "?" + qs.toString() : ""));
  const rows = res.items || [];
  return modeBanner(res.mode) +
    '<div class="filter-bar">' +
      '<select id="audit-type" aria-label="Filter by resource"><option value="">All resources</option>' +
      ["approval", "decision", "directive", "report", "inbox", "risk", "learning", "private_memory"].map(t =>
        '<option value="' + esc(t) + '"' + (auditFilter.resourceType === t ? " selected" : "") + ">" + esc(t.replace(/_/g, " ")) + "</option>"
      ).join("") + "</select>" +
      '<select id="audit-outcome" aria-label="Filter by outcome"><option value="">All outcomes</option>' +
      ["allowed", "blocked", "replayed"].map(o =>
        '<option value="' + esc(o) + '"' + (auditFilter.outcome === o ? " selected" : "") + ">" + esc(o) + "</option>"
      ).join("") + "</select>" +
      '<input type="search" id="audit-search" placeholder="Search action, ID, hash, reason…" value="' + esc(auditFilter.search) + '">' +
      btnHtml("Apply", "search", 'data-action="audit-apply"', "secondary", "small") +
    "</div>" +
    '<section class="section"><div class="section-head"><h2 class="section-title">Audit Timeline <span class="section-count tabular">(' + rows.length + ')</span></h2>' +
      '<div class="toolbar">' +
        btnHtml("Verify Chain", "link", 'data-action="audit-verify"', "secondary", "small") +
        btnHtml("Export JSON", "download", 'data-action="audit-export"', "secondary", "small") +
      '</div></div><div id="audit-chain-banner"></div><div class="panel pad-list">' +
    (rows.length ? rows.map(ev =>
      '<article class="item"><div class="item-head"><div class="item-title-wrap"><span class="item-title">' + esc(ev.action) + "</span></div>" + stateLabel(ev.outcome) + "</div>" +
      '<div class="item-detail">' + esc(ev.reason) + "</div>" +
      metaRow([
        '<span class="tabular">' + esc(ev.timestamp) + "</span>",
        "Actor: " + esc(ev.actor),
        esc(ev.resourceType) + ":" + esc(String(ev.resourceId).slice(0, 8)),
        'Req <span class="mono">' + esc(String(ev.requestId).slice(0, 10)) + "</span>",
        ev.entryHash ? 'Chain <span class="mono">' + esc(shortHash(ev.entryHash)) + "</span>" : ""
      ]) + "</article>"
    ).join("") : emptyState("history", "No audit events recorded", "Every action, blocked attempt, and duplicate replay will be chained here.")) + "</div></section>";
}

async function loadPage(force = false) {
  if (isLocked) return;
  const generation = ++loadGeneration;
  const m = modules.find(x => x.id === current) || modules[0];
  $("crumbCurrent").textContent = m.label;
  $("view").innerHTML =
    '<div class="heading"><div class="heading-copy"><h1>' + esc(m.name) + '</h1></div></div>' +
    '<div class="grid"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>';

  try {
    let content = "";
    let sourceLabel = "Governed Executive Workspace";

    if (current === "overview") {
      const state = await apiJson("/api/ceo/state");
      const c = state.counts || {};
      showConnection(state.mode !== "local_governed_workspace", state.mode === "local_governed_workspace" ? "Local queue · MCP offline" : "Executive services connected");
      sourceLabel = state.mode === "local_governed_workspace" ? "Local governed queue" : "Authoritative MCP";
      const cards = [
        ["Pending approvals", c.pendingApprovals ?? 0, "approvals", "checkCircle"],
        ["Open decisions", c.openDecisions ?? 0, "decisions", "scale"],
        ["Draft directives", c.draftDirectives ?? 0, "directives", "file"],
        ["Issued directives", c.issuedDirectives ?? 0, "directives", "send"],
        ["Pending reports", c.pendingReports ?? 0, "reports", "file"],
        ["Unread inbox", c.unreadInbox ?? 0, "inbox", "inbox"],
        ["Open risks", c.openRisks ?? 0, "risks", "alert"],
        ["Audit events", c.auditEvents ?? 0, "audit", "history"]
      ];
      content = modeBanner(state.mode) +
        '<div class="grid">' + cards.map(([k, v, tab, ico]) =>
          '<button type="button" class="metric-card" data-id="' + esc(tab) + '">' +
            '<div class="metric-top"><span class="metric-label">' + esc(k) + '</span>' + icon(ico, "ico metric-icon") + "</div>" +
            '<div class="metric-val">' + esc(v) + "</div>" +
          "</button>"
        ).join("") + "</div>" +
        '<section class="section"><div class="section-head"><h2 class="section-title">Quick CEO Actions</h2></div><div class="panel"><div class="toolbar">' +
          btnHtml("Handle Approvals", "checkCircle", 'data-id="approvals"', "") +
          btnHtml("New Decision", "scale", 'data-id="decisions"', "secondary") +
          btnHtml("Draft Directive", "send", 'data-id="directives"', "secondary") +
          btnHtml("Review Reports", "file", 'data-id="reports"', "secondary") +
          btnHtml("Register Risk", "alert", 'data-id="risks"', "secondary") +
          btnHtml("Private Memory", "lock", 'data-id="memory"', "secondary") +
          btnHtml("Security Posture", "shield", 'data-id="settings"', "secondary") +
        "</div></div></section>" +
        '<div class="grid-2">' +
          records("Pending Approvals", (state.approvals || []).filter(x => x.status === "pending")) +
          records("Open Decisions", (state.decisions || []).filter(x => x.status === "open")) +
        "</div>";
    } else if (current === "approvals") {
      content = await renderApprovals();
    } else if (current === "decisions") {
      content = await renderDecisions();
    } else if (current === "directives") {
      content = await renderDirectives();
    } else if (current === "reports") {
      content = await renderReports();
    } else if (current === "inbox") {
      content = await renderInbox();
    } else if (current === "risks") {
      content = await renderRisks();
    } else if (current === "diole") {
      content = await renderLearning();
    } else if (current === "memory") {
      content = await renderMemory();
    } else if (current === "audit") {
      content = await renderAudit();
    } else if (current === "documents") {
      const response = await apiJson("/api/ceo/reports");
      approvedReports = (response.items || []).filter(r => r.status === "approved");
      content =
        '<div class="panel"><div class="section-head"><h2 class="section-title">Approved Documents</h2>' +
        btnHtml("Print / Save PDF", "printer", 'data-action="print-page"', "secondary", "small") +
        '</div></div>' +
        '<section class="section"><div class="section-head"><h2 class="section-title">Approved Reports <span class="section-count tabular">(' + approvedReports.length + ')</span></h2></div><div class="panel pad-list">' +
        (approvedReports.length ? approvedReports.map((r) =>
          '<article class="doc-row"><div><div class="doc-title">' + esc(r.title) + '</div><div class="doc-meta">' + esc(r.department.toUpperCase()) + " · " + esc(r.period) + "</div></div>" +
          '<div class="inline-wrap">' + stateLabel("approved") + btnHtml("Print", "printer", 'data-action="print-page"', "secondary", "small") + "</div></article>"
        ).join("") : emptyState("folder", "No approved reports")) + "</div></section>";
    } else if (current === "email-handling") {
      const p = await apiJson("/api/email-policy");
      showConnection(true, "Local policy active");
      sourceLabel = "Policy v" + (p.policyVersion || "1.0.0");
      const aliases = Object.entries(p.departments || {});
      const slas = Object.entries(p.slaFirstResponseMinutes || {});
      content =
        '<section class="section"><div class="section-head"><h2 class="section-title">Department Identities</h2></div><div class="grid">' +
          aliases.map(([, v]) => '<div class="metric-card"><div class="metric-label">' + esc(v.name) + '</div><div class="metric-val compact">' + esc(v.alias) + '</div></div>').join("") +
        "</div></section>" +
        '<section class="section"><div class="section-head"><h2 class="section-title">First-Response Service Targets</h2></div><div class="grid">' +
          slas.map(([key, value]) => '<div class="metric-card"><div class="metric-label">' + esc(key.toUpperCase()) + '</div><div class="metric-val">' +
            (value < 60 ? esc(value) + "m" : value === 60 ? "1h" : value === 240 ? "4h" : "24h") + "</div></div>").join("") +
        "</div></section>" +
        '<section class="section"><div class="section-head"><h2 class="section-title">Inbound Triage Assessment</h2></div><div class="panel">' +
          '<div class="grid-2"><label class="field">Department<select id="eh-department">' + aliases.map(([k, v]) => '<option value="' + esc(k) + '">' + esc(v.name) + "</option>").join("") + "</select></label>" +
          '<label class="field">Priority<select id="eh-priority"><option value="critical">Critical</option><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label></div>' +
          '<div class="grid mt-12">' +
            '<label class="check"><input type="checkbox" id="eh-legal"><span>Legal threat</span></label><label class="check"><input type="checkbox" id="eh-regulatory"><span>Regulatory concern</span></label>' +
            '<label class="check"><input type="checkbox" id="eh-privacy"><span>Data privacy risk</span></label><label class="check"><input type="checkbox" id="eh-reputation"><span>Reputational risk</span></label>' +
            '<label class="check"><input type="checkbox" id="eh-executive"><span>Executive involvement</span></label><label class="check"><input type="checkbox" id="eh-fraud"><span>Fraud indicator</span></label>' +
            '<label class="check"><input type="checkbox" id="eh-authenticity"><span>Authenticity concern</span></label></div>' +
          '<div class="form-foot">' + btnHtml("Assess Routing", "sliders", 'data-action="email-assess"', "") + "</div>" +
          '<pre id="eh-assessment-result" class="data-pre" aria-live="polite">Assessment result will appear here.</pre></div></section>' +
        '<section class="section"><div class="section-head"><h2 class="section-title">Employment Verification Controls</h2></div><div class="panel">' +
          '<div class="grid-3">' +
            '<label class="check"><input type="checkbox" id="ev-requester"><span>Requester verified</span></label><label class="check"><input type="checkbox" id="ev-purpose"><span>Purpose verified</span></label>' +
            '<label class="check"><input type="checkbox" id="ev-consent"><span>Employee consent</span></label><label class="check"><input type="checkbox" id="ev-legal"><span>Legal requirement</span></label>' +
            '<label class="field">Authenticity<select id="ev-auth"><option value="verified">Verified</option><option value="uncertain">Uncertain</option><option value="failed">Failed</option></select></label>' +
            '<label class="field">Integrity<select id="ev-integrity"><option value="clear">Clear</option><option value="suspicious">Suspicious</option><option value="failed">Failed</option></select></label></div>' +
          '<div class="grid mt-12">' +
            '<label class="check"><input type="checkbox" id="ev-name" checked><span>Employee name</span></label><label class="check"><input type="checkbox" id="ev-start" checked><span>Start date</span></label>' +
            '<label class="check"><input type="checkbox" id="ev-status" checked><span>Employment status</span></label><label class="check"><input type="checkbox" id="ev-salary"><span>Salary (prohibited)</span></label></div>' +
          '<div class="form-foot">' + btnHtml("Evaluate Controls", "shield", 'data-action="email-verify"', "") + "</div>" +
          '<pre id="ev-assessment-result" class="data-pre" aria-live="polite">No disclosure decision has been made.</pre></div></section>';
    } else if (current === "settings") {
      const [status, sec] = await Promise.all([
        apiJson("/api/readiness").catch(() => ({ ok: false, mcp: "credentials_unavailable", database: "unknown" })),
        apiJson("/api/ceo/security").catch(() => ({ controls: [], auditChain: { valid: true, count: 0, headHash: "" } }))
      ]);
      showConnection(Boolean(status.ok), status.ok ? "All services ready" : "MCP readiness pending");
      const chain = sec.auditChain || { valid: true, count: 0, headHash: "" };
      content =
        '<div class="grid">' +
          '<div class="metric-card"><div class="metric-top"><span class="metric-label">CEO Actions API</span>' + icon("checkCircle", "ico metric-icon") + '</div><div class="metric-val compact">Active</div></div>' +
          '<div class="metric-card"><div class="metric-top"><span class="metric-label">Audit Chain</span>' + icon("link", "ico metric-icon") + '</div><div class="metric-val compact">' + (chain.valid ? "Verified" : "Check required") + '</div></div>' +
          '<div class="metric-card"><div class="metric-top"><span class="metric-label">MCP Service</span>' + icon("layers", "ico metric-icon") + '</div><div class="metric-val compact">' + esc(status.mcp || "Unavailable") + '</div></div>' +
          '<div class="metric-card"><div class="metric-top"><span class="metric-label">Browser Storage</span>' + icon("lock", "ico metric-icon") + '</div><div class="metric-val compact">Disabled</div></div>' +
        "</div>" +
        '<section class="section"><div class="section-head"><h2 class="section-title">Active Security Controls</h2>' +
          btnHtml("Re-verify Chain", "link", 'data-action="settings-verify"', "secondary", "small") +
        '</div><div class="panel flush"><div class="table-wrap"><table class="gov-table"><thead><tr><th>Control</th><th>Status</th></tr></thead><tbody>' +
          (sec.controls || []).map(ctrl =>
            '<tr><td>' + esc(ctrl.label) + '</td><td>' + stateLabel(ctrl.status) + "</td></tr>"
          ).join("") +
        "</tbody></table></div></div></section>";
    } else if (m.uri) {
      const response = await apiJson("/api/resource?uri=" + encodeURIComponent(m.uri));
      showConnection(true, "Executive information updated");
      sourceLabel = m.uri;
      content = records(m.name, response.resource?.[0]?.data || [], true);
    } else if (m.dataKey) {
      const response = await apiJson("/api/overview");
      showConnection(true, "Executive services connected");
      content = records(m.name, response.dashboard?.data?.[m.dataKey] || [], true);
    } else if (current === "ai") {
      const result = await apiJson("/api/tools");
      showConnection(true, "Tool registry loaded");
      content = records("Registered MCP Tools", result.tools?.tools || result.tools || [], true);
    } else if (current === "email-review") {
      const [queue, playground] = await Promise.all([apiJson("/api/email-review/review-queue"), apiJson("/api/email-review/ai-playground")]);
      showConnection(queue.ready !== false, "Email review connected");
      content = records("Pending Email Decisions", queue.cases || [], true) +
        '<div class="notice mt-12">' + icon("info") + '<div class="notice-body">AI evaluation is ' + (playground.configured ? "available (advisory only)" : "disabled") + ".</div></div>";
    }

    if (generation !== loadGeneration) return;
    $("view").innerHTML =
      '<div class="heading"><div class="heading-copy"><h1>' + esc(m.name) + '</h1></div></div>' + content;
  } catch (e) {
    if (generation !== loadGeneration) return;
    showConnection(false, "Service unavailable");
    $("view").innerHTML =
      '<div class="heading"><div class="heading-copy"><h1>' + esc(m.name) +
      '</h1></div>' + btnHtml("Retry", "refresh", 'data-action="retry"', "secondary", "small") + "</div>" +
      '<div class="notice error">' + icon("alert") + '<div class="notice-body"><strong>Service unavailable.</strong> ' + esc(e instanceof Error ? e.message : "Could not load this module right now.") + "</div></div>";
  }
}

document.addEventListener("submit", async event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  const fd = new FormData(form);
  try {
    if (form.id === "form-approval") {
      await apiJson("/api/ceo/approvals", {
        method: "POST",
        body: {
          title: fd.get("title"),
          category: fd.get("category"),
          department: fd.get("department"),
          requester: fd.get("requester"),
          impact: fd.get("impact"),
          priority: fd.get("priority"),
          justification: fd.get("justification"),
          expiresAt: fd.get("expiresAt") ? new Date(String(fd.get("expiresAt"))).toISOString() : "",
          idempotencyKey: makeKey("appr")
        }
      });
      showToast("Approval request queued with SHA-256 hash.", "checkCircle");
    } else if (form.id === "form-decision") {
      await apiJson("/api/ceo/decisions", {
        method: "POST",
        body: {
          title: fd.get("title"),
          owner: fd.get("owner"),
          risk: fd.get("risk"),
          context: fd.get("context"),
          options: fd.get("options"),
          recommendation: fd.get("recommendation"),
          deadline: fd.get("deadline"),
          idempotencyKey: makeKey("dec")
        }
      });
      showToast("Decision entry added to register.", "checkCircle");
    } else if (form.id === "form-directive") {
      const recipients = fd.getAll("recipients");
      await apiJson("/api/ceo/directives", {
        method: "POST",
        body: {
          title: fd.get("title"),
          scope: fd.get("scope"),
          priority: fd.get("priority"),
          recipients,
          instructions: fd.get("instructions"),
          deliverables: fd.get("deliverables"),
          dueDate: fd.get("dueDate"),
          idempotencyKey: makeKey("dir")
        }
      });
      showToast("Directive draft saved. Preview before issuing.", "checkCircle");
    } else if (form.id === "form-report") {
      await apiJson("/api/ceo/reports", {
        method: "POST",
        body: {
          title: fd.get("title"),
          department: fd.get("department"),
          period: fd.get("period"),
          author: fd.get("author"),
          summary: fd.get("summary"),
          content: fd.get("content")
        }
      });
      showToast("Report submitted awaiting GM and WQC dual review.", "checkCircle");
    } else if (form.id === "form-inbox") {
      await apiJson("/api/ceo/inbox", {
        method: "POST",
        body: {
          subject: fd.get("subject"),
          source: fd.get("source"),
          category: fd.get("category"),
          department: fd.get("department"),
          priority: fd.get("priority"),
          summary: fd.get("summary")
        }
      });
      showToast("Inbox item recorded.", "checkCircle");
    } else if (form.id === "form-risk") {
      await apiJson("/api/ceo/risks", {
        method: "POST",
        body: {
          title: fd.get("title"),
          department: fd.get("department"),
          owner: fd.get("owner"),
          severity: fd.get("severity"),
          likelihood: fd.get("likelihood"),
          mitigation: fd.get("mitigation")
        }
      });
      showToast("Risk registered.", "checkCircle");
    } else if (form.id === "form-learning") {
      await apiJson("/api/ceo/learning", {
        method: "POST",
        body: {
          title: fd.get("title"),
          department: fd.get("department"),
          provenance: fd.get("provenance"),
          lesson: fd.get("lesson")
        }
      });
      showToast("Lesson proposed for CEO approval.", "checkCircle");
    } else if (form.id === "form-memory") {
      await apiJson("/api/ceo/memory", {
        method: "POST",
        body: {
          title: fd.get("title"),
          provenance: fd.get("provenance"),
          content: fd.get("content")
        }
      });
      showToast("Private memory note saved (isolated from overview and audit).", "lock");
    } else {
      return;
    }
    await loadPage(true);
  } catch (err) {
    showToast(err instanceof Error ? err.message : "Could not save record.", "alert");
  }
});

document.addEventListener("input", event => {
  const input = event.target.closest("[data-filter-input]");
  if (!input) return;
  const section = input.closest("[data-record-section]");
  if (!section) return;
  const query = input.value.trim().toLowerCase();
  section.querySelectorAll(".item[data-search]").forEach(item => {
    item.hidden = Boolean(query) && !item.dataset.search.includes(query);
  });
});

document.addEventListener("click", async event => {
  const navBtn = event.target.closest("[data-id]");
  if (navBtn) { select(navBtn.dataset.id); return; }
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;

  try {
    if (action === "unlock-workspace") { isLocked = false; renderNav(); await loadPage(true); return; }
    if (action === "retry") { await loadPage(true); return; }
    if (action === "print-page") { window.print(); return; }
    if (action === "download-report") { await downloadReport(Number(target.dataset.index), target.dataset.format); return; }
    if (action === "approval-filter-set") { approvalFilter = target.dataset.status || "all"; await loadPage(true); return; }
    if (action === "audit-apply") {
      auditFilter = {
        resourceType: $("audit-type")?.value || "",
        outcome: $("audit-outcome")?.value || "",
        search: $("audit-search")?.value || ""
      };
      await loadPage(true);
      return;
    }
    if (action === "audit-verify" || action === "settings-verify") {
      const check = await apiJson("/api/ceo/audit/verify");
      const banner = $("audit-chain-banner");
      const msg = check.valid
        ? "Audit hash chain verified across " + check.count + " events (head " + shortHash(check.headHash) + ")."
        : "Audit chain mismatch detected at entry " + check.brokenAtId + ".";
      if (banner) {
        banner.innerHTML = '<div class="notice ' + (check.valid ? "good" : "error") + '">' + icon(check.valid ? "checkCircle" : "alert") + '<div class="notice-body">' + esc(msg) + "</div></div>";
      }
      showToast(msg, check.valid ? "checkCircle" : "alert");
      if (action === "settings-verify") await loadPage(true);
      return;
    }
    if (action === "audit-export") {
      const res = await apiJson("/api/ceo/audit");
      triggerBlobDownload(JSON.stringify({ exportedAt: new Date().toISOString(), events: res.items || [] }, null, 2), "application/json", "ceo-audit-export.json");
      showToast("Redacted audit timeline exported.", "download");
      return;
    }
    if (action === "email-assess") {
      const out = $("eh-assessment-result");
      out.textContent = "Assessing…";
      const result = await apiJson("/api/email-policy/assess-inbound", {
        method: "POST",
        body: {
          department: $("eh-department").value,
          priority: $("eh-priority").value,
          legalThreat: $("eh-legal").checked,
          regulatoryConcern: $("eh-regulatory").checked,
          privacyRisk: $("eh-privacy").checked,
          reputationalRisk: $("eh-reputation").checked,
          executiveInvolvement: $("eh-executive").checked,
          fraudIndicator: $("eh-fraud").checked,
          authenticityConcern: $("eh-authenticity").checked
        }
      });
      out.textContent = JSON.stringify(result, null, 2);
      return;
    }
    if (action === "email-verify") {
      const out = $("ev-assessment-result");
      const requestedFields = [];
      if ($("ev-name").checked) requestedFields.push("employee_name");
      if ($("ev-start").checked) requestedFields.push("employment_start_date");
      if ($("ev-status").checked) requestedFields.push("employment_status");
      if ($("ev-salary").checked) requestedFields.push("salary");
      out.textContent = "Evaluating…";
      const result = await apiJson("/api/email-policy/evaluate", {
        method: "POST",
        body: {
          requesterIdentityVerified: $("ev-requester").checked,
          purposeVerified: $("ev-purpose").checked,
          employeeConsentValid: $("ev-consent").checked,
          legallyRequired: $("ev-legal").checked,
          authenticity: $("ev-auth").value,
          integrity: $("ev-integrity").value,
          requestedFields
        }
      });
      out.textContent = JSON.stringify(result, null, 2);
      return;
    }
    if (action === "approval-decide") {
      const { itemId, hash, version, title, decision } = target.dataset;
      const key = makeKey("appr-dec");
      openConfirmModal({
        title: "Confirm Approval: " + decision.replace(/_/g, " "),
        desc: "This action is bound to the exact content hash and recorded in the audit chain.",
        meta: [["Request", title], ["Target ID", itemId], ["Version", "v" + version], ["SHA-256", hash], ["Idempotency Key", key]],
        fieldsHtml:
          (decision === "approved_with_conditions" ? '<label class="field">Conditions (required)<textarea id="m-conditions" rows="2" required></textarea></label>' : "") +
          '<label class="field">Rationale' + (decision === "approved" ? " (optional)" : " (required)") + '<textarea id="m-rationale" rows="2"></textarea></label>',
        confirmLabel: "Confirm " + decision.replace(/_/g, " "),
        confirmIcon: decision === "rejected" ? "xCircle" : "check",
        onConfirm: async () => {
          await apiJson("/api/ceo/approvals/" + encodeURIComponent(itemId) + "/decide", {
            method: "POST",
            body: {
              decision,
              expectedHash: hash,
              expectedVersion: Number(version),
              conditions: $("m-conditions")?.value || "",
              rationale: $("m-rationale")?.value || "",
              confirmed: true,
              idempotencyKey: key
            }
          });
          showToast("Approval decision recorded: " + decision.replace(/_/g, " "), "checkCircle");
        }
      });
      return;
    }
    if (action === "decision-decide") {
      const { itemId, hash, version, title, outcome } = target.dataset;
      const key = makeKey("dec-out");
      openConfirmModal({
        title: "Record Decision: " + outcome.replace(/_/g, " "),
        desc: "Explicit CEO confirmation bound to the exact decision content hash.",
        meta: [["Decision", title], ["Version", "v" + version], ["SHA-256", hash], ["Idempotency Key", key]],
        fieldsHtml:
          (outcome === "delegated" ? '<label class="field">Delegate to department<select id="m-dept">' + deptOptions("operations") + "</select></label>" : "") +
          '<label class="field">Rationale' + (outcome === "approved" ? " (optional)" : " (required)") + '<textarea id="m-rationale" rows="2"></textarea></label>' +
          '<label class="field">Conditions (optional)<textarea id="m-conditions" rows="2"></textarea></label>',
        confirmLabel: "Record " + outcome.replace(/_/g, " "),
        confirmIcon: outcome === "rejected" ? "xCircle" : "check",
        onConfirm: async () => {
          await apiJson("/api/ceo/decisions/" + encodeURIComponent(itemId) + "/decide", {
            method: "POST",
            body: {
              outcome,
              expectedHash: hash,
              delegatedTo: $("m-dept")?.value || undefined,
              rationale: $("m-rationale")?.value || "",
              conditions: $("m-conditions")?.value || "",
              confirmed: true,
              idempotencyKey: key
            }
          });
          showToast("Decision updated: " + outcome.replace(/_/g, " "), "checkCircle");
        }
      });
      return;
    }
    if (action === "directive-preview") {
      await apiJson("/api/ceo/directives/" + encodeURIComponent(target.dataset.itemId) + "/preview", { method: "POST", body: {} });
      showToast("Directive preview generated and hash bound.", "eye");
      await loadPage(true);
      return;
    }
    if (action === "directive-issue") {
      const { itemId, hash, title, recipients } = target.dataset;
      const key = makeKey("dir-iss");
      openConfirmModal({
        title: "Confirm & Issue Directive",
        desc: "Verify recipients and exact hash before issuing.",
        meta: [["Directive", title], ["Recipients", recipients], ["SHA-256", hash], ["Idempotency Key", key]],
        confirmLabel: "Issue Directive",
        confirmIcon: "send",
        onConfirm: async () => {
          await apiJson("/api/ceo/directives/" + encodeURIComponent(itemId) + "/issue", {
            method: "POST",
            body: { expectedHash: hash, confirmed: true, idempotencyKey: key }
          });
          showToast("Directive issued and logged.", "send");
        }
      });
      return;
    }
    if (action === "directive-close") {
      const { itemId, title } = target.dataset;
      openConfirmModal({
        title: "Close Directive",
        desc: "Record closure evidence for this issued directive.",
        meta: [["Directive", title]],
        fieldsHtml: '<label class="field">Closure note (required)<textarea id="m-rationale" rows="2"></textarea></label>',
        confirmLabel: "Close Directive",
        confirmIcon: "checkCircle",
        onConfirm: async () => {
          await apiJson("/api/ceo/directives/" + encodeURIComponent(itemId) + "/close", {
            method: "POST",
            body: { rationale: $("m-rationale")?.value || "" }
          });
          showToast("Directive closed.", "checkCircle");
        }
      });
      return;
    }
    if (action === "report-disposition") {
      const { itemId, hash, title, disposition } = target.dataset;
      openConfirmModal({
        title: "Report Disposition: " + disposition.replace(/_/g, " "),
        desc: "Release approval is blocked server-side without version-bound GM and WQC dual approval.",
        meta: [["Report", title], ["SHA-256", hash]],
        fieldsHtml: '<label class="field">Note<textarea id="m-note" rows="2"></textarea></label>',
        confirmLabel: "Submit Disposition",
        confirmIcon: "check",
        onConfirm: async () => {
          await apiJson("/api/ceo/reports/" + encodeURIComponent(itemId) + "/disposition", {
            method: "POST",
            body: { disposition, expectedHash: hash, note: $("m-note")?.value || "" }
          });
          showToast("Report disposition updated.", "checkCircle");
        }
      });
      return;
    }
    if (action === "inbox-toggle") {
      const body = {};
      body[target.dataset.field] = target.dataset.value === "true";
      await apiJson("/api/ceo/inbox/" + encodeURIComponent(target.dataset.itemId) + "/triage", { method: "POST", body });
      await loadPage(true);
      return;
    }
    if (action === "inbox-note") {
      openConfirmModal({
        title: "Annotate Inbox Item",
        desc: "Add a CEO note and optional follow-up department or deadline.",
        meta: [["Item", target.dataset.title]],
        fieldsHtml:
          '<label class="field">CEO Note<textarea id="m-note" rows="2"></textarea></label>' +
          '<label class="field">Follow-up Department<select id="m-dept"><option value="">None</option>' + deptOptions("") + "</select></label>" +
          '<label class="field">Due Date<input id="m-due" type="date"></label>',
        confirmLabel: "Save Note",
        confirmIcon: "note",
        onConfirm: async () => {
          await apiJson("/api/ceo/inbox/" + encodeURIComponent(target.dataset.itemId) + "/triage", {
            method: "POST",
            body: { ceoNote: $("m-note")?.value || "", followUpDepartment: $("m-dept")?.value || "", dueDate: $("m-due")?.value || "" }
          });
          showToast("Inbox item updated.", "checkCircle");
        }
      });
      return;
    }
    if (action === "risk-transition") {
      openConfirmModal({
        title: "Update Risk Status: " + target.dataset.status,
        desc: "Record mitigation, escalation, or resolution evidence.",
        meta: [["Risk", target.dataset.title]],
        fieldsHtml: '<label class="field">Note<textarea id="m-note" rows="2"></textarea></label>',
        confirmLabel: "Update Risk",
        confirmIcon: "check",
        onConfirm: async () => {
          await apiJson("/api/ceo/risks/" + encodeURIComponent(target.dataset.itemId) + "/transition", {
            method: "POST",
            body: { status: target.dataset.status, note: $("m-note")?.value || "" }
          });
          showToast("Risk updated.", "checkCircle");
        }
      });
      return;
    }
    if (action === "learning-decide") {
      openConfirmModal({
        title: "DIOLE Lesson: " + target.dataset.status,
        desc: "Approved lessons are recorded for review only; no autonomous policy changes occur.",
        meta: [["Lesson", target.dataset.title]],
        fieldsHtml: '<label class="field">Rationale (required)<textarea id="m-rationale" rows="2"></textarea></label>',
        confirmLabel: "Confirm",
        confirmIcon: target.dataset.status === "rejected" ? "xCircle" : "check",
        onConfirm: async () => {
          await apiJson("/api/ceo/learning/" + encodeURIComponent(target.dataset.itemId) + "/decide", {
            method: "POST",
            body: { status: target.dataset.status, rationale: $("m-rationale")?.value || "" }
          });
          showToast("Lesson status updated.", "checkCircle");
        }
      });
      return;
    }
    if (action === "memory-forget") {
      openConfirmModal({
        title: "Forget Private Memory Record",
        desc: "Permanently remove this CEO-private record from memory.",
        meta: [["Note", target.dataset.title]],
        confirmLabel: "Forget Record",
        confirmIcon: "trash",
        onConfirm: async () => {
          await apiJson("/api/ceo/memory/" + encodeURIComponent(target.dataset.itemId) + "/forget", { method: "POST", body: {} });
          showToast("Private memory record removed.", "trash");
        }
      });
    }
  } catch (err) {
    showToast(err instanceof Error ? err.message : "Action failed.", "alert");
  }
});

$("refresh").addEventListener("click", () => loadPage(true));
$("topLock").addEventListener("click", lockWorkspace);
$("lockBtn").addEventListener("click", lockWorkspace);
$("modalCancel").addEventListener("click", closeConfirmModal);
$("modalCloseX").addEventListener("click", closeConfirmModal);
$("modalConfirm").addEventListener("click", executeModalConfirm);
$("mobileToggle").addEventListener("click", () => setDrawerOpen(!$("sidebar").classList.contains("open")));
$("drawerClose").addEventListener("click", () => setDrawerOpen(false));
$("drawerBackdrop").addEventListener("click", () => setDrawerOpen(false));
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeConfirmModal();
    setDrawerOpen(false);
  }
});

hydrateStaticChrome();
renderNav();
loadPage();
</script>
</body>
</html>`;
