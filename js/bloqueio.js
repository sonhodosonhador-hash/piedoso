/* ============================================================
   BLOQUEIO.JS — Conta bloqueada (modal em qualquer página interna)
   Incluir DEPOIS do Firebase Auth + Firestore carregados.
   ============================================================ */
(function () {
  var EMAIL_SUPORTE_PADRAO = "contacto@nomartemz.com";

  function criarModalBloqueio(titulo, texto, email) {
    var existente = document.getElementById("modalBloqueioGlobal");
    if (existente) existente.remove();

    var style = document.getElementById("styleBloqueioGlobal");
    if (!style) {
      style = document.createElement("style");
      style.id = "styleBloqueioGlobal";
      style.textContent =
        "#modalBloqueioGlobal{position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:999999;display:flex;align-items:center;justify-content:center;padding:20px;font-family:Poppins,system-ui,sans-serif}" +
        "#modalBloqueioGlobal .box{background:#1a1a2e;border:2px solid #e74c3c;border-radius:22px;padding:28px 22px;max-width:440px;width:100%;box-shadow:0 20px 60px rgba(231,76,60,0.35);text-align:center;animation:bloqueioFade .35s ease}" +
        "@keyframes bloqueioFade{from{opacity:0;transform:scale(0.94)}to{opacity:1;transform:scale(1)}}" +
        "#modalBloqueioGlobal .icon{font-size:3.5rem;margin-bottom:10px}" +
        "#modalBloqueioGlobal h2{color:#ff6b6b;font-size:1.3rem;font-weight:800;margin-bottom:14px}" +
        "#modalBloqueioGlobal .motivo{background:rgba(231,76,60,0.12);border:1px solid rgba(231,76,60,0.35);border-radius:12px;padding:14px;color:#ff8a8a;font-size:0.9rem;line-height:1.6;margin-bottom:16px;text-align:left;white-space:pre-wrap;max-height:280px;overflow-y:auto}" +
        "#modalBloqueioGlobal .info{color:#cbd5e1;font-size:0.88rem;line-height:1.65;margin-bottom:18px}" +
        "#modalBloqueioGlobal .email{display:inline-block;background:rgba(255,215,0,0.12);border:1px solid rgba(255,215,0,0.35);border-radius:10px;padding:8px 14px;color:#FFD966;font-weight:700;font-size:0.95rem;margin:6px 0 16px;word-break:break-all}" +
        "#modalBloqueioGlobal .btn{width:100%;padding:14px;border:none;border-radius:12px;background:linear-gradient(135deg,#ffd700,#ff6b35);color:#1a1a2e;font-weight:800;font-size:1rem;cursor:pointer;font-family:inherit;margin-bottom:8px}" +
        "#modalBloqueioGlobal .btn:active{transform:scale(0.97)}" +
        "#modalBloqueioGlobal .btn-sair{background:rgba(255,255,255,0.06);color:#cbd5e1;border:1px solid rgba(255,255,255,0.1)}";
      document.head.appendChild(style);
    }

    var em = email || EMAIL_SUPORTE_PADRAO;
    var modal = document.createElement("div");
    modal.id = "modalBloqueioGlobal";
    modal.innerHTML =
      '<div class="box">' +
        '<div class="icon">🚫</div>' +
        '<h2>' + (titulo || "Conta bloqueada") + '</h2>' +
        '<div class="motivo">' + (texto || "A tua conta foi bloqueada pela equipa de moderação.") + '</div>' +
        '<div class="info">Para recuperar o acesso, entra em contacto através do email:</div>' +
        '<div class="email">✉️ ' + em + '</div>' +
        '<button type="button" class="btn" onclick="window.location.href=\'mailto:' + em + '?subject=Recuperacao%20de%20conta%20bloqueada\'">📧 Enviar email</button>' +
        '<button type="button" class="btn btn-sair" onclick="fazerLogoutBloqueio()">Sair da conta</button>' +
      '</div>';
    document.body.appendChild(modal);
    document.body.style.overflow = "hidden";
  }

  function removerModalBloqueio() {
    var m = document.getElementById("modalBloqueioGlobal");
    if (m) m.remove();
    document.body.style.overflow = "";
  }

  window.fazerLogoutBloqueio = function () {
    try {
      if (window.firebase && firebase.auth) {
        firebase.auth().signOut().then(function () {
          try { localStorage.clear(); } catch (e) {}
          window.location.href = "login.html";
        });
      } else {
        window.location.href = "login.html";
      }
    } catch (e) {
      window.location.href = "login.html";
    }
  };

  function verificarBloqueio(user) {
    if (!user) { removerModalBloqueio(); return; }
    try {
      firebase.firestore().collection("users").doc(user.uid).onSnapshot(function (snap) {
        if (!snap.exists) { removerModalBloqueio(); return; }
        var d = snap.data() || {};
        // true / "true" / 1
        if (d.bloqueado === true || d.bloqueado === "true" || d.bloqueado === 1) {
          var titulo = d.avisoBloqueioTitulo || "Conta bloqueada";
          var texto = d.avisoBloqueioTexto || d.motivoBloqueio || "A tua conta foi bloqueada pela equipa de moderação.";
          var email = d.emailSuporte || EMAIL_SUPORTE_PADRAO;
          criarModalBloqueio(titulo, texto, email);
        } else {
          removerModalBloqueio();
        }
      }, function (err) {
        console.warn("bloqueio.js:", err.message);
      });
    } catch (e) {
      console.warn("bloqueio.js:", e);
    }
  }

  function arrancar() {
    if (!window.firebase || !firebase.auth) {
      setTimeout(arrancar, 300);
      return;
    }
    firebase.auth().onAuthStateChanged(function (user) {
      verificarBloqueio(user);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancar);
  } else {
    arrancar();
  }
})();
