/**
 * NomarteMZ · HilltopAds Video VAST
 * Mostra pre-roll com clique para página de destino do anunciante.
 *
 * Uso:
 *   NMZVast.show({ onComplete: function(info){ ... } });
 *   NMZVast.showIfAllowed('chatmz', { onComplete: ... });
 */
(function (global) {
  var VAST_URL = 'https://surefootedpause.com/dnmzFHzTd.G-NSv/Z/GhUF/-eRm/9/ubZ/Ubl/knPhTLcU1iNGDZYw3gNYT/cOtzNozUUu0DNRjmcN2HMGQY';

  // Intervalo mínimo entre anúncios no mesmo browser (ms). 0 = sempre que pedido.
  var COOLDOWN_MS = 3 * 60 * 1000;

  var state = {
    open: false,
    skipSeconds: 15,
    skipReady: false,
    timer: null,
    impressionFired: false,
    clickThrough: null,
    clickTrackers: [],
    impressionUrl: null,
    startTrackers: [],
    onComplete: null
  };

  function firePixel(url) {
    if (!url) return;
    try {
      var u = String(url).replace(/\[ERRORCODE\]/g, '0');
      var img = new Image();
      img.src = u + (u.indexOf('?') >= 0 ? '&' : '?') + '_t=' + Date.now();
    } catch (e) {}
  }

  function parseSkipOffset(str) {
    if (!str) return 15;
    if (/^\d+$/.test(str)) return parseInt(str, 10);
    var p = String(str).split(':').map(Number);
    if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
    if (p.length === 2) return p[0] * 60 + p[1];
    return 15;
  }

  function extractText(node) {
    if (!node) return '';
    return (node.textContent || '').trim();
  }

  function pickMediaFile(xml) {
    var files = Array.prototype.slice.call(xml.querySelectorAll('MediaFile'));
    if (!files.length) return null;
    function score(el) {
      var type = (el.getAttribute('type') || '').toLowerCase();
      var w = parseInt(el.getAttribute('width') || '0', 10);
      var h = parseInt(el.getAttribute('height') || '0', 10);
      var s = 0;
      if (type.indexOf('mp4') >= 0) s += 100;
      if (type.indexOf('webm') >= 0) s += 40;
      // Preferir vertical (9:16 / mobile)
      if (h > w && h >= 500) s += 80;
      else if (h > w) s += 50;
      if (w >= 360 && w <= 1080) s += 15;
      return s;
    }
    files.sort(function (a, b) { return score(b) - score(a); });
    for (var i = 0; i < files.length; i++) {
      var u = extractText(files[i]);
      // limpar lixo caso o parser devolva tags
      u = (u || '').replace(/<!\[CDATA\[/g, '').replace(/\]\]>/g, '').trim();
      var m = u.match(/https?:\/\/[^\s<>"']+/);
      if (m) return m[0];
    }
    return null;
  }

  function ensureUI() {
    if (document.getElementById('nmzVastRoot')) return;
    var css = document.createElement('style');
    css.id = 'nmzVastStyles';
    css.textContent =
      '#nmzVastRoot{position:fixed;inset:0;z-index:999999;background:#000;display:flex;flex-direction:column;align-items:stretch;justify-content:stretch;font-family:system-ui,sans-serif}' +
      '#nmzVastRoot.nmz-hidden{display:none}' +
      '#nmzVastBox{flex:1;display:flex;flex-direction:column;width:100%;height:100%;max-width:100%;background:#000;position:relative}' +
      '#nmzVastHead{position:absolute;left:0;right:0;top:0;z-index:6;display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:linear-gradient(to bottom,rgba(0,0,0,.75),transparent);color:#FFD966;font-size:.78rem;font-weight:800;pointer-events:none}' +
      '#nmzVastHead button{pointer-events:auto}' +
      '#nmzVastPlayer{position:relative;flex:1;width:100%;height:100%;min-height:0;background:#000}' +
      '#nmzVastPlayer video{width:100%;height:100%;object-fit:contain;display:block;background:#000;cursor:pointer}' +
      '#nmzVastPlayer.nmz-vertical video{object-fit:cover}' +
      '#nmzVastSkip{position:absolute;right:12px;bottom:88px;z-index:7;border:0;border-radius:12px;padding:12px 16px;font-weight:800;font-size:.88rem;font-family:inherit;background:rgba(0,0,0,.8);color:#fff;border:1px solid rgba(255,255,255,.3);cursor:pointer}' +
      '#nmzVastSkip.ready{background:linear-gradient(135deg,#4cd964,#2d6a4f);border-color:transparent}' +
      '#nmzVastBottom{position:absolute;left:0;right:0;bottom:0;z-index:7;padding:12px 14px calc(14px + env(safe-area-inset-bottom,0px));background:linear-gradient(to top,rgba(0,0,0,.88),rgba(0,0,0,.35),transparent)}' +
      '#nmzVastMsg{color:#e2e8f0;font-size:.82rem;line-height:1.4;text-align:center;margin-bottom:8px}' +
      '#nmzVastHint{color:#94a3b8;font-size:.7rem;text-align:center;margin-bottom:8px}' +
      '#nmzVastVisit{display:none;width:100%;border:0;border-radius:14px;padding:14px;font-weight:800;font-family:inherit;font-size:.9rem;background:linear-gradient(135deg,#ffd700,#ff6b35);color:#1a1a2e;cursor:pointer}' +
      '#nmzVastClose{background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.25);color:#fff;font-size:1rem;cursor:pointer;padding:6px 12px;border-radius:10px}' +
      '#nmzVastPlayBig{position:absolute;inset:0;z-index:5;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.35);border:0;cursor:pointer}' +
      '#nmzVastPlayBig span{width:72px;height:72px;border-radius:50%;background:rgba(255,215,0,.92);color:#1a1a2e;display:flex;align-items:center;justify-content:center;font-size:2rem;box-shadow:0 8px 28px rgba(0,0,0,.45)}';
    document.head.appendChild(css);

    var root = document.createElement('div');
    root.id = 'nmzVastRoot';
    root.className = 'nmz-hidden';
    root.innerHTML =
      '<div id="nmzVastBox">' +
        '<div id="nmzVastHead"><span>PUBLICIDADE</span><button type="button" id="nmzVastClose" aria-label="Fechar" style="display:none">✕</button></div>' +
        '<div id="nmzVastPlayer">' +
          '<video id="nmzVastVideo" playsinline webkit-playsinline></video>' +
          '<button type="button" id="nmzVastPlayBig" aria-label="Reproduzir"><span>▶</span></button>' +
          '<button type="button" id="nmzVastSkip">Saltar em 15s</button>' +
        '</div>' +
        '<div id="nmzVastBottom">' +
          '<div id="nmzVastMsg">A carregar anúncio…</div>' +
          '<div id="nmzVastHint">Toca no ▶ para reproduzir o vídeo</div>' +
          '<button type="button" id="nmzVastVisit">🔗 Abrir site do anunciante</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);

    document.getElementById('nmzVastSkip').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!state.skipReady) return;
      finish(true);
    });
    document.getElementById('nmzVastVideo').addEventListener('click', onVideoClick);
    document.getElementById('nmzVastPlayBig').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      playVideoOnly();
    });
    document.getElementById('nmzVastClose').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      finish(true);
    });
    document.getElementById('nmzVastVisit').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      openAdvertiser();
    });
  }

  function applyVideoFit(vid) {
    var player = document.getElementById('nmzVastPlayer');
    if (!player || !vid) return;
    var w = vid.videoWidth || 0;
    var h = vid.videoHeight || 0;
    // Vertical ou quase vertical → preencher ecrã (cover)
    if (h > 0 && w > 0 && h >= w * 1.05) {
      player.classList.add('nmz-vertical');
    } else {
      player.classList.remove('nmz-vertical');
    }
  }

  function playVideoOnly() {
    var vid = document.getElementById('nmzVastVideo');
    var big = document.getElementById('nmzVastPlayBig');
    if (!vid) return;
    vid.play().then(function () {
      if (big) big.style.display = 'none';
      setMsg('A reproduzir publicidade…');
      var h = document.getElementById('nmzVastHint');
      if (h) {
        h.textContent = state.clickThrough
          ? 'Para visitar o anunciante usa o botão laranja abaixo — não o vídeo.'
          : 'Vê o anúncio ou salta quando disponível.';
      }
    }).catch(function () {
      if (big) big.style.display = 'flex';
      setMsg('<strong>Toca no ▶</strong> para reproduzir');
    });
  }

  function openAdvertiser() {
    if (!state.clickThrough) return;
    // Só permite abrir destino se o vídeo já começou (evita saltar o anúncio)
    var vid = document.getElementById('nmzVastVideo');
    if (vid && vid.currentTime < 0.5 && vid.paused) {
      setMsg('Primeiro reproduz o anúncio (botão ▶)');
      return;
    }
    state.clickTrackers.forEach(firePixel);
    try {
      window.open(state.clickThrough, '_blank', 'noopener,noreferrer');
    } catch (err) {
      try { window.location.href = state.clickThrough; } catch (e2) {}
    }
  }

  function onVideoClick(e) {
    e.preventDefault();
    e.stopPropagation();
    // Toque no vídeo = APENAS play/pause — nunca redireciona
    var vid = document.getElementById('nmzVastVideo');
    if (!vid) return;
    if (vid.paused || vid.ended) {
      playVideoOnly();
    } else {
      try { vid.pause(); } catch (err) {}
      var big = document.getElementById('nmzVastPlayBig');
      if (big) big.style.display = 'flex';
      setMsg('Pausado — toca no ▶ para continuar');
    }
  }

  function setMsg(t) {
    var m = document.getElementById('nmzVastMsg');
    if (m) m.innerHTML = t;
  }

  function cooldownOk(key) {
    if (!COOLDOWN_MS) return true;
    try {
      var k = 'nmz_vast_cd_' + (key || 'global');
      var last = parseInt(localStorage.getItem(k) || '0', 10);
      if (last && Date.now() - last < COOLDOWN_MS) return false;
    } catch (e) {}
    return true;
  }

  function markCooldown(key) {
    try {
      localStorage.setItem('nmz_vast_cd_' + (key || 'global'), String(Date.now()));
    } catch (e) {}
  }

  function finish(skipped, meta) {
    meta = meta || {};
    var played = !!state.mediaReady;
    if (!state.open) {
      if (typeof state.onComplete === 'function') {
        var cb = state.onComplete;
        state.onComplete = null;
        try { cb({ skipped: !!skipped, shown: false, played: false, error: meta.error || null }); } catch (e) {}
      }
      return;
    }
    clearInterval(state.timer);
    state.open = false;
    var vid = document.getElementById('nmzVastVideo');
    if (vid) {
      try { vid.pause(); } catch (e) {}
      vid.removeAttribute('src');
      try { vid.load(); } catch (e) {}
    }
    var root = document.getElementById('nmzVastRoot');
    if (root) root.classList.add('nmz-hidden');
    document.body.style.overflow = '';

    var cb = state.onComplete;
    state.onComplete = null;
    if (typeof cb === 'function') {
      try {
        cb({
          skipped: !!skipped,
          shown: played,
          played: played,
          error: meta.error || null
        });
      } catch (e) {}
    }
    state.mediaReady = false;
  }

  async function show(opts) {
    opts = opts || {};
    ensureUI();

    if (state.open) {
      if (typeof opts.onComplete === 'function') opts.onComplete({ skipped: false, shown: false, busy: true });
      return;
    }

    state.onComplete = opts.onComplete || null;
    state.open = true;
    state.skipReady = false;
    state.mediaReady = false;
    state.impressionFired = false;
    state.clickThrough = null;
    state.clickTrackers = [];
    state.startTrackers = [];
    state.impressionUrl = null;

    var root = document.getElementById('nmzVastRoot');
    root.classList.remove('nmz-hidden');
    document.body.style.overflow = 'hidden';
    document.getElementById('nmzVastSkip').classList.remove('ready');
    document.getElementById('nmzVastSkip').textContent = 'Saltar em 15s';
    document.getElementById('nmzVastClose').style.display = 'none';
    setMsg('A carregar anúncio…');

    var vastUrl = opts.vastUrl || VAST_URL;

    try {
      var res = await fetch(vastUrl, { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var text = await res.text();
      if (text.indexOf('<VAST') === -1 && text.indexOf('<vast') === -1) throw new Error('Não é VAST');

      var xml = new DOMParser().parseFromString(text, 'text/xml');
      if (xml.querySelector('parsererror')) throw new Error('XML inválido');
      if (!xml.querySelector('Ad')) throw new Error('Sem anúncio (no fill)');

      var mediaUrl = pickMediaFile(xml);
      if (!mediaUrl) throw new Error('Sem MediaFile');

      var linear = xml.querySelector('Linear');
      state.skipSeconds = parseSkipOffset(linear && linear.getAttribute('skipoffset'));

      state.impressionUrl = extractText(xml.querySelector('Impression'));
      state.startTrackers = [];
      xml.querySelectorAll('Tracking[event="start"]').forEach(function (n) {
        var u = extractText(n);
        if (u) state.startTrackers.push(u);
      });

      // Click-through + click tracking
      state.clickThrough = extractText(xml.querySelector('ClickThrough')) || extractText(xml.querySelector('VideoClicks ClickThrough'));
      state.clickTrackers = [];
      xml.querySelectorAll('ClickTracking').forEach(function (n) {
        var u = extractText(n);
        if (u) state.clickTrackers.push(u);
      });

      var vid = document.getElementById('nmzVastVideo');
      // Alguns CDNs bloqueiam hotlink sem referrer
      try { vid.setAttribute('referrerpolicy', 'no-referrer'); } catch (e) {}
      vid.src = mediaUrl;
      vid.load();

      await new Promise(function (resolve, reject) {
        var ok = function () { cleanup(); state.mediaReady = true; resolve(); };
        var bad = function () { cleanup(); reject(new Error('Vídeo falhou a carregar')); };
        function cleanup() {
          vid.removeEventListener('loadedmetadata', ok);
          vid.removeEventListener('error', bad);
        }
        vid.addEventListener('loadedmetadata', ok);
        vid.addEventListener('error', bad);
        // timeout de segurança
        setTimeout(function () {
          if (!state.mediaReady) {
            cleanup();
            reject(new Error('Timeout a carregar vídeo'));
          }
        }, 20000);
      });

      applyVideoFit(vid);
      vid.addEventListener('loadeddata', function () { applyVideoFit(vid); });

      var visitBtn = document.getElementById('nmzVastVisit');
      if (visitBtn) visitBtn.style.display = state.clickThrough ? 'block' : 'none';

      var big = document.getElementById('nmzVastPlayBig');
      setMsg('A preparar o anúncio…');
      var hint = document.getElementById('nmzVastHint');
      if (hint) {
        hint.textContent = state.clickThrough
          ? 'Reproduz o vídeo. O site do anunciante só abre no botão laranja.'
          : 'Reproduz o anúncio até ao fim ou salta quando disponível.';
      }

      try {
        await vid.play();
        if (big) big.style.display = 'none';
        setMsg('A reproduzir publicidade…');
        if (hint) {
          hint.textContent = state.clickThrough
            ? 'Site do anunciante: botão laranja em baixo (não o vídeo).'
            : 'Vê o anúncio ou salta quando o botão estiver disponível.';
        }
      } catch (pe) {
        if (big) big.style.display = 'flex';
        setMsg('<strong>Toca no ▶</strong> para reproduzir o anúncio');
        if (hint) hint.textContent = 'O browser bloqueou o autoplay — toca no botão amarelo ▶. Isso só inicia o vídeo.';
      }

      if (!state.impressionFired) {
        state.impressionFired = true;
        firePixel(state.impressionUrl);
        state.startTrackers.forEach(firePixel);
      }

      var left = state.skipSeconds;
      var skipBtn = document.getElementById('nmzVastSkip');
      skipBtn.textContent = 'Saltar em ' + left + 's';
      clearInterval(state.timer);
      state.timer = setInterval(function () {
        left -= 1;
        if (left <= 0) {
          clearInterval(state.timer);
          state.skipReady = true;
          skipBtn.classList.add('ready');
          skipBtn.textContent = 'Saltar →';
          document.getElementById('nmzVastClose').style.display = 'inline';
        } else {
          skipBtn.textContent = 'Saltar em ' + left + 's';
        }
      }, 1000);

      vid.onended = function () { finish(false); };

    } catch (e) {
      console.warn('[NMZVast]', e);
      setMsg('Anúncio indisponível: ' + (e && e.message ? e.message : e));
      // Fecha e reporta played=false para o jogo poder usar fallback
      setTimeout(function () {
        finish(false, { error: String(e && e.message ? e.message : e) });
      }, 600);
    }
  }

  /**
   * Mostra anúncio só se o cooldown da chave permitir.
   * key exemplos: 'chatmz' | 'roleta' | 'ads' | 'saque'
   */
  function showIfAllowed(key, opts) {
    opts = opts || {};
    if (!cooldownOk(key)) {
      if (typeof opts.onComplete === 'function') {
        opts.onComplete({ skipped: false, shown: false, cooldown: true });
      }
      return;
    }
    var userCb = opts.onComplete;
    opts.onComplete = function (info) {
      if (info && info.shown) markCooldown(key);
      if (typeof userCb === 'function') userCb(info);
    };
    show(opts);
  }

  global.NMZVast = {
    show: show,
    showIfAllowed: showIfAllowed,
    setVastUrl: function (u) { if (u) VAST_URL = u; },
    setCooldownMs: function (ms) { COOLDOWN_MS = Math.max(0, parseInt(ms, 10) || 0); }
  };
})(window);
