/**
 * NomarteMZ — Sistema de notificações (sino 🛎️)
 * Coleção Firestore: notificacoes
 * Campos: alvo ('todos' | userId), titulo, mensagem, tipo, link, criadoEm
 */
(function (global) {
  'use strict';

  var SEEN_KEY = 'nmz_notif_seen_em';
  var READ_IDS_KEY = 'nmz_notif_read_ids';
  var MAX_LIST = 40;
  var unsubscribers = [];
  var lista = [];
  var uidAtual = null;
  var painelAberto = false;

  function getSeen() {
    try { return parseInt(localStorage.getItem(SEEN_KEY) || '0', 10) || 0; } catch (e) { return 0; }
  }
  function setSeen(ts) {
    try { localStorage.setItem(SEEN_KEY, String(ts || Date.now())); } catch (e) {}
  }
  function getReadIds() {
    try { return JSON.parse(localStorage.getItem(READ_IDS_KEY) || '[]') || []; } catch (e) { return []; }
  }
  function markReadId(id) {
    var ids = getReadIds();
    if (ids.indexOf(id) < 0) {
      ids.push(id);
      if (ids.length > 200) ids = ids.slice(-200);
      try { localStorage.setItem(READ_IDS_KEY, JSON.stringify(ids)); } catch (e) {}
    }
  }

  function tsOf(n) {
    if (!n) return 0;
    if (n.criadoEm && n.criadoEm.toDate) {
      try { return n.criadoEm.toDate().getTime(); } catch (e) {}
    }
    if (n.criadoEmMs) return Number(n.criadoEmMs) || 0;
    if (n.criadoEmISO) return new Date(n.criadoEmISO).getTime() || 0;
    return 0;
  }

  function contarNaoLidas() {
    var seen = getSeen();
    var read = getReadIds();
    var c = 0;
    for (var i = 0; i < lista.length; i++) {
      var n = lista[i];
      if (uidAtual && n.fromUid && n.fromUid === uidAtual) continue;
      var t = tsOf(n);
      if (read.indexOf(n.id) >= 0) continue;
      if (t > seen) c++;
    }
    return c;
  }

  function atualizarBadge() {
    var n = contarNaoLidas();
    var badge = document.getElementById('nmzNotifBadge');
    if (!badge) return;
    badge.textContent = n > 99 ? '99+' : String(n);
    if (n > 0) badge.classList.add('show');
    else badge.classList.remove('show');
  }

  function iconTipo(tipo) {
    var m = {
      chat: '💬', saldo: '💰', compra: '🛒', saque: '🏦',
      admin: '📢', sistema: '🔔', roleta: '🎰', missao: '🎯'
    };
    return m[tipo] || '🛎️';
  }

  function formatHora(t) {
    if (!t) return '';
    try {
      return new Date(t).toLocaleString('pt-MZ', {
        day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
      });
    } catch (e) { return ''; }
  }

  function renderLista() {
    var box = document.getElementById('nmzNotifList');
    if (!box) return;
    if (!lista.length) {
      box.innerHTML = '<div class="nmz-notif-empty">Sem notificações por agora.</div>';
      return;
    }
    var seen = getSeen();
    var read = getReadIds();
    var html = '';
    for (var i = 0; i < lista.length; i++) {
      var n = lista[i];
      if (uidAtual && n.fromUid && n.fromUid === uidAtual) continue;
      var t = tsOf(n);
      var isNew = t > seen && read.indexOf(n.id) < 0;
      html += '<button type="button" class="nmz-notif-item' + (isNew ? ' nova' : '') + '" data-id="' + n.id + '" data-link="' + (n.link || '') + '">';
      html += '<div class="nmz-notif-ico">' + iconTipo(n.tipo) + '</div>';
      html += '<div class="nmz-notif-body">';
      html += '<div class="nmz-notif-tit">' + esc(n.titulo || 'Notificação') + '</div>';
      html += '<div class="nmz-notif-msg">' + esc(n.mensagem || '') + '</div>';
      html += '<div class="nmz-notif-hora">' + formatHora(t) + '</div>';
      html += '</div></button>';
    }
    box.innerHTML = html;
    box.querySelectorAll('.nmz-notif-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        var link = btn.getAttribute('data-link') || '';
        markReadId(id);
        btn.classList.remove('nova');
        atualizarBadge();
        if (link) {
          try { location.href = link; } catch (e) {}
        }
      });
    });
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function mergeListas(a, b) {
    var map = {};
    (a || []).concat(b || []).forEach(function (n) {
      if (n && n.id) map[n.id] = n;
    });
    var out = Object.keys(map).map(function (k) { return map[k]; });
    out.sort(function (x, y) { return tsOf(y) - tsOf(x); });
    return out.slice(0, MAX_LIST);
  }

  function injetarUI() {
    if (document.getElementById('nmzNotifBell')) return;

    var style = document.createElement('style');
    style.id = 'nmzNotifCSS';
    style.textContent = [
      '#nmzNotifBell{position:fixed;top:14px;right:14px;z-index:99950;width:46px;height:46px;border-radius:50%;',
      'border:1px solid rgba(255,184,0,.35);background:rgba(22,38,61,.95);color:#FFD966;font-size:1.25rem;',
      'cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;',
      'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}',
      '#nmzNotifBell:active{transform:scale(.94)}',
      '#nmzNotifBadge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;',
      'border-radius:10px;background:#e74c3c;color:#fff;font-size:.65rem;font-weight:800;',
      'display:none;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(231,76,60,.5);',
      'font-family:Poppins,system-ui,sans-serif}',
      '#nmzNotifBadge.show{display:inline-flex}',
      '#nmzNotifPanel{position:fixed;top:68px;right:12px;width:min(360px,calc(100vw - 24px));max-height:70vh;',
      'z-index:99951;background:#16263d;border:1px solid rgba(255,184,0,.25);border-radius:16px;',
      'box-shadow:0 16px 40px rgba(0,0,0,.45);display:none;flex-direction:column;overflow:hidden;',
      'font-family:Poppins,system-ui,sans-serif}',
      '#nmzNotifPanel.open{display:flex}',
      '.nmz-notif-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;',
      'border-bottom:1px solid rgba(255,255,255,.08)}',
      '.nmz-notif-head strong{color:#FFD966;font-size:.95rem}',
      '.nmz-notif-head button{border:0;background:rgba(255,255,255,.08);color:#cfd8e3;border-radius:8px;',
      'padding:6px 10px;cursor:pointer;font-size:.72rem;font-weight:700}',
      '#nmzNotifList{overflow-y:auto;padding:8px;flex:1}',
      '.nmz-notif-empty{text-align:center;color:#8892a4;padding:28px 12px;font-size:.85rem}',
      '.nmz-notif-item{width:100%;text-align:left;display:flex;gap:10px;padding:10px;border:0;',
      'background:rgba(255,255,255,.03);border-radius:12px;margin-bottom:6px;cursor:pointer;color:#e2e8f0}',
      '.nmz-notif-item.nova{background:rgba(255,184,0,.1);border:1px solid rgba(255,184,0,.2)}',
      '.nmz-notif-ico{font-size:1.2rem;flex-shrink:0;line-height:1.2}',
      '.nmz-notif-tit{font-weight:700;font-size:.82rem;color:#fff}',
      '.nmz-notif-msg{font-size:.75rem;color:#a0aec0;margin-top:2px;line-height:1.35}',
      '.nmz-notif-hora{font-size:.65rem;color:#718096;margin-top:4px}'
    ].join('');
    document.head.appendChild(style);

    var bell = document.createElement('button');
    bell.id = 'nmzNotifBell';
    bell.type = 'button';
    bell.setAttribute('aria-label', 'Notificações');
    bell.innerHTML = '🛎️<span id="nmzNotifBadge">0</span>';
    document.body.appendChild(bell);

    var panel = document.createElement('div');
    panel.id = 'nmzNotifPanel';
    panel.innerHTML =
      '<div class="nmz-notif-head">' +
      '<strong>Notificações</strong>' +
      '<div style="display:flex;gap:6px">' +
      '<button type="button" id="nmzNotifMarkAll">Marcar lidas</button>' +
      '<button type="button" id="nmzNotifClose">✕</button>' +
      '</div></div>' +
      '<div id="nmzNotifList"><div class="nmz-notif-empty">A carregar...</div></div>';
    document.body.appendChild(panel);

    bell.addEventListener('click', function (e) {
      e.stopPropagation();
      painelAberto = !painelAberto;
      panel.classList.toggle('open', painelAberto);
      if (painelAberto) {
        setSeen(Date.now());
        renderLista();
        atualizarBadge();
      }
    });
    document.getElementById('nmzNotifClose').onclick = function () {
      painelAberto = false;
      panel.classList.remove('open');
    };
    document.getElementById('nmzNotifMarkAll').onclick = function () {
      setSeen(Date.now());
      lista.forEach(function (n) { markReadId(n.id); });
      renderLista();
      atualizarBadge();
    };
    document.addEventListener('click', function (e) {
      if (!painelAberto) return;
      if (panel.contains(e.target) || bell.contains(e.target)) return;
      painelAberto = false;
      panel.classList.remove('open');
    });
  }

  function mapDocs(snap) {
    var arr = [];
    snap.forEach(function (doc) {
      var d = doc.data() || {};
      d.id = doc.id;
      arr.push(d);
    });
    return arr;
  }

  function iniciar(db, uid) {
    if (!db || !uid) return;
    uidAtual = uid;
    injetarUI();

    unsubscribers.forEach(function (u) { try { u(); } catch (e) {} });
    unsubscribers = [];

    var mine = [];
    var todos = [];

    function refresh() {
      lista = mergeListas(mine, todos);
      renderLista();
      atualizarBadge();
    }

    try {
      var u1 = db.collection('notificacoes')
        .where('alvo', '==', uid)
        .orderBy('criadoEm', 'desc')
        .limit(30)
        .onSnapshot(function (snap) {
          mine = mapDocs(snap);
          refresh();
        }, function (err) {
          console.warn('notif user:', err && err.message);
          // fallback sem orderBy
          db.collection('notificacoes').where('alvo', '==', uid).limit(30)
            .onSnapshot(function (snap) {
              mine = mapDocs(snap);
              refresh();
            });
        });
      unsubscribers.push(u1);
    } catch (e) { console.warn(e); }

    try {
      var u2 = db.collection('notificacoes')
        .where('alvo', '==', 'todos')
        .orderBy('criadoEm', 'desc')
        .limit(30)
        .onSnapshot(function (snap) {
          todos = mapDocs(snap);
          refresh();
        }, function (err) {
          console.warn('notif todos:', err && err.message);
          db.collection('notificacoes').where('alvo', '==', 'todos').limit(30)
            .onSnapshot(function (snap) {
              todos = mapDocs(snap);
              refresh();
            });
        });
      unsubscribers.push(u2);
    } catch (e) { console.warn(e); }

    try {
      var u3 = db.collection('notificacoes')
        .where('alvo', '==', 'chat')
        .orderBy('criadoEm', 'desc')
        .limit(20)
        .onSnapshot(function (snap) {
          var chatDocs = mapDocs(snap);
          lista = mergeListas(lista, chatDocs);
          renderLista();
          atualizarBadge();
        }, function (err) {
          db.collection('notificacoes').where('alvo', '==', 'chat').limit(20)
            .onSnapshot(function (snap) {
              lista = mergeListas(lista, mapDocs(snap));
              renderLista();
              atualizarBadge();
            });
        });
      unsubscribers.push(u3);
    } catch (e) { console.warn(e); }
  }

  /** Helper para outras páginas criarem notificação */
  async function criarNotificacao(db, opts) {
    if (!db || !opts) return null;
    var ref = db.collection('notificacoes').doc();
    var row = {
      alvo: opts.alvo || 'todos',
      titulo: opts.titulo || 'NomarteMZ',
      mensagem: opts.mensagem || '',
      tipo: opts.tipo || 'sistema',
      link: opts.link || '',
      fromUid: opts.fromUid || null,
      criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
      criadoEmMs: Date.now(),
      criadoEmISO: new Date().toISOString()
    };
    await ref.set(row);
    return ref.id;
  }

  global.NMZNotificacoes = {
    iniciar: iniciar,
    criar: criarNotificacao,
    atualizarBadge: atualizarBadge
  };

  // Auto-start se Firebase + auth já existirem
  function tentarAuto() {
    try {
      if (!global.firebase || !firebase.apps || !firebase.apps.length) return;
      var db = firebase.firestore();
      firebase.auth().onAuthStateChanged(function (user) {
        if (user) iniciar(db, user.uid);
      });
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(tentarAuto, 400); });
  } else {
    setTimeout(tentarAuto, 400);
  }
})(window);
