/**
 * NomarteMZ — widget global do Assistente
 * Botão fixo canto superior esquerdo + lembrete após tempo na página
 */
(function () {
  if (window.__nmzAssistenteWidget) return;
  window.__nmzAssistenteWidget = true;

  // Não mostrar o widget na própria página do assistente
  var path = (location.pathname || "").toLowerCase();
  if (path.indexOf("assistente") >= 0 || path.indexOf("chatmz-bot") >= 0) return;

  var ASSISTENTE_URL = "assistente.html";
  var IDLE_MS = 45000; // 45 segundos na mesma página
  var STORAGE_KEY = "nmz_bot_slide_last";

  function injectStyles() {
    if (document.getElementById("nmz-assist-style")) return;
    var s = document.createElement("style");
    s.id = "nmz-assist-style";
    s.textContent = [
      "#nmz-assist-btn{",
      "position:fixed;top:14px;left:14px;z-index:99999;",
      "width:52px;height:52px;border-radius:50%;",
      "background:linear-gradient(135deg,#ffd700,#ff6b35);",
      "display:flex;align-items:center;justify-content:center;",
      "font-size:26px;cursor:pointer;text-decoration:none;",
      "box-shadow:0 6px 22px rgba(255,107,53,.45);",
      "border:2px solid rgba(255,255,255,.2);",
      "transition:transform .2s ease, box-shadow .2s ease;",
      "line-height:1;",
      "}",
      "#nmz-assist-btn:hover{transform:scale(1.06);}",
      "#nmz-assist-btn:active{transform:scale(.94);}",
      "#nmz-assist-btn .nmz-dot{",
      "position:absolute;top:-1px;right:-1px;width:12px;height:12px;",
      "background:#4cd964;border-radius:50%;border:2px solid #0a0a12;",
      "}",
      "#nmz-assist-slide{",
      "position:fixed;top:74px;left:14px;z-index:99998;",
      "max-width:min(300px,calc(100vw - 28px));",
      "background:rgba(22,33,62,.97);",
      "border:1px solid rgba(255,215,0,.35);",
      "border-radius:14px;padding:12px 14px;",
      "box-shadow:0 10px 32px rgba(0,0,0,.45);",
      "font-family:Poppins,system-ui,sans-serif;",
      "color:#e2e8f0;font-size:13px;line-height:1.45;",
      "opacity:0;transform:translateY(-8px);pointer-events:none;",
      "transition:opacity .35s ease, transform .35s ease;",
      "}",
      "#nmz-assist-slide.show{",
      "opacity:1;transform:translateY(0);pointer-events:auto;",
      "}",
      "#nmz-assist-slide strong{color:#FFD966;}",
      "#nmz-assist-slide .nmz-actions{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;}",
      "#nmz-assist-slide a.nmz-go{",
      "display:inline-block;padding:7px 12px;border-radius:10px;",
      "background:linear-gradient(135deg,#ffd700,#ff6b35);",
      "color:#1a1a2e;font-weight:800;font-size:12px;text-decoration:none;",
      "}",
      "#nmz-assist-slide button.nmz-x{",
      "border:1px solid rgba(255,255,255,.15);background:transparent;",
      "color:#94a3b8;border-radius:10px;padding:7px 10px;font-size:12px;cursor:pointer;",
      "}",
      "@media (max-width:480px){",
      "  #nmz-assist-btn{top:10px;left:10px;width:48px;height:48px;font-size:24px;}",
      "  #nmz-assist-slide{top:66px;left:10px;}",
      "}"
    ].join("");
    document.head.appendChild(s);
  }

  function openAssistente() {
    window.location.href = ASSISTENTE_URL;
  }

  function injectButton() {
    if (document.getElementById("nmz-assist-btn")) return;
    var a = document.createElement("a");
    a.id = "nmz-assist-btn";
    a.href = ASSISTENTE_URL;
    a.title = "Assistente NomarteMZ";
    a.setAttribute("aria-label", "Abrir assistente NomarteMZ");
    a.innerHTML = '🤖<span class="nmz-dot"></span>';
    a.addEventListener("click", function (e) {
      e.preventDefault();
      openAssistente();
    });
    document.body.appendChild(a);
  }

  function canShowSlide() {
    try {
      var last = parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10);
      // no máximo 1 slide a cada 30 minutos neste dispositivo
      if (Date.now() - last < 30 * 60 * 1000) return false;
    } catch (e) {}
    return true;
  }

  function showSlide() {
    if (!canShowSlide()) return;
    if (document.getElementById("nmz-assist-slide")) return;

    var box = document.createElement("div");
    box.id = "nmz-assist-slide";
    box.innerHTML =
      "<div>Tens alguma dúvida? Pergunta ao <strong>bot da NomarteMZ</strong> — ele ajuda com tarefas, saque, AdSense, jogos e mais.</div>" +
      '<div class="nmz-actions">' +
      '<a class="nmz-go" href="' + ASSISTENTE_URL + '">Falar com o bot</a>' +
      '<button type="button" class="nmz-x">Agora não</button>' +
      "</div>";

    document.body.appendChild(box);
    requestAnimationFrame(function () {
      box.classList.add("show");
    });

    try {
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
    } catch (e) {}

    box.querySelector(".nmz-x").addEventListener("click", function () {
      box.classList.remove("show");
      setTimeout(function () {
        if (box.parentNode) box.parentNode.removeChild(box);
      }, 350);
    });
    box.querySelector(".nmz-go").addEventListener("click", function (e) {
      e.preventDefault();
      openAssistente();
    });

    // auto-esconde aos 12s
    setTimeout(function () {
      if (!box.parentNode) return;
      box.classList.remove("show");
      setTimeout(function () {
        if (box.parentNode) box.parentNode.removeChild(box);
      }, 350);
    }, 12000);
  }

  function startIdleTimer() {
    var timer = setTimeout(showSlide, IDLE_MS);
    var resetEvents = ["click", "touchstart", "keydown", "scroll"];
    // não reinicia o timer a cada scroll (evita nunca mostrar) — só cancela se o user interagir nos primeiros segundos
    function onFirstInteraction() {
      clearTimeout(timer);
      timer = setTimeout(showSlide, IDLE_MS);
      resetEvents.forEach(function (ev) {
        document.removeEventListener(ev, onFirstInteraction, true);
      });
    }
    // Após o primeiro ciclo, se o user estiver parado, mostra o slide
  }

  function boot() {
    injectStyles();
    injectButton();
    setTimeout(showSlide, IDLE_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
