/**
 * NomarteMZ — anúncio central em ecrã completo (iframe 100%)
 * NMZAds.show({ from, onComplete, sec })
 */
(function (global) {
  var CENTRAL_URL = "https://nomartemz.com/anuncio-central.html";

  function ensureOverlay() {
    var ov = document.getElementById("nmz-ad-overlay");
    if (ov) return ov;
    ov = document.createElement("div");
    ov.id = "nmz-ad-overlay";
    ov.setAttribute("style",
      "display:none;position:fixed;inset:0;z-index:2147483646;background:#000;" +
      "width:100%;height:100%;margin:0;padding:0;"
    );
    var iframe = document.createElement("iframe");
    iframe.id = "nmz-ad-iframe";
    iframe.title = "Anúncio NomarteMZ";
    iframe.allow = "autoplay; fullscreen; encrypted-media";
    iframe.setAttribute("allowfullscreen", "true");
    iframe.setAttribute("style",
      "position:absolute;inset:0;width:100%;height:100%;border:0;margin:0;padding:0;background:#000"
    );
    ov.appendChild(iframe);
    document.body.appendChild(ov);
    return ov;
  }

  var pendingCb = null;
  var listening = false;

  function onMessage(ev) {
    var d = ev && ev.data;
    if (!d || d.source !== "nmz-ad-central") return;
    if (d.type === "adComplete") {
      hide();
      var cb = pendingCb;
      pendingCb = null;
      if (typeof cb === "function") {
        try { cb(d); } catch (e) {}
      }
    }
  }

  function show(opts) {
    opts = opts || {};
    pendingCb = opts.onComplete || null;
    if (!listening) {
      window.addEventListener("message", onMessage);
      listening = true;
    }
    try {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    } catch (e) {}
    var ov = ensureOverlay();
    var iframe = document.getElementById("nmz-ad-iframe");
    var q = new URLSearchParams();
    q.set("embed", "1");
    q.set("from", opts.from || "game");
    if (opts.sec) q.set("sec", String(opts.sec));
    iframe.src = (opts.centralUrl || CENTRAL_URL) + "?" + q.toString();
    ov.style.display = "block";
    var ms = (opts.timeoutMs != null) ? opts.timeoutMs : 180000;
    setTimeout(function () {
      if (pendingCb) {
        hide();
        var cb = pendingCb;
        pendingCb = null;
        try { cb({ timeout: true }); } catch (e) {}
      }
    }, ms);
  }

  function hide() {
    var ov = document.getElementById("nmz-ad-overlay");
    var iframe = document.getElementById("nmz-ad-iframe");
    if (iframe) iframe.src = "about:blank";
    if (ov) ov.style.display = "none";
    try {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    } catch (e) {}
  }

  global.NMZAds = { show: show, hide: hide, CENTRAL_URL: CENTRAL_URL };
})(typeof window !== "undefined" ? window : this);
