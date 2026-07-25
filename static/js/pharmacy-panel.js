/**
 * GrandRX Pharmacy — Platform Settings replacement panel.
 *
 * Design:  matches the host CRM's --ui-* CSS variable design system exactly.
 * Layout:  single unified panel (one header, one tab bar, one body).
 * Injection: hides the entire .aax-settings-page-redesign, inserts this panel
 *            in its place as an identical-looking sibling.
 */
(function () {
  'use strict';

  var PID    = 'rx-ph-panel';
  var STID   = 'rx-ph-style';
  var API    = '/api/admin/pharmacy';
  var busy   = false;
  var tries  = 0;

  /* ── State ────────────────────────────────────────────────────────────── */
  var S = {
    tab:        'products',
    loading:    true,
    error:      null,
    products:   [],
    categories: [],
    discounts:  [],
    settings:   {},
    selProd:    null,
    addProd:    false,
    filterCat:  '',
    filterQ:    '',
    filterSt:   'all',
    selCat:     null,
    addCat:     false,
    selDisc:    null,
    addDisc:    false,
  };

  /* ── Auth ─────────────────────────────────────────────────────────────── */
  function tok() { return localStorage.getItem('chainiq_admin_token') || ''; }
  function hdrs() { var h={'Content-Type':'application/json'}; var t=tok(); if(t)h['Authorization']='Bearer '+t; return h; }
  function req(m,u,b){
    var o={method:m,headers:hdrs()};
    if(b!==undefined)o.body=JSON.stringify(b);
    return fetch(u,o).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error((d.error&&d.error.message)||'HTTP '+r.status);return d;});});
  }
  var GET=function(u){return req('GET',u);};
  var POST=function(u,b){return req('POST',u,b);};
  var PATCH=function(u,b){return req('PATCH',u,b);};
  var PUT=function(u,b){return req('PUT',u,b);};
  var DEL=function(u){return req('DELETE',u);};

  /* ── Utils ────────────────────────────────────────────────────────────── */
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
  function sym(){return S.settings.currencySymbol||'£';}
  function fmt(p){return sym()+(Number(p||0)/100).toFixed(2);}
  function toP(v){return Math.round(parseFloat(v||0)*100);}

  var EMOJIS=['💊','🌿','📋','🧴','🩺','👶','💉','🍋','☀️','🐟','🦠','🧪','🩹','❤️','🧬','💆','🧘','⚖️','💪','🫀'];

  /* ── Toast ────────────────────────────────────────────────────────────── */
  var toastT=null;
  function toast(msg,type){
    var p=document.getElementById(PID);if(!p)return;
    var ex=p.querySelector('.rx-toast');if(ex)ex.remove();
    var el=document.createElement('div');el.className='rx-toast rx-toast-'+(type||'ok');el.textContent=msg;
    document.body.appendChild(el);
    clearTimeout(toastT);toastT=setTimeout(function(){if(el.parentNode)el.remove();},3000);
  }

  /* ── Data ─────────────────────────────────────────────────────────────── */
  function loadAll(){
    S.loading=true;S.error=null;render();
    return Promise.all([GET(API+'/products'),GET(API+'/categories'),GET(API+'/discounts'),GET(API+'/settings')])
      .then(function(rs){
        S.products=rs[0].products||[];S.categories=rs[1].categories||[];
        S.discounts=rs[2].discounts||[];S.settings=rs[3].settings||{};
        S.loading=false;render();
      }).catch(function(e){S.loading=false;S.error=e.message;render();});
  }
  function reloadP(){return GET(API+'/products').then(function(d){S.products=d.products||[];render();});}
  function reloadC(){return GET(API+'/categories').then(function(d){S.categories=d.categories||[];render();});}
  function reloadD(){return GET(API+'/discounts').then(function(d){S.discounts=d.discounts||[];render();});}

  /* ── Permanent global hide for compiled card-brand section ──────────── */
  (function(){
    var sid='rx-card-hide';
    if(document.getElementById(sid))return;
    var s=document.createElement('style');s.id=sid;
    // Target the card-brand-name subsection and its preview component
    // wherever they appear in the compiled React settings bundle.
    s.textContent=[
      '.aax-settings-subsection:has(#card-brand-name){display:none!important;}',
      // Belt-and-braces: also hide by input id directly up to the subsection wrapper
      '#card-brand-name{display:none!important;}',
      // Hide the live card preview panel (rendered as sibling section)
      '.aax-settings-subsection:has([class*="card-preview"]){display:none!important;}',
      '.aax-settings-subsection:has([class*="cardPreview"]){display:none!important;}',
    ].join('');
    document.head.appendChild(s);
  })();

  /* ── Styles — CRM's design system ────────────────────────────────────── */
  function injectStyle(){
    if(document.getElementById(STID))return;
    var css=[
      /* Panel shell — inherits the page background, no custom bg */
      '#'+PID+'{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:var(--ui-text-on-surface,#eaecef);box-sizing:border-box;}',
      '#'+PID+' *{box-sizing:border-box;}',

      /* Page title row — styled identically to other CRM settings headers */
      '.rx-page-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;}',
      '.rx-page-head-left{display:flex;align-items:center;gap:10px;}',
      '.rx-page-icon{width:34px;height:34px;border-radius:9px;background:rgba(240,185,11,.14);display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;border:1px solid rgba(240,185,11,.22);}',
      '.rx-page-title{font-size:16px;font-weight:700;color:var(--ui-text-on-surface,#eaecef);margin:0;}',
      '.rx-page-sub{font-size:12px;color:var(--ui-text-muted,#707a8a);margin:2px 0 0;}',

      /* Tab strip — CRM style */
      '.rx-tabs{display:flex;gap:2px;border-bottom:1px solid var(--ui-border,#2b3139);margin-bottom:18px;}',
      '.rx-tab{padding:9px 16px;cursor:pointer;border:none;background:none;color:var(--ui-text-muted,#707a8a);font-size:13px;font-weight:600;border-bottom:2px solid transparent;margin-bottom:-1px;transition:color .15s,border-color .15s;white-space:nowrap;}',
      '.rx-tab:hover{color:var(--ui-text-on-surface,#eaecef);}',
      '.rx-tab.on{color:#f0b90b;border-bottom-color:#f0b90b;}',
      '.rx-tab-bar-right{margin-left:auto;display:flex;align-items:center;gap:8px;padding-bottom:4px;}',

      /* Stats strip */
      '.rx-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px;}',
      '.rx-stat{background:var(--ui-surface,#1e2026);border:1px solid var(--ui-border,#2b3139);border-radius:8px;padding:12px 14px;}',
      '.rx-stat-v{font-size:20px;font-weight:800;color:var(--ui-text-on-surface,#eaecef);}',
      '.rx-stat-l{font-size:10px;color:var(--ui-text-muted,#707a8a);text-transform:uppercase;letter-spacing:.05em;font-weight:600;margin-top:2px;}',

      /* Two-pane: list left + edit right */
      '.rx-panes{display:grid;grid-template-columns:300px 1fr;gap:0;background:var(--ui-surface,#1e2026);border:1px solid var(--ui-border,#2b3139);border-radius:10px;overflow:hidden;min-height:520px;}',
      '.rx-list-col{border-right:1px solid var(--ui-border,#2b3139);display:flex;flex-direction:column;}',
      '.rx-list-toolbar{padding:10px;border-bottom:1px solid var(--ui-border,#2b3139);display:flex;flex-direction:column;gap:7px;}',
      '.rx-srch{width:100%;background:var(--ui-input-bg,#1e2329);border:1px solid var(--ui-border,#2b3139);color:var(--ui-text-on-surface,#eaecef);border-radius:7px;padding:7px 10px;font-size:13px;outline:none;transition:border-color .15s;}',
      '.rx-srch:focus{border-color:#f0b90b;box-shadow:0 0 0 2px rgba(240,185,11,.18);}',
      '.rx-srch::placeholder{color:var(--ui-text-muted,#707a8a);}',
      '.rx-frow{display:flex;gap:6px;}',
      '.rx-fsel{flex:1;background:var(--ui-input-bg,#1e2329);border:1px solid var(--ui-border,#2b3139);color:var(--ui-text-on-surface,#eaecef);border-radius:7px;padding:6px 8px;font-size:12px;outline:none;cursor:pointer;}',
      '.rx-fsel:focus{border-color:#f0b90b;}',
      '.rx-list{flex:1;overflow-y:auto;}',
      '.rx-item{display:flex;align-items:center;gap:9px;padding:9px 12px;cursor:pointer;border-left:3px solid transparent;transition:background .1s;}',
      '.rx-item:hover{background:rgba(255,255,255,.04);}',
      '.rx-item.on{background:rgba(240,185,11,.07);border-left-color:#f0b90b;}',
      '.rx-item-ico{font-size:18px;flex-shrink:0;width:26px;text-align:center;}',
      '.rx-item-body{flex:1;min-width:0;}',
      '.rx-item-name{font-size:13px;font-weight:600;color:var(--ui-text-on-surface,#eaecef);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.rx-item-meta{font-size:11px;color:var(--ui-text-muted,#707a8a);margin-top:1px;}',
      '.rx-item-end{display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0;}',
      '.rx-item-price{font-size:12px;font-weight:700;color:#f0b90b;}',

      /* Badges */
      '.rx-badge{display:inline-block;padding:1px 7px;border-radius:12px;font-size:10px;font-weight:700;}',
      '.rx-bon{background:rgba(14,203,129,.1);color:#0ecb81;border:1px solid rgba(14,203,129,.2);}',
      '.rx-boff{background:var(--ui-surface-hover,#2b3139);color:var(--ui-text-muted,#707a8a);border:1px solid var(--ui-border,#2b3139);}',
      '.rx-brx{background:rgba(240,185,11,.1);color:#f0b90b;border:1px solid rgba(240,185,11,.2);}',
      '.rx-berr{background:rgba(246,70,93,.08);color:#f6465d;border:1px solid rgba(246,70,93,.2);}',

      /* Edit pane */
      '.rx-edit-col{display:flex;flex-direction:column;}',
      '.rx-edit-head{padding:16px 20px 12px;border-bottom:1px solid var(--ui-border,#2b3139);}',
      '.rx-edit-title{font-size:14px;font-weight:700;color:var(--ui-text-on-surface,#eaecef);margin:0 0 2px;}',
      '.rx-edit-sub{font-size:12px;color:var(--ui-text-muted,#707a8a);}',
      '.rx-edit-body{flex:1;padding:18px 20px;overflow-y:auto;}',
      '.rx-edit-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:40px;text-align:center;color:var(--ui-text-muted,#707a8a);}',
      '.rx-edit-empty-ico{font-size:36px;margin-bottom:10px;opacity:.45;}',
      '.rx-edit-empty-ttl{font-size:13px;font-weight:600;color:var(--ui-text-soft,#848e9c);margin-bottom:14px;}',
      '.rx-edit-foot{padding:12px 20px;border-top:1px solid var(--ui-border,#2b3139);display:flex;gap:8px;justify-content:flex-end;align-items:center;}',

      /* Form fields */
      '.rx-field{margin-bottom:13px;}',
      '.rx-lbl{display:block;font-size:10px;font-weight:700;color:var(--ui-text-muted,#707a8a);margin-bottom:5px;text-transform:uppercase;letter-spacing:.04em;}',
      '.rx-inp{width:100%;background:var(--ui-input-bg,#1e2329);border:1px solid var(--ui-border,#2b3139);color:var(--ui-text-on-surface,#eaecef);border-radius:7px;padding:8px 10px;font-size:13px;outline:none;transition:border-color .15s;}',
      '.rx-inp:focus{border-color:#f0b90b;box-shadow:0 0 0 2px rgba(240,185,11,.18);}',
      '.rx-inp::placeholder{color:var(--ui-text-muted,#707a8a);}',
      'textarea.rx-inp{resize:vertical;min-height:60px;}',
      '.rx-r2{display:grid;grid-template-columns:1fr 1fr;gap:10px;}',
      '.rx-r3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;}',

      /* Emoji picker */
      '.rx-emojis{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;}',
      '.rx-em{width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:16px;border-radius:6px;border:2px solid transparent;background:var(--ui-input-bg,#1e2329);cursor:pointer;transition:border-color .12s;}',
      '.rx-em:hover,.rx-em.on{border-color:#f0b90b;background:rgba(240,185,11,.08);}',

      /* Section divider */
      '.rx-divider{height:1px;background:var(--ui-border,#2b3139);margin:16px 0;}',
      '.rx-section-lbl{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#f0b90b;margin-bottom:10px;}',

      /* Buttons — CRM style */
      '.rx-btn{display:inline-flex;align-items:center;gap:5px;padding:7px 14px;border-radius:7px;font-size:12px;font-weight:600;cursor:pointer;border:1px solid transparent;transition:background .12s,opacity .12s;white-space:nowrap;}',
      '.rx-btn:hover{opacity:.85;}',
      '.rx-btn-primary{background:#f0b90b;color:#0b0e11;border-color:#f0b90b;}',
      '.rx-btn-secondary{background:var(--ui-surface-hover,#2b3139);color:var(--ui-text-on-surface,#eaecef);border-color:var(--ui-border,#2b3139);}',
      '.rx-btn-danger{background:transparent;color:#f6465d;border-color:rgba(246,70,93,.3);}',
      '.rx-btn-danger:hover{background:rgba(246,70,93,.08);}',
      '.rx-btn-ghost{background:transparent;color:var(--ui-text-soft,#848e9c);border-color:var(--ui-border,#2b3139);}',
      '.rx-btn-ghost:hover{background:var(--ui-surface-hover,#2b3139);}',
      '.rx-btn-sm{padding:5px 10px;font-size:11px;}',

      /* Settings — single column with preview card inline */
      '.rx-settings-wrap{display:grid;grid-template-columns:1fr 300px;gap:20px;}',
      '.rx-settings-form{}',
      '.rx-card{background:var(--ui-surface,#1e2026);border:1px solid var(--ui-border,#2b3139);border-radius:10px;padding:16px;margin-bottom:14px;}',
      '.rx-card-title{font-size:12px;font-weight:700;color:var(--ui-text-on-surface,#eaecef);margin:0 0 14px;text-transform:uppercase;letter-spacing:.05em;}',

      /* Pharmacy site preview card */
      '.rx-preview{background:#070A12;border:1px solid #1a1f2e;border-radius:10px;overflow:hidden;position:sticky;top:0;}',
      '.rx-preview-label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--ui-text-muted,#707a8a);padding:12px 14px 8px;border-bottom:1px solid #1a1f2e;}',
      '.rx-preview-announce{background:#3B82F6;color:#fff;text-align:center;padding:5px 10px;font-size:9px;font-weight:600;}',
      '.rx-preview-nav{background:#070A12;border-bottom:1px solid #1a1f2e;padding:9px 12px;display:flex;align-items:center;justify-content:space-between;}',
      '.rx-preview-logo{display:flex;align-items:center;gap:5px;}',
      '.rx-preview-logo-icon{width:20px;height:20px;background:#3B82F6;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:10px;color:#fff;font-weight:800;}',
      '.rx-preview-logo-text{font-size:12px;font-weight:800;color:#fff;}',
      '.rx-preview-logo-text span{color:#3B82F6;}',
      '.rx-preview-nav-links{display:flex;gap:8px;}',
      '.rx-preview-nav-link{font-size:9px;color:#94A3B8;}',
      '.rx-preview-reg{background:#3B82F6;color:#fff;font-size:9px;font-weight:700;padding:3px 8px;border-radius:4px;}',
      '.rx-preview-cats{display:flex;gap:0;border-bottom:1px solid #1a1f2e;padding:0 12px;overflow:hidden;}',
      '.rx-preview-cat{font-size:8px;color:#94A3B8;padding:6px 6px;white-space:nowrap;border-bottom:2px solid transparent;}',
      '.rx-preview-cat.first{color:#3B82F6;border-bottom-color:#3B82F6;}',
      '.rx-preview-hero{padding:18px 12px;background:linear-gradient(145deg,#070A12 0%,#0D1220 100%);}',
      '.rx-preview-pill{display:inline-flex;align-items:center;gap:4px;background:rgba(59,130,246,.12);border:1px solid rgba(59,130,246,.25);color:#3B82F6;font-size:8px;font-weight:700;padding:2px 8px;border-radius:10px;margin-bottom:7px;}',
      '.rx-preview-h1{font-size:14px;font-weight:800;color:#fff;line-height:1.3;margin:0 0 4px;}',
      '.rx-preview-h1 span{color:#3B82F6;}',
      '.rx-preview-tagline{font-size:9px;color:#64748B;margin:0 0 10px;}',
      '.rx-preview-btns{display:flex;gap:6px;}',
      '.rx-preview-btn-main{background:#3B82F6;color:#fff;font-size:9px;font-weight:700;padding:5px 12px;border-radius:5px;}',
      '.rx-preview-btn-sec{background:transparent;border:1px solid #1E2D40;color:#94A3B8;font-size:9px;font-weight:600;padding:5px 10px;border-radius:5px;}',
      '.rx-preview-products{padding:10px 12px;background:#070A12;}',
      '.rx-preview-prod-ttl{font-size:8px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:#475569;margin-bottom:7px;}',
      '.rx-preview-grid{display:grid;grid-template-columns:1fr 1fr;gap:5px;}',
      '.rx-preview-prod{background:#0D1220;border:1px solid #1a1f2e;border-radius:6px;padding:7px;}',
      '.rx-preview-prod-em{font-size:14px;margin-bottom:3px;}',
      '.rx-preview-prod-name{font-size:8px;font-weight:600;color:#CBD5E1;margin:0 0 2px;line-height:1.2;}',
      '.rx-preview-prod-price{font-size:9px;font-weight:800;color:#3B82F6;}',

      /* Toggle */
      '.rx-toggle{position:relative;display:inline-block;width:34px;height:18px;vertical-align:middle;}',
      '.rx-toggle input{opacity:0;width:0;height:0;}',
      '.rx-slider{position:absolute;inset:0;background:var(--ui-border,#2b3139);border-radius:18px;cursor:pointer;transition:background .2s;}',
      '.rx-slider:before{content:"";position:absolute;height:12px;width:12px;left:3px;bottom:3px;background:#707a8a;border-radius:50%;transition:transform .2s,background .2s;}',
      '.rx-toggle input:checked+.rx-slider{background:rgba(240,185,11,.25);}',
      '.rx-toggle input:checked+.rx-slider:before{transform:translateX(16px);background:#f0b90b;}',

      /* Toast */
      '.rx-toast{position:fixed;bottom:24px;right:24px;padding:10px 16px;border-radius:8px;font-size:13px;font-weight:600;z-index:99999;box-shadow:0 4px 20px rgba(0,0,0,.6);}',
      '.rx-toast-ok{background:#0ecb81;color:#04200f;}',
      '.rx-toast-err{background:#f6465d;color:#fff;}',

      /* Empty / loader */
      '.rx-empty{text-align:center;color:var(--ui-text-muted,#707a8a);padding:28px 16px;font-size:13px;}',
      '.rx-loader{padding:24px;text-align:center;color:var(--ui-text-muted,#707a8a);font-size:13px;display:flex;align-items:center;justify-content:center;gap:8px;}',
      '.rx-spin{width:14px;height:14px;border:2px solid var(--ui-border,#2b3139);border-top-color:#f0b90b;border-radius:50%;animation:rxsp .6s linear infinite;display:inline-block;}',
      '@keyframes rxsp{to{transform:rotate(360deg)}}',

      /* Scrollbar */
      '.rx-list::-webkit-scrollbar{width:3px;}',
      '.rx-list::-webkit-scrollbar-track{background:transparent;}',
      '.rx-list::-webkit-scrollbar-thumb{background:var(--ui-border,#2b3139);border-radius:2px;}',
    ].join('');
    var s=document.createElement('style');s.id=STID;s.textContent=css;document.head.appendChild(s);
  }

  /* ── Filtered products ────────────────────────────────────────────────── */
  function filteredProds(){
    return S.products.filter(function(p){
      if(S.filterCat&&String(p.category_id)!==String(S.filterCat))return false;
      if(S.filterSt==='1'&&!p.active)return false;
      if(S.filterSt==='0'&&p.active)return false;
      if(S.filterQ){var q=S.filterQ.toLowerCase();if(p.name.toLowerCase().indexOf(q)<0)return false;}
      return true;
    });
  }

  /* ── Products list pane ───────────────────────────────────────────────── */
  function prodListHTML(){
    var prods=filteredProds();
    var catOpts='<option value="">All categories</option>'+
      S.categories.map(function(c){return '<option value="'+c.id+'"'+(S.filterCat==c.id?' selected':'')+'>'+esc(c.icon+' '+c.name)+'</option>';}).join('');
    var rows=prods.length?prods.map(function(p){
      var sel=S.selProd===p.id;
      return '<div class="rx-item'+(sel?' on':'')+'" onclick="rxP.selProd('+p.id+')">' +
        '<div class="rx-item-ico">'+esc(p.image_emoji)+'</div>'+
        '<div class="rx-item-body"><div class="rx-item-name">'+esc(p.name)+'</div>'+
        '<div class="rx-item-meta">'+esc(p.category_name||'—')+(p.requires_rx?' · <span class="rx-badge rx-brx">Rx</span>':'')+'</div></div>'+
        '<div class="rx-item-end"><span class="rx-item-price">'+fmt(p.price_pence)+'</span>'+
        '<span class="rx-badge '+(p.active?'rx-bon':'rx-boff')+'">'+(p.active?'Active':'Off')+'</span></div></div>';
    }).join(''):'<div class="rx-empty">No products match.</div>';

    return '<div class="rx-list-toolbar">'+
      '<input class="rx-srch" placeholder="Search products…" value="'+esc(S.filterQ)+'" oninput="rxP.setQ(this.value)">'+
      '<div class="rx-frow">'+
        '<select class="rx-fsel" onchange="rxP.setCat(this.value)">'+catOpts+'</select>'+
        '<select class="rx-fsel" onchange="rxP.setSt(this.value)">'+
          '<option value="all"'+(S.filterSt==='all'?' selected':'')+'>All</option>'+
          '<option value="1"'+(S.filterSt==='1'?' selected':'')+'>Active</option>'+
          '<option value="0"'+(S.filterSt==='0'?' selected':'')+'>Inactive</option>'+
        '</select>'+
      '</div>'+
    '</div><div class="rx-list">'+rows+'</div>';
  }

  /* ── Product edit pane ────────────────────────────────────────────────── */
  function prodEditHTML(){
    if(S.addProd) return prodFormHTML(null);
    if(!S.selProd){
      var cnt=filteredProds().length;
      return '<div class="rx-edit-empty"><div class="rx-edit-empty-ico">💊</div>'+
        '<div class="rx-edit-empty-ttl">Select a product to edit</div>'+
        '<div style="font-size:12px;margin-bottom:16px">'+cnt+' product'+(cnt!==1?'s':'')+' shown</div>'+
        '<button class="rx-btn rx-btn-primary" onclick="rxP.startAdd()">+ Add Product</button></div>';
    }
    var p=S.products.find(function(x){return x.id===S.selProd;});
    if(!p)return '<div class="rx-edit-empty"><div>Not found.</div></div>';
    return prodFormHTML(p);
  }

  function prodFormHTML(p){
    var isNew=!p;
    var catOpts=S.categories.map(function(c){
      return '<option value="'+c.id+'"'+(p&&p.category_id==c.id?' selected':'')+'>'+esc(c.icon+' '+c.name)+'</option>';
    }).join('');
    var emojis=EMOJIS.map(function(e){
      return '<div class="rx-em'+(p&&p.image_emoji===e?' on':(!p&&e==='💊'?' on':''))+'" onclick="rxP.pickEmoji(this,\''+e+'\')">'+e+'</div>';
    }).join('');
    return '<div class="rx-edit-head">'+
        '<div class="rx-edit-title">'+(isNew?'Add Product':esc(p.name))+'</div>'+
        '<div class="rx-edit-sub">'+(isNew?'Fill in product details':'Edit details then save')+'</div>'+
      '</div>'+
      '<div class="rx-edit-body">'+
        '<div class="rx-field"><label class="rx-lbl">Product Name *</label>'+
          '<input class="rx-inp" id="pf-name" value="'+esc(p?p.name:'')+'" placeholder="e.g. Paracetamol 500mg"></div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Category *</label>'+
            '<select class="rx-inp" id="pf-cat"><option value="">— Select —</option>'+catOpts+'</select></div>'+
          '<div class="rx-field"><label class="rx-lbl">Status</label>'+
            '<select class="rx-inp" id="pf-active">'+
              '<option value="1"'+((!p||p.active)?' selected':'')+'>Active</option>'+
              '<option value="0"'+(p&&!p.active?' selected':'')+'>Inactive</option>'+
            '</select></div>'+
        '</div>'+
        '<div class="rx-r3">'+
          '<div class="rx-field"><label class="rx-lbl">Price ('+sym()+') *</label>'+
            '<input class="rx-inp" type="number" step="0.01" min="0" id="pf-price" value="'+(p?(p.price_pence/100).toFixed(2):'0.00')+'"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Stock</label>'+
            '<input class="rx-inp" type="number" min="0" id="pf-stock" value="'+(p?p.stock:999)+'"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Prescription</label>'+
            '<select class="rx-inp" id="pf-rx">'+
              '<option value="0"'+((!p||!p.requires_rx)?' selected':'')+'>OTC</option>'+
              '<option value="1"'+(p&&p.requires_rx?' selected':'')+'>Rx Required</option>'+
            '</select></div>'+
        '</div>'+
        '<div class="rx-field"><label class="rx-lbl">Description</label>'+
          '<textarea class="rx-inp" id="pf-desc">'+esc(p?p.description:'')+'</textarea></div>'+
        '<div class="rx-field"><label class="rx-lbl">Icon Emoji</label>'+
          '<div class="rx-emojis" id="ef-row">'+emojis+'</div>'+
          '<input type="hidden" id="pf-emoji" value="'+esc(p?p.image_emoji:'💊')+'"></div>'+
      '</div>'+
      '<div class="rx-edit-foot">'+
        (isNew?
          '<button class="rx-btn rx-btn-ghost" onclick="rxP.cancelAdd()">Cancel</button>':
          '<button class="rx-btn rx-btn-danger rx-btn-sm" onclick="rxP.delProd('+p.id+')">Deactivate</button>')+
        '<button class="rx-btn rx-btn-primary" onclick="rxP.saveProd('+(isNew?'null':p.id)+')">'+
          (isNew?'Create Product':'Save Changes')+'</button>'+
      '</div>';
  }

  /* ── Categories ───────────────────────────────────────────────────────── */
  function catListHTML(){
    var rows=S.categories.length?S.categories.map(function(c){
      var sel=S.selCat===c.id;
      return '<div class="rx-item'+(sel?' on':'')+'" onclick="rxP.selCat('+c.id+')">' +
        '<div class="rx-item-ico">'+esc(c.icon)+'</div>'+
        '<div class="rx-item-body"><div class="rx-item-name">'+esc(c.name)+'</div>'+
        '<div class="rx-item-meta">'+c.product_count+' product'+(c.product_count!==1?'s:':'')+(c.product_count===1?':':'')+' order '+c.sort_order+'</div></div>'+
        '<div class="rx-item-end"><span class="rx-badge rx-bon">'+c.product_count+'</span></div></div>';
    }).join(''):'<div class="rx-empty">No categories yet.</div>';
    return '<div class="rx-list-toolbar"><div style="font-size:11px;color:var(--ui-text-muted,#707a8a);padding:2px">'+S.categories.length+' categor'+(S.categories.length!==1?'ies':'y')+'</div></div>'+
      '<div class="rx-list">'+rows+'</div>';
  }

  function catEditHTML(){
    if(S.addCat) return catFormHTML(null);
    if(!S.selCat) return '<div class="rx-edit-empty"><div class="rx-edit-empty-ico">🗂</div>'+
      '<div class="rx-edit-empty-ttl">Select a category to edit</div>'+
      '<button class="rx-btn rx-btn-primary" onclick="rxP.startAddCat()">+ Add Category</button></div>';
    var c=S.categories.find(function(x){return x.id===S.selCat;});
    if(!c)return '<div class="rx-edit-empty"><div>Not found.</div></div>';
    return catFormHTML(c);
  }

  function catFormHTML(c){
    var isNew=!c;
    var emojis=EMOJIS.map(function(e){
      return '<div class="rx-em'+(c&&c.icon===e?' on':(!c&&e==='💊'?' on':''))+'" onclick="rxP.pickEmoji(this,\''+e+'\')">'+e+'</div>';
    }).join('');
    return '<div class="rx-edit-head">'+
        '<div class="rx-edit-title">'+(isNew?'Add Category':esc(c.name))+'</div>'+
        '<div class="rx-edit-sub">'+(c?c.product_count+' products':'New category')+'</div>'+
      '</div>'+
      '<div class="rx-edit-body">'+
        '<div class="rx-field"><label class="rx-lbl">Name *</label>'+
          '<input class="rx-inp" id="cf-name" value="'+esc(c?c.name:'')+'" placeholder="e.g. Vitamins &amp; Supplements"></div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Slug (auto if blank)</label>'+
            '<input class="rx-inp" id="cf-slug" value="'+esc(c?c.slug:'')+'" placeholder="vitamins-supplements"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Sort Order</label>'+
            '<input class="rx-inp" type="number" id="cf-sort" value="'+(c?c.sort_order:0)+'"></div>'+
        '</div>'+
        '<div class="rx-field"><label class="rx-lbl">Icon Emoji</label>'+
          '<div class="rx-emojis" id="ef-row">'+emojis+'</div>'+
          '<input type="hidden" id="pf-emoji" value="'+esc(c?c.icon:'💊')+'"></div>'+
      '</div>'+
      '<div class="rx-edit-foot">'+
        (isNew?
          '<button class="rx-btn rx-btn-ghost" onclick="rxP.cancelAddCat()">Cancel</button>':
          (c.product_count===0?
            '<button class="rx-btn rx-btn-danger rx-btn-sm" onclick="rxP.delCat('+c.id+')">Delete</button>':
            '<span style="font-size:11px;color:var(--ui-text-muted,#707a8a)">Move products first</span>'))+
        '<button class="rx-btn rx-btn-primary" onclick="rxP.saveCat('+(isNew?'null':c.id)+')">'+
          (isNew?'Create':'Save Changes')+'</button>'+
      '</div>';
  }

  /* ── Discounts ────────────────────────────────────────────────────────── */
  function discListHTML(){
    var rows=S.discounts.length?S.discounts.map(function(d){
      var sel=S.selDisc===d.id;
      var valLabel=d.type==='percentage'?d.value+'% off':fmt(d.value)+' off';
      return '<div class="rx-item'+(sel?' on':'')+'" onclick="rxP.selDisc('+d.id+')">' +
        '<div class="rx-item-ico" style="font-size:14px">🏷</div>'+
        '<div class="rx-item-body">'+
          '<div class="rx-item-name" style="font-family:monospace;letter-spacing:.03em">'+esc(d.code)+'</div>'+
          '<div class="rx-item-meta">'+esc(valLabel)+(d.min_order_pence?' · min '+fmt(d.min_order_pence):'')+'</div>'+
        '</div>'+
        '<div class="rx-item-end">'+
          '<span class="rx-badge '+(d.active?'rx-bon':'rx-boff')+'">'+(d.active?'Active':'Off')+'</span>'+
          '<span style="font-size:10px;color:var(--ui-text-muted,#707a8a)">'+d.uses+(d.max_uses!=null?'/'+d.max_uses:'')+'&nbsp;uses</span>'+
        '</div></div>';
    }).join(''):'<div class="rx-empty">No discount codes yet.</div>';
    return '<div class="rx-list-toolbar"><div style="font-size:11px;color:var(--ui-text-muted,#707a8a);padding:2px">'+S.discounts.length+' code'+(S.discounts.length!==1?'s':'')+'</div></div>'+
      '<div class="rx-list">'+rows+'</div>';
  }

  function discEditHTML(){
    if(S.addDisc) return discFormHTML(null);
    if(!S.selDisc) return '<div class="rx-edit-empty"><div class="rx-edit-empty-ico">🏷</div>'+
      '<div class="rx-edit-empty-ttl">Select a code to edit</div>'+
      '<button class="rx-btn rx-btn-primary" onclick="rxP.startAddDisc()">+ Add Discount</button></div>';
    var d=S.discounts.find(function(x){return x.id===S.selDisc;});
    if(!d)return '<div class="rx-edit-empty"><div>Not found.</div></div>';
    return discFormHTML(d);
  }

  function discFormHTML(d){
    var isNew=!d;
    return '<div class="rx-edit-head">'+
        '<div class="rx-edit-title">'+(isNew?'Add Discount Code':esc(d.code))+'</div>'+
        '<div class="rx-edit-sub">'+(d?'Used '+d.uses+(d.max_uses!=null?' of '+d.max_uses:'')+ ' times':'Configure the discount')+'</div>'+
      '</div>'+
      '<div class="rx-edit-body">'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Code *</label>'+
            '<input class="rx-inp" id="df-code" value="'+esc(d?d.code:'')+'" placeholder="SAVE20" style="text-transform:uppercase;font-family:monospace;letter-spacing:.05em"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Status</label>'+
            '<select class="rx-inp" id="df-active">'+
              '<option value="1"'+((!d||d.active)?' selected':'')+'>Active</option>'+
              '<option value="0"'+(d&&!d.active?' selected':'')+'>Inactive</option>'+
            '</select></div>'+
        '</div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Type</label>'+
            '<select class="rx-inp" id="df-type" onchange="rxP.discTypeChg()">'+
              '<option value="percentage"'+((!d||d.type==='percentage')?' selected':'')+'>Percentage (%)</option>'+
              '<option value="fixed"'+(d&&d.type==='fixed'?' selected':'')+'>Fixed ('+sym()+')</option>'+
            '</select></div>'+
          '<div class="rx-field"><label class="rx-lbl" id="df-val-lbl">'+(d&&d.type==='fixed'?'Amount ('+sym()+')':'Value (%)')+'</label>'+
            '<input class="rx-inp" type="number" id="df-val" value="'+(d?(d.type==='fixed'?(d.value/100).toFixed(2):d.value):10)+'"></div>'+
        '</div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Min Order ('+sym()+')</label>'+
            '<input class="rx-inp" type="number" step="0.01" id="df-min" value="'+(d?(d.min_order_pence/100).toFixed(2):'0.00')+'"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Max Uses (blank = ∞)</label>'+
            '<input class="rx-inp" type="number" id="df-max" value="'+(d&&d.max_uses!=null?d.max_uses:'')+'" placeholder="Unlimited"></div>'+
        '</div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Expires</label>'+
            '<input class="rx-inp" type="date" id="df-exp" value="'+esc(d&&d.expires_at?d.expires_at.slice(0,10):'')+'"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Note</label>'+
            '<input class="rx-inp" id="df-desc" value="'+esc(d?d.description:'')+'" placeholder="Optional note"></div>'+
        '</div>'+
      '</div>'+
      '<div class="rx-edit-foot">'+
        (isNew?
          '<button class="rx-btn rx-btn-ghost" onclick="rxP.cancelAddDisc()">Cancel</button>':
          '<button class="rx-btn rx-btn-danger rx-btn-sm" onclick="rxP.delDisc('+d.id+')">Delete</button>')+
        '<button class="rx-btn rx-btn-primary" onclick="rxP.saveDisc('+(isNew?'null':d.id)+')">'+
          (isNew?'Create Code':'Save Changes')+'</button>'+
      '</div>';
  }

  /* ── Settings tab ─────────────────────────────────────────────────────── */
  function settingsHTML(){
    var s=S.settings;
    var prods=S.products.filter(function(p){return p.active;}).slice(0,4);
    var prodCards=prods.length?prods.map(function(p){
      return '<div class="rx-preview-prod">'+
        '<div class="rx-preview-prod-em">'+esc(p.image_emoji)+'</div>'+
        '<div class="rx-preview-prod-name">'+esc(p.name.length>22?p.name.slice(0,20)+'…':p.name)+'</div>'+
        '<div class="rx-preview-prod-price">'+fmt(p.price_pence)+'</div>'+
      '</div>';
    }).join(''):['💊','🌿','🩺','📋'].map(function(e,i){
      var names=['Paracetamol','Vitamins D3','Blood Pressure','Rx Review'];
      return '<div class="rx-preview-prod"><div class="rx-preview-prod-em">'+e+'</div>'+
        '<div class="rx-preview-prod-name">'+names[i]+'</div>'+
        '<div class="rx-preview-prod-price">'+sym()+'4.99</div></div>';
    }).join('');

    var storeName=s.storeName||'GrandRX Pharmacy';
    var tagline=s.tagline||'Your health, delivered.';

    var preview='<div class="rx-preview">'+
      '<div class="rx-preview-label">🖥 Live Store Preview</div>'+
      '<div class="rx-preview-announce">🚚 Free delivery on orders over '+sym()+'30 &nbsp;·&nbsp; ⚡ Same-day dispatch before '+((s.sameDispatchCutoffHour||14))+'pm</div>'+
      '<div class="rx-preview-nav">'+
        '<div class="rx-preview-logo">'+
          '<div class="rx-preview-logo-icon">Rx</div>'+
          '<div class="rx-preview-logo-text">Grand<span>RX</span></div>'+
        '</div>'+
        '<div class="rx-preview-nav-links">'+
          '<span class="rx-preview-nav-link">Login</span>'+
          '<span class="rx-preview-reg">Register</span>'+
        '</div>'+
      '</div>'+
      '<div class="rx-preview-cats">'+
        ['Over-the-Counter','Vitamins','Prescriptions','Personal Care','Devices'].map(function(c,i){
          return '<div class="rx-preview-cat'+(i===0?' first':'')+' ">'+c+'</div>';
        }).join('')+
      '</div>'+
      '<div class="rx-preview-hero">'+
        '<div class="rx-preview-pill">● GPhC Registered Pharmacy</div>'+
        '<div class="rx-preview-h1">'+esc(tagline.split(',')[0])+'<br><span>'+esc((tagline.split(',')[1]||'delivered.').trim())+'</span></div>'+
        '<div class="rx-preview-tagline">Trusted medicines &amp; prescription treatments.</div>'+
        '<div class="rx-preview-btns">'+
          '<div class="rx-preview-btn-main">Shop Now</div>'+
          '<div class="rx-preview-btn-sec">Learn More</div>'+
        '</div>'+
      '</div>'+
      '<div class="rx-preview-products">'+
        '<div class="rx-preview-prod-ttl">Featured Products</div>'+
        '<div class="rx-preview-grid">'+prodCards+'</div>'+
      '</div>'+
    '</div>';

    var form='<div class="rx-settings-form">'+
      '<div class="rx-card">'+
        '<div class="rx-card-title">🏥 Store Identity</div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Store Name</label>'+
            '<input class="rx-inp" id="ss-name" value="'+esc(s.storeName||'GrandRX Pharmacy')+'" oninput="rxP.previewUpdate()"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Tagline</label>'+
            '<input class="rx-inp" id="ss-tagline" value="'+esc(s.tagline||'Your health, delivered.')+'" oninput="rxP.previewUpdate()"></div>'+
        '</div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Support Email</label>'+
            '<input class="rx-inp" type="email" id="ss-email" value="'+esc(s.storeEmail||'')+'"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Phone</label>'+
            '<input class="rx-inp" id="ss-phone" value="'+esc(s.storePhone||'')+'"></div>'+
        '</div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Address</label>'+
            '<input class="rx-inp" id="ss-addr" value="'+esc(s.storeAddress||'')+'"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Prescription Review Email</label>'+
            '<input class="rx-inp" type="email" id="ss-rxemail" value="'+esc(s.rxReviewEmail||'')+'"></div>'+
        '</div>'+
      '</div>'+
      '<div class="rx-card">'+
        '<div class="rx-card-title">🚚 Currency &amp; Delivery</div>'+
        '<div class="rx-r3">'+
          '<div class="rx-field"><label class="rx-lbl">Currency Code</label>'+
            '<input class="rx-inp" id="ss-code" value="'+esc(s.currencyCode||'GBP')+'"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Symbol</label>'+
            '<input class="rx-inp" id="ss-sym" value="'+esc(s.currencySymbol||'£')+'"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Dispatch Cutoff (hr)</label>'+
            '<input class="rx-inp" type="number" min="0" max="23" id="ss-cutoff" value="'+(s.sameDispatchCutoffHour!=null?s.sameDispatchCutoffHour:14)+'" oninput="rxP.previewUpdate()"></div>'+
        '</div>'+
        '<div class="rx-r2">'+
          '<div class="rx-field"><label class="rx-lbl">Delivery Fee (pence)</label>'+
            '<input class="rx-inp" type="number" id="ss-delivery" value="'+(s.deliveryFeePence||299)+'" placeholder="299 = £2.99"></div>'+
          '<div class="rx-field"><label class="rx-lbl">Free Delivery From (pence)</label>'+
            '<input class="rx-inp" type="number" id="ss-freedel" value="'+(s.freeDeliveryThresholdPence||2000)+'" placeholder="2000 = £20.00"></div>'+
        '</div>'+
      '</div>'+
      '<div style="display:flex;justify-content:flex-end;padding-bottom:4px">'+
        '<button class="rx-btn rx-btn-primary" onclick="rxP.saveSettings()">Save Settings</button>'+
      '</div>'+
    '</div>';

    return '<div class="rx-settings-wrap">'+form+preview+'</div>';
  }

  /* ── Stats ────────────────────────────────────────────────────────────── */
  function statsHTML(){
    var tot=S.products.length;
    var act=S.products.filter(function(p){return p.active;}).length;
    var rx=S.products.filter(function(p){return p.requires_rx;}).length;
    var da=S.discounts.filter(function(d){return d.active;}).length;
    function st(v,l){return '<div class="rx-stat"><div class="rx-stat-v">'+v+'</div><div class="rx-stat-l">'+l+'</div></div>';}
    return '<div class="rx-stats">'+st(tot,'Products')+st(act,'Active')+st(rx,'Rx Only')+st(da,'Discounts')+'</div>';
  }

  /* ── Master render ────────────────────────────────────────────────────── */
  function render(){
    var el=document.getElementById(PID);if(!el)return;
    if(S.loading){el.innerHTML='<div class="rx-loader"><div class="rx-spin"></div>Loading pharmacy settings…</div>';return;}
    if(S.error){el.innerHTML='<div class="rx-empty">⚠️ '+esc(S.error)+'<br><button class="rx-btn rx-btn-secondary" style="margin-top:10px" onclick="rxP.reload()">Retry</button></div>';return;}

    var tabDefs=[
      {id:'products',  label:'📦 Products'},
      {id:'categories',label:'🗂 Categories'},
      {id:'discounts', label:'🏷 Discounts'},
      {id:'settings',  label:'⚙️ Platform Settings'},
    ];

    /* Header — one single entity */
    var addBtn='';
    if(S.tab==='products')  addBtn='<button class="rx-btn rx-btn-primary rx-btn-sm" onclick="rxP.startAdd()">+ Product</button>';
    if(S.tab==='categories')addBtn='<button class="rx-btn rx-btn-primary rx-btn-sm" onclick="rxP.startAddCat()">+ Category</button>';
    if(S.tab==='discounts') addBtn='<button class="rx-btn rx-btn-primary rx-btn-sm" onclick="rxP.startAddDisc()">+ Discount Code</button>';

    var header='<div class="rx-page-head">'+
      '<div class="rx-page-head-left">'+
        '<div class="rx-page-icon">Rx</div>'+
        '<div><h1 class="rx-page-title">GrandRX Pharmacy</h1><div class="rx-page-sub">Products, categories, discounts &amp; store settings</div></div>'+
      '</div>'+
      addBtn+
    '</div>';

    var tabBar='<div class="rx-tabs">'+
      tabDefs.map(function(t){
        return '<button class="rx-tab'+(S.tab===t.id?' on':'')+'" onclick="rxP.tab(\''+t.id+'\')">'+t.label+'</button>';
      }).join('')+
    '</div>';

    var body='';
    if(S.tab==='products'){
      body=statsHTML()+
        '<div class="rx-panes">'+
          '<div class="rx-list-col">'+prodListHTML()+'</div>'+
          '<div class="rx-edit-col">'+prodEditHTML()+'</div>'+
        '</div>';
    } else if(S.tab==='categories'){
      body='<div class="rx-panes">'+
          '<div class="rx-list-col">'+catListHTML()+'</div>'+
          '<div class="rx-edit-col">'+catEditHTML()+'</div>'+
        '</div>';
    } else if(S.tab==='discounts'){
      body='<div class="rx-panes">'+
          '<div class="rx-list-col">'+discListHTML()+'</div>'+
          '<div class="rx-edit-col">'+discEditHTML()+'</div>'+
        '</div>';
    } else if(S.tab==='settings'){
      body=settingsHTML();
    }

    el.innerHTML=header+tabBar+body;
  }

  /* ── Public actions ───────────────────────────────────────────────────── */
  window.rxP={
    tab:function(t){S.tab=t;S.selProd=null;S.selCat=null;S.selDisc=null;S.addProd=false;S.addCat=false;S.addDisc=false;render();},
    reload:function(){loadAll();},

    /* Products */
    selProd:function(id){S.selProd=id;S.addProd=false;render();},
    startAdd:function(){S.addProd=true;S.selProd=null;render();},
    cancelAdd:function(){S.addProd=false;render();},
    setQ:function(v){S.filterQ=v;render();},
    setCat:function(v){S.filterCat=v;render();},
    setSt:function(v){S.filterSt=v;render();},

    pickEmoji:function(el,e){
      var row=document.getElementById('ef-row');
      if(row)row.querySelectorAll('.rx-em').forEach(function(x){x.classList.remove('on');});
      el.classList.add('on');
      var inp=document.getElementById('pf-emoji');if(inp)inp.value=e;
    },

    saveProd:function(id){
      var g=function(i){return(document.getElementById(i)||{}).value||'';};
      var name=g('pf-name').trim();var cat=g('pf-cat');
      if(!name)return toast('Product name is required','err');
      if(!cat)return toast('Select a category','err');
      var pl={name:name,category_id:parseInt(cat),description:g('pf-desc'),
        price_pence:toP(g('pf-price')),stock:parseInt(g('pf-stock'))||0,
        requires_rx:g('pf-rx')==='1',image_emoji:g('pf-emoji')||'💊',active:g('pf-active')==='1'};
      (id?PATCH(API+'/products/'+id,pl):POST(API+'/products',pl))
        .then(function(d){toast(id?'Product saved':'Product created');S.addProd=false;S.selProd=id||(d.product&&d.product.id);return reloadP();})
        .catch(function(e){toast(e.message,'err');});
    },

    delProd:function(id){
      var p=S.products.find(function(x){return x.id===id;});
      if(!confirm('Deactivate "'+((p&&p.name)||'this product')+'"?'))return;
      DEL(API+'/products/'+id).then(function(){toast('Product deactivated');S.selProd=null;return reloadP();}).catch(function(e){toast(e.message,'err');});
    },

    /* Categories */
    selCat:function(id){S.selCat=id;S.addCat=false;render();},
    startAddCat:function(){S.addCat=true;S.selCat=null;render();},
    cancelAddCat:function(){S.addCat=false;render();},

    saveCat:function(id){
      var g=function(i){return(document.getElementById(i)||{}).value||'';};
      var name=g('cf-name').trim();
      if(!name)return toast('Category name is required','err');
      var pl={name:name,slug:g('cf-slug'),icon:g('pf-emoji')||'💊',sort_order:parseInt(g('cf-sort'))||0};
      (id?PATCH(API+'/categories/'+id,pl):POST(API+'/categories',pl))
        .then(function(d){toast(id?'Category saved':'Category created');S.addCat=false;S.selCat=id||(d.category&&d.category.id);return Promise.all([reloadC(),reloadP()]);})
        .catch(function(e){toast(e.message,'err');});
    },

    delCat:function(id){
      var c=S.categories.find(function(x){return x.id===id;});
      if(!confirm('Delete "'+((c&&c.name)||'this category')+'"?'))return;
      DEL(API+'/categories/'+id).then(function(){toast('Deleted');S.selCat=null;return reloadC();}).catch(function(e){toast(e.message,'err');});
    },

    /* Discounts */
    selDisc:function(id){S.selDisc=id;S.addDisc=false;render();},
    startAddDisc:function(){S.addDisc=true;S.selDisc=null;render();},
    cancelAddDisc:function(){S.addDisc=false;render();},
    discTypeChg:function(){
      var sel=document.getElementById('df-type');var lbl=document.getElementById('df-val-lbl');
      if(sel&&lbl)lbl.textContent=sel.value==='percentage'?'Value (%)':'Amount ('+sym()+')';
    },

    saveDisc:function(id){
      var g=function(i){return(document.getElementById(i)||{}).value||'';};
      var code=g('df-code').trim().toUpperCase();
      if(!code)return toast('Code is required','err');
      var type=g('df-type');var rawVal=g('df-val');
      var value=type==='percentage'?parseInt(rawVal):toP(rawVal);
      var maxU=g('df-max');
      var pl={code:code,type:type,value:value,min_order_pence:toP(g('df-min')),
        max_uses:maxU?parseInt(maxU):null,expires_at:g('df-exp')||null,
        description:g('df-desc'),active:g('df-active')==='1'};
      (id?PATCH(API+'/discounts/'+id,pl):POST(API+'/discounts',pl))
        .then(function(d){toast(id?'Discount saved':'Discount created');S.addDisc=false;S.selDisc=id||(d.discount&&d.discount.id);return reloadD();})
        .catch(function(e){toast(e.message,'err');});
    },

    delDisc:function(id){
      var d=S.discounts.find(function(x){return x.id===id;});
      if(!confirm('Delete code "'+((d&&d.code)||'this discount')+'"?'))return;
      DEL(API+'/discounts/'+id).then(function(){toast('Deleted');S.selDisc=null;return reloadD();}).catch(function(e){toast(e.message,'err');});
    },

    /* Settings */
    previewUpdate:function(){
      var pv=document.querySelector('.rx-preview-h1');
      var ann=document.querySelector('.rx-preview-announce');
      if(pv){
        var tag=(document.getElementById('ss-tagline')||{}).value||'Your health, delivered.';
        var parts=tag.split(',');
        pv.innerHTML=esc(parts[0])+'<br><span style="color:#3B82F6">'+esc((parts[1]||'delivered.').trim())+'</span>';
      }
      if(ann){
        var sym2=(document.getElementById('ss-sym')||{}).value||'£';
        var thresh=(document.getElementById('ss-freedel')||{}).value||2000;
        var cutoff=(document.getElementById('ss-cutoff')||{}).value||14;
        ann.textContent='🚚 Free delivery on orders over '+sym2+(thresh/100).toFixed(0)+' · ⚡ Same-day dispatch before '+cutoff+'pm';
      }
    },

    saveSettings:function(){
      var g=function(i){return(document.getElementById(i)||{}).value||'';};
      var pl={storeName:g('ss-name'),tagline:g('ss-tagline'),storeEmail:g('ss-email'),
        storePhone:g('ss-phone'),storeAddress:g('ss-addr'),rxReviewEmail:g('ss-rxemail'),
        currencyCode:g('ss-code').toUpperCase()||'GBP',currencySymbol:g('ss-sym')||'£',
        sameDispatchCutoffHour:parseInt(g('ss-cutoff'))||14,
        deliveryFeePence:parseInt(g('ss-delivery'))||299,
        freeDeliveryThresholdPence:parseInt(g('ss-freedel'))||2000};
      PUT(API+'/settings',pl)
        .then(function(d){S.settings=d.settings;toast('Settings saved');render();})
        .catch(function(e){toast(e.message,'err');});
    },
  };

  /* ── Injection ────────────────────────────────────────────────────────── */
  function isSettingsPage(){return !!document.querySelector('.aax-settings-page-redesign');}

  function removePanel(){
    var p=document.getElementById(PID);if(p)p.remove();
    document.querySelectorAll('[data-rx-hidden]').forEach(function(el){
      el.style.display=el.getAttribute('data-rx-hidden');el.removeAttribute('data-rx-hidden');
    });
  }

  function inject(){
    if(!isSettingsPage())return;
    if(document.getElementById(PID))return;
    if(busy)return;
    var host=document.querySelector('.aax-settings-page-redesign');
    if(!host){tries++;if(tries<40)setTimeout(inject,150);return;}
    tries=0;busy=true;
    injectStyle();
    /* Hide the entire compiled settings block */
    var orig=host.style.display||'';
    host.style.display='none';host.setAttribute('data-rx-hidden',orig);
    /* Insert our panel as a sibling, before the host */
    var wrap=document.createElement('div');wrap.id=PID;
    host.parentNode.insertBefore(wrap,host);
    loadAll();
    setTimeout(function(){busy=false;},300);
  }

  var moBusy=false;
  var mo=new MutationObserver(function(){
    if(moBusy)return;moBusy=true;
    requestAnimationFrame(function(){
      moBusy=false;
      if(isSettingsPage()){if(!document.getElementById(PID)&&!busy){tries=0;inject();}}
      else{if(document.getElementById(PID))removePanel();}
    });
  });
  mo.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});

  setTimeout(inject,600);
  setTimeout(inject,1400);
  setTimeout(inject,2600);
})();
