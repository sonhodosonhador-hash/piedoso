// Fallback se firebase-config não definiu auth/db
(function () {
  try {
    if (typeof auth === "undefined" && typeof firebase !== "undefined") {
      auth = firebase.auth();
    }
    if (typeof db === "undefined" && typeof firebase !== "undefined") {
      db = firebase.firestore();
    }
  } catch (e) { console.error("Firebase auth/db:", e); }
})();

// ============================================================
// SISTEMA DE 30 DIAS PARA JOGOS
// ============================================================

function calcularDiasRestantes(dataInicio) {
    if (!dataInicio) return 30;
    const inicio = new Date(dataInicio);
    const agora = new Date();
    const diffMs = agora - inicio;
    const diffDias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return Math.max(0, 30 - diffDias);
}

function jogoEstaAtivo(dataInicio) {
    if (!dataInicio) return true;
    return calcularDiasRestantes(dataInicio) > 0;
}

function formatarTempoRestante(dias) {
    if (dias === 0) return "⏰ Expirou!";
    if (dias === 1) return "⏱️ 1 dia restante";
    if (dias < 7) return `⏱️ ${dias} dias restantes`;
    return `⏱️ ${dias} dias`;
}

async function iniciarJogoAutomaticamente(userId) {
    try {
        const userRef = firebase.firestore().collection("users").doc(userId);
        const doc = await userRef.get();
        const data = doc.data() || {};
        const jogos = data.jogos || {};
        
        if (!jogos.fruit_merge || !jogos.fruit_merge.iniciadoEm) {
            jogos.fruit_merge = {
                iniciadoEm: new Date().toISOString(),
                concluido: false,
                diasRestantes: 30,
                nivelInicio: 1
            };
            
            await userRef.update({ jogos: jogos });
            console.log('✅ Contagem de 30 dias iniciada!');
            return true;
        }
        return false;
    } catch(e) {
        console.error('Erro ao iniciar contagem:', e);
        return false;
    }
}


// ============================================================
// Verifica se o utilizador já teve pelo menos 1 saque PAGO
// ============================================================
async function utilizadorJaSacouPago(userId, userData) {
    userData = userData || {};
    if (userData.primeiroSaquePago || userData.saquePago) return true;
    if (typeof userData.saquesPagos === "number" && userData.saquesPagos > 0) return true;

    if (Array.isArray(userData.historico)) {
        for (var i = 0; i < userData.historico.length; i++) {
            var h = userData.historico[i] || {};
            var st = String(h.status || "").toLowerCase();
            var tipo = String(h.tipo || "").toLowerCase();
            var desc = String(h.descricao || "").toLowerCase();
            if (tipo === "saque" && (st === "pago" || st === "paid" || st === "aprovado")) return true;
            if (desc.indexOf("saque") >= 0 && (desc.indexOf(" pago") >= 0 || desc.endsWith("pago") || desc.indexOf("pago ·") >= 0 || desc.indexOf("pago ·") >= 0)) return true;
            if (desc.indexOf("saque") >= 0 && desc.indexOf("pago") >= 0 && desc.indexOf("rejeitado") < 0) return true;
        }
    }

    try {
        var dbRef = (typeof db !== "undefined") ? db : firebase.firestore();
        var snap = await dbRef.collection("saques").where("userId", "==", userId).limit(30).get();
        if (snap.empty) {
            snap = await dbRef.collection("saques").where("uid", "==", userId).limit(30).get();
        }
        var ok = false;
        snap.forEach(function (doc) {
            var st = String((doc.data() || {}).status || "").toLowerCase();
            if (st === "pago" || st === "paid" || st === "aprovado" || st === "concluido" || st === "concluído") ok = true;
        });
        return ok;
    } catch (e) {
        console.warn("utilizadorJaSacouPago", e);
        return false;
    }
}

// ============================================================
// AUTH - VERIFICAÇÃO DO USUÁRIO
// ============================================================

if (typeof auth === "undefined" || typeof db === "undefined") {
    console.error("auth/db em falta — verifique js/firebase-config.js");
    var c0 = document.getElementById("pesquisas-grid");
    if (c0) c0.innerHTML = '<div style="color:#ff6b6b;padding:20px;text-align:center;">Erro de configuração Firebase (auth/db). Atualize a página.</div>';
} else {
auth.onAuthStateChanged(async (user) => {
    if (!user) {
        window.location.href = "login.html";
        return;
    }

    console.log("Usuário autenticado:", user.uid);

    const userRef = db.collection("users").doc(user.uid);

    try {
        const doc = await userRef.get();
        let userData = doc.data() || {};

        // Garantir que o objeto tarefas exista
        if (!userData.tarefas) {
            await userRef.set({ tarefas: {} }, { merge: true });
            userData.tarefas = {};
        }

        // ====================== PESQUISA SOBRE MIM ======================
        const container = document.getElementById("pesquisas-grid");

        if (!container) {
            console.error("Container 'pesquisas-grid' não encontrado no DOM!");
            return;
        }

        // Se NÃO fez a pesquisa Sobre Mim ainda
        if (!userData.tarefas.sobre_mim) {
            console.log("Renderizando card 'Sobre Mim'...");

            container.innerHTML = `
                <div class="survey-card-freecash" id="card-sobre-mim" style="
                    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
                    border: 2px solid #e94560;
                    border-radius: 20px;
                    padding: 20px;
                    box-shadow: 0 8px 32px rgba(233, 69, 96, 0.3);
                    position: relative;
                    overflow: hidden;
                ">
                    <div style="
                        position: absolute;
                        top: -50px;
                        right: -50px;
                        width: 150px;
                        height: 150px;
                        background: radial-gradient(circle, rgba(233, 69, 96, 0.2) 0%, transparent 70%);
                        border-radius: 50%;
                    "></div>
                    
                    <div class="card-header-freecash" style="position: relative; z-index: 1;">
                        <div class="stars-freecash" style="color: #ffd700; font-size: 1rem;">
                            ⭐⭐⭐⭐⭐ <span style="color: #e94560; font-weight: 700;">(4.8)</span>
                        </div>
                        <div style="
                            background: linear-gradient(90deg, #e94560, #c23152);
                            padding: 6px 16px;
                            border-radius: 40px;
                            font-size: 0.75rem;
                            font-weight: 700;
                            color: white;
                            letter-spacing: 0.5px;
                        ">🎯 PRIMEIRA TAREFA</div>
                    </div>

                    <div class="survey-info-freecash" style="position: relative; z-index: 1; margin-top: 15px;">
                        <div style="
                            display: flex;
                            align-items: center;
                            gap: 8px;
                            background: rgba(233, 69, 96, 0.15);
                            padding: 8px 16px;
                            border-radius: 60px;
                            border: 1px solid rgba(233, 69, 96, 0.3);
                        ">
                            <span style="font-size: 1.2rem;">⏱️</span>
                            <span style="color: #ff6b6b; font-weight: 600;">5 min</span>
                        </div>

                        <div style="text-align: right;">
                            <div style="
                                font-size: 1.4rem;
                                font-weight: 800;
                                background: linear-gradient(135deg, #ffd700, #ffaa00);
                                -webkit-background-clip: text;
                                background-clip: text;
                                color: transparent;
                            ">+0.20 USD</div>
                            <div style="
                                color: #4cd964;
                                font-weight: 700;
                                font-size: 0.85rem;
                            ">+12.78 MZN</div>
                        </div>
                    </div>

                    <div style="
                        background: rgba(255, 255, 255, 0.05);
                        backdrop-filter: blur(10px);
                        padding: 15px;
                        border-radius: 16px;
                        margin: 15px 0;
                        border-left: 4px solid #e94560;
                        position: relative;
                        z-index: 1;
                    ">
                        <p style="margin: 0; line-height: 1.6;">
                            <span style="font-size: 1.3rem;">📝</span> 
                            <strong style="color: #ffffff; font-size: 1.05rem;">Sobre Mim</strong><br>
                            <span style="color: #b0b8c8;">Responda 15 perguntas rápidas sobre você e ganhe uma recompensa inicial incrível!</span>
                        </p>
                    </div>

                    <button class="btn-participate-freecash" id="btn-sobre-mim" style="
                        width: 100%;
                        background: linear-gradient(90deg, #e94560, #c23152);
                        border: none;
                        border-radius: 60px;
                        padding: 14px;
                        font-weight: 700;
                        font-size: 1rem;
                        color: white;
                        cursor: pointer;
                        position: relative;
                        z-index: 1;
                        box-shadow: 0 4px 15px rgba(233, 69, 96, 0.4);
                        transition: all 0.3s ease;
                        letter-spacing: 0.5px;
                    " onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 6px 20px rgba(233, 69, 96, 0.6)';" 
                       onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 4px 15px rgba(233, 69, 96, 0.4)';">
                        🚀 Participar Agora
                    </button>
                </div>
            `;

            setTimeout(() => {
                const btn = document.getElementById("btn-sobre-mim");
                if (btn) {
                    btn.addEventListener("click", function(e) {
                        e.preventDefault();
                        btn.style.opacity = "0.7";
                        btn.textContent = "⏳ Abrindo...";
                        btn.disabled = true;
                        window.location.href = "pesquisa.html";
                    });
                }
            }, 100);
            
            return;
        }

        // ==================== SE SOBRE MIM JÁ FOI FEITO ====================
        console.log("Sobre Mim já concluído - carregando tarefas e jogos...");

        // ==================== TAREFAS ====================
        const tarefas = [
            {
                id: "card-youtube",
                tarefaKey: "youtube_completed",
                titulo: "Seguir Canal YouTube",
                descricao: "Inscreva-se no canal NomarteMZ no YouTube e ganhe recompensa imediata.",
                recompensaUSD: 0.10,
                recompensaMZN: 6.39,
                tempo: "1 min",
                link: "oferta-youtube.html",
                emojiIcon: "📺",
                gradient: "linear-gradient(135deg, #1a0a0a 0%, #2d0a0a 50%, #4a0a0a 100%)",
                borderColor: "#ff0000",
                glowColor: "rgba(255, 0, 0, 0.3)",
                buttonGradient: "linear-gradient(90deg, #ff0000, #cc0000)",
                buttonText: "▶️ Seguir canal →"
            },
            {
                id: "card-facebook",
                tarefaKey: "facebook_completed",
                titulo: "Seguir Página Facebook",
                descricao: "Siga a página NomarteMZ no Facebook e ganhe esta recompensa especial.",
                recompensaUSD: 0.10,
                recompensaMZN: 6.39,
                tempo: "1 min",
                link: "oferta-facebook.html",
                emojiIcon: "👍",
                gradient: "linear-gradient(135deg, #0a1a3a 0%, #0d2857 50%, #0f3460 100%)",
                borderColor: "#1877f2",
                glowColor: "rgba(24, 119, 242, 0.3)",
                buttonGradient: "linear-gradient(90deg, #1877f2, #0d65d9)",
                buttonText: "👍 Seguir página →"
            },
            {
                id: "card-video-saque",
                tarefaKey: "video_saque_completed",
                titulo: "🎥 Vídeo de Saque",
                descricao: "Grave um vídeo curto a contar a sua experiência e ganhe uma recompensa extra de 30 MT.",
                recompensaUSD: 0.47,
                recompensaMZN: 30.00,
                tempo: "2 min",
                link: "video-saque.html",
                requerSaque: true,
                emojiIcon: "🎥",
                gradient: "linear-gradient(135deg, #2a0a1a 0%, #3d0a2a 50%, #1a0a12 100%)",
                borderColor: "#e94560",
                glowColor: "rgba(233, 69, 96, 0.3)",
                buttonGradient: "linear-gradient(90deg, #e94560, #c23152)",
                buttonText: "🎥 Gravar vídeo →"
            }
        ];

        // ==================== JOGOS ====================
        const jogos = [
            {
                id: "card-safari-match",
                tarefaKey: "safari_match_completed",
                titulo: "🦁 Safari Match",
                descricao: "Combine animais africanos e complete níveis! Ganhe até 958,50 MT em missões.",
                recompensaUSD: 15.00,
                link: "safari-match.html",
                emojiIcon: "🦁",
                gradient: "linear-gradient(135deg, #2a1a0a 0%, #3d2a12 50%, #1a1208 100%)",
                borderColor: "#ffa500",
                glowColor: "rgba(255, 165, 0, 0.5)",
                buttonGradient: "linear-gradient(90deg, #ff8c00, #ffa500)",
                buttonText: "▶️ Jogar agora",
                estrelas: 4.9,
                totalRecompensa: "958.50",
                isSafari: true
            },
            {
                id: "card-fruit-merge",
                tarefaKey: "fruit_merge_completed",
                titulo: "🍉 Fruit Merge",
                descricao: "Jogue Fruit Merge no seu celular e ganhe recompensas! Complete missões para ganhar prêmios.",
                recompensaUSD: 7.82,
                link: "missoes.html",
                emojiIcon: "🍉",
                gradient: "linear-gradient(135deg, #1a2a1a 0%, #0d2818 50%, #0a3d1a 100%)",
                borderColor: "#4cd964",
                glowColor: "rgba(76, 217, 100, 0.4)",
                buttonGradient: "linear-gradient(90deg, #2D6A4F, #1B4D3E)",
                buttonText: "⬇️ Baixar APK",
                estrelas: 4.7,
                totalRecompensa: "500.00",
                isSafari: false
            },
            {
                id: "card-bottle-match",
                tarefaKey: "bottle_match_completed",
                titulo: "Bottle Match",
                descricao: "",
                recompensaUSD: 3.91,
                link: "#",
                emojiIcon: "🧪",
                imagem: "https://garrafa.nomarte.workers.dev/imagem.png",
                gradient: "linear-gradient(135deg, #2a1040 0%, #1a0a2e 100%)",
                borderColor: "#c77dff",
                glowColor: "rgba(199, 125, 255, 0.35)",
                buttonGradient: "linear-gradient(90deg, #9b5de5, #7c3aed)",
                buttonText: "Em breve",
                estrelas: 4.8,
                totalRecompensa: "250.00",
                isSafari: false,
                emBreve: true,
                compact: true
            },
            {
                id: "card-arrow-match",
                tarefaKey: "arrow_match_completed",
                titulo: "Arrow Match",
                descricao: "",
                recompensaUSD: 23.47,
                link: "#",
                emojiIcon: "🏹",
                imagem: "https://garrafa.nomarte.workers.dev/arrow.png",
                gradient: "linear-gradient(135deg, #0a1a2a 0%, #0d2840 100%)",
                borderColor: "#4cc9f0",
                glowColor: "rgba(76, 201, 240, 0.35)",
                buttonGradient: "linear-gradient(90deg, #4cc9f0, #4361ee)",
                buttonText: "Em breve",
                estrelas: 4.9,
                totalRecompensa: "1500.00",
                isSafari: false,
                emBreve: true,
                compact: true
            }
        ];

        const tarefasConcluidas = {
            youtube_completed: !!(userData.tarefas && userData.tarefas.youtube_completed),
            facebook_completed: !!(userData.tarefas && userData.tarefas.facebook_completed),
            video_saque_completed: !!(userData.tarefas && userData.tarefas.video_saque_completed)
        };
        const jogosConcluidos = {
            fruit_merge_completed: !!(userData.tarefas && userData.tarefas.fruit_merge_completed),
            safari_match_completed: !!(userData.tarefas && userData.tarefas.safari_match_completed),
            bottle_match_completed: !!(userData.tarefas && userData.tarefas.bottle_match_completed),
            arrow_match_completed: !!(userData.tarefas && userData.tarefas.arrow_match_completed)
        };

        // Prova social (vídeo saque) visível para TODOS — sem exigir saque prévio
        // Só mostra "Vídeo de Saque" se já teve saque PAGO
        let jaSacouPago = false;
        try {
            jaSacouPago = await utilizadorJaSacouPago(user.uid, userData);
        } catch (eS) {
            console.warn(eS);
            jaSacouPago = !!(userData.primeiroSaquePago || userData.saquePago);
        }
        console.log("Saque pago?", jaSacouPago);

        const tarefasPendentes = tarefas.filter(function (t) {
            if (tarefasConcluidas[t.tarefaKey]) return false;
            // Card de prova social: só quem já recebeu saque pago
            if (t.requerSaque && !jaSacouPago) return false;
            return true;
        });
        const jogosPendentes = jogos.filter(function (j) {
            return !jogosConcluidos[j.tarefaKey];
        });

        let html = "";

        // ---- JOGOS ----
        if (jogosPendentes.length > 0) {
            const jogosData = (userData.jogos || {});
            const niveisData = (userData.niveis || {});
            const fruitMergeData = jogosData.fruit_merge || {};
            const dataInicio = fruitMergeData.iniciadoEm || null;
            const concluido = !!fruitMergeData.concluido;
            const diasRestantes = calcularDiasRestantes(dataInicio);
            const jogoAtivo = jogoEstaAtivo(dataInicio);
            const nivel1Completado = niveisData["1"] === true;

            // Inicia contagem 30 dias sem reload (evita ecrã em branco)
            if (!dataInicio && nivel1Completado) {
                try { await iniciarJogoAutomaticamente(user.uid); } catch (e0) { console.warn(e0); }
            }

            html += '<div style="margin-bottom:30px;">';
            html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">';
            html += '<h2 style="color:#fff;font-size:1.1rem;font-weight:700;">🎮 Jogos</h2>';
            html += '<span style="color:#718096;font-size:0.7rem;">' + jogosPendentes.length + ' disponíveis</span>';
            html += '</div>';

            var jogosNormais = jogosPendentes.filter(function (j) { return !j.compact; });
            var jogosCompact = jogosPendentes.filter(function (j) { return !!j.compact; });

            jogosNormais.forEach(function (jogo) {
                var isSafari = !!jogo.isSafari;
                var statusBadge = "🎯 Disponível";
                var statusCor = "#4cd964";
                var botaoOk = true;
                var mensagem = "";
                var textoBtn = jogo.buttonText || "▶️ Jogar";
                var progresso = 0;

                if (jogo.emBreve) {
                    statusBadge = "⏳ Em breve";
                    statusCor = "#a78bfa";
                    botaoOk = false;
                    mensagem = "Disponível em breve";
                    textoBtn = "⏳ Em breve";
                    progresso = 0;
                } else if (isSafari) {
                    statusBadge = "🔥 Disponível";
                    statusCor = "#ffa500";
                    mensagem = "Combine animais e complete missões";
                    textoBtn = "▶️ Jogar agora";
                    progresso = 100;
                } else if (concluido) {
                    statusBadge = "✅ Concluído";
                    statusCor = "#4cd964";
                    mensagem = "🎉 Missão completa!";
                    textoBtn = "✅ Concluído";
                    progresso = 100;
                } else if (dataInicio && !jogoAtivo) {
                    statusBadge = "⏰ Expirado";
                    statusCor = "#ff6b6b";
                    botaoOk = false;
                    mensagem = "⏰ Prazo de 30 dias expirou!";
                    textoBtn = "⏰ Expirado";
                    progresso = 100;
                } else if (dataInicio && jogoAtivo) {
                    statusBadge = "⏱️ " + diasRestantes + " dias";
                    statusCor = "#ffd700";
                    mensagem = formatarTempoRestante(diasRestantes);
                    textoBtn = "🎮 Continuar Jogando";
                    progresso = Math.min(100, ((30 - diasRestantes) / 30) * 100);
                } else {
                    statusBadge = "🎯 Disponível";
                    statusCor = "#4cd964";
                    mensagem = "📱 Baixe o APK e jogue o Nível 1!";
                    textoBtn = "🎯 Ver Missões";
                    progresso = 0;
                }

                var tempoLabel = isSafari
                    ? "Sem prazo de 30 dias"
                    : (dataInicio ? (diasRestantes + " dias restantes") : (nivel1Completado ? "Contagem iniciada!" : "Complete o Nível 1"));
                var badgeTextColor = statusCor === "#ffd700" ? "#1a1a2e" : "white";
                var opacity = (!isSafari && (concluido || (dataInicio && !jogoAtivo))) ? "0.6" : "1";
                var bar1 = (!isSafari && dataInicio && !jogoAtivo && !concluido) ? "#ff6b6b" : (isSafari ? "#ffa500" : "#4cd964");
                var bar2 = (!isSafari && dataInicio && !jogoAtivo && !concluido) ? "#ff1493" : (isSafari ? "#ff8c00" : "#2D6A4F");

                html += '<div class="game-card" style="background:' + jogo.gradient + ';border:2px solid ' + jogo.borderColor + ';border-radius:20px;padding:18px;box-shadow:0 8px 32px ' + jogo.glowColor + ';position:relative;overflow:hidden;margin-bottom:16px;cursor:' + (botaoOk ? "pointer" : "default") + ';opacity:' + opacity + ';" onclick="window.location.href=\'' + jogo.link + '\'">';
                html += '<div style="position:absolute;top:12px;right:12px;background:' + statusCor + ';padding:4px 14px;border-radius:40px;font-size:0.6rem;font-weight:800;color:' + badgeTextColor + ';z-index:2;">' + statusBadge + '</div>';
                html += '<div style="position:relative;z-index:1;display:flex;align-items:center;gap:6px;padding-right:80px;">';
                html += '<span style="color:#ffd700;">⭐</span><span style="color:#fff;font-weight:600;font-size:0.85rem;">' + (jogo.estrelas || "4.8") + '</span>';
                html += '<span style="color:#718096;font-size:0.6rem;margin-left:4px;">(1.2k avaliações)</span></div>';
                if (jogo.imagem) {
                    html += '<div style="position:relative;z-index:1;margin-top:10px;border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.12);aspect-ratio:16/10;background:#0a0a12;">';
                    html += '<img src="' + jogo.imagem + '" alt="' + jogo.titulo + '" style="width:100%;height:100%;object-fit:cover;display:block;" loading="lazy">';
                    html += '</div>';
                }
                html += '<div style="position:relative;z-index:1;margin-top:8px;">';
                html += '<div style="font-size:1.35rem;display:flex;align-items:center;gap:10px;color:#fff;font-weight:700;"><span style="font-size:2rem;">' + jogo.emojiIcon + '</span> ' + jogo.titulo + '</div>';
                html += '<div style="font-size:0.9rem;color:#b0b8c8;margin-top:4px;">' + jogo.descricao + '</div></div>';
                html += '<div style="position:relative;z-index:1;margin-top:10px;"><span style="display:inline-block;background:rgba(255,255,255,0.05);padding:4px 14px;border-radius:40px;font-size:0.75rem;color:' + statusCor + ';font-weight:600;">' + mensagem + '</span></div>';
                html += '<div style="position:relative;z-index:1;margin-top:10px;background:rgba(255,255,255,0.05);border-radius:10px;height:6px;overflow:hidden;">';
                html += '<div style="width:' + progresso + '%;height:100%;background:linear-gradient(90deg,' + bar1 + ',' + bar2 + ');border-radius:10px;"></div></div>';
                html += '<div style="position:relative;z-index:1;display:flex;justify-content:space-between;font-size:0.6rem;color:#718096;margin-top:4px;"><span>🏆 Jogadores ativos</span><span>⏱️ ' + tempoLabel + '</span></div>';
                html += '<div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;margin-top:14px;flex-wrap:wrap;gap:10px;">';
                html += '<div style="background:rgba(76,217,100,0.2);padding:6px 18px;border-radius:40px;border:2px solid rgba(76,217,100,0.3);">';
                html += '<span style="color:#4cd964;font-weight:800;font-size:1.15rem;">+ ' + jogo.totalRecompensa + '</span>';
                html += '<span style="color:#4cd964;font-size:0.7rem;font-weight:600;"> MZN</span>';
                html += '<span style="color:#ffd700;font-size:0.7rem;font-weight:700;margin-left:6px;">($' + Number(jogo.recompensaUSD).toFixed(2) + ')</span></div>';
                html += '<button type="button" style="background:' + (botaoOk ? jogo.buttonGradient : "#252B36") + ';border:none;border-radius:60px;padding:10px 28px;font-weight:700;font-size:0.9rem;color:' + (botaoOk ? "white" : "#718096") + ';cursor:' + (botaoOk ? "pointer" : "not-allowed") + ';" onclick="event.stopPropagation();window.location.href=\'' + jogo.link + '\'">' + textoBtn + '</button>';
                html += '</div></div>';
            });

            if (jogosCompact.length > 0) {
                html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">';
                jogosCompact.forEach(function (jogo) {
                    var est = (jogo.estrelas != null ? Number(jogo.estrelas).toFixed(1).replace(".", ",") : "4,8");
                    var msg = (jogo.titulo || "Este jogo") + " estará disponível em breve.";
                    html += '<div role="button" tabindex="0" style="background:#12141c;border:1px solid ' + (jogo.borderColor || "#333") + ';border-radius:16px;overflow:hidden;position:relative;box-shadow:0 6px 20px ' + (jogo.glowColor || "rgba(0,0,0,.3)") + ';cursor:pointer;" onclick="alert(\'' + msg.replace(/'/g, "\\'") + '\')">';
                    html += '<div style="position:relative;width:100%;aspect-ratio:1/1;background:#0a0a12;overflow:hidden;">';
                    if (jogo.imagem) {
                        html += '<img src="' + jogo.imagem + '" alt="' + jogo.titulo + '" style="width:100%;height:100%;object-fit:cover;display:block;">';
                    } else {
                        html += '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:2.5rem;background:' + (jogo.gradient || "#222") + ';">' + (jogo.emojiIcon || "🎮") + '</div>';
                    }
                    html += '<div style="position:absolute;left:8px;right:8px;bottom:8px;text-align:center;background:linear-gradient(90deg,#7c3aed,#e94560);color:#fff;font-size:0.78rem;font-weight:900;padding:7px 10px;border-radius:10px;letter-spacing:0.3px;box-shadow:0 4px 14px rgba(0,0,0,.45);text-transform:uppercase;">⏳ Em breve</div>';
                    html += '</div>';
                    html += '<div style="padding:10px 10px 12px;">';
                    html += '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">';
                    html += '<span style="color:#ffd700;font-size:0.72rem;font-weight:700;">▶ ' + est + ' ★</span>';
                    html += '</div>';
                    html += '<div style="color:#fff;font-weight:700;font-size:0.88rem;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + jogo.titulo + '</div>';
                    html += '<div style="color:#4cd964;font-weight:800;font-size:1rem;margin-top:6px;">' + jogo.totalRecompensa + ' <span style="font-size:0.7rem;font-weight:700;">MZN</span></div>';
                    html += '<div style="color:#ffd700;font-size:0.72rem;font-weight:700;margin-top:2px;">$' + Number(jogo.recompensaUSD).toFixed(2) + '</div>';
                    html += '</div></div>';
                });
                html += '</div>';
            }

            

            html += '</div>';
        }

        // ---- TAREFAS (inclui prova social para TODOS) ----
        if (tarefasPendentes.length > 0) {
            html += '<div style="margin-bottom:30px;">';
            html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px;">';
            html += '<h2 style="color:#fff;font-size:1.1rem;font-weight:700;">📋 Tarefas Disponíveis</h2>';
            html += '<span style="color:#718096;font-size:0.7rem;">' + tarefasPendentes.length + ' disponíveis</span>';
            html += '</div>';

            tarefasPendentes.forEach(function (tarefa) {
                html += '<div class="survey-card-freecash" style="background:' + tarefa.gradient + ';border:2px solid ' + tarefa.borderColor + ';border-radius:20px;padding:18px;box-shadow:0 8px 32px ' + tarefa.glowColor + ';position:relative;overflow:hidden;margin-bottom:16px;">';
                html += '<div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">';
                html += '<div style="display:flex;align-items:center;gap:8px;flex:1;min-width:180px;">';
                html += '<span style="font-size:1.5rem;">' + tarefa.emojiIcon + '</span>';
                html += '<div><div style="color:#fff;font-weight:600;font-size:0.95rem;">' + tarefa.titulo + '</div>';
                html += '<div style="color:#b0b8c8;font-size:0.75rem;">' + tarefa.descricao + '</div></div></div>';
                html += '<div style="text-align:right;">';
                html += '<div style="color:#ffd700;font-weight:700;font-size:0.9rem;">+' + Number(tarefa.recompensaUSD).toFixed(2) + ' USD</div>';
                html += '<div style="color:#4cd964;font-weight:600;font-size:0.75rem;">+' + Number(tarefa.recompensaMZN).toFixed(2) + ' MZN</div>';
                html += '<div style="color:#718096;font-size:0.6rem;">' + tarefa.tempo + '</div></div></div>';
                html += '<button type="button" onclick="window.location.href=\'' + tarefa.link + '\'" style="width:100%;margin-top:12px;background:' + tarefa.buttonGradient + ';border:none;border-radius:60px;padding:10px;font-weight:700;font-size:0.85rem;color:white;cursor:pointer;box-shadow:0 4px 15px ' + tarefa.glowColor + ';">' + tarefa.buttonText + '</button>';
                html += '</div>';
            });

            html += '</div>';
        }

        // ---- PARCEIROS (sempre) ----
        html += `
            <div style="margin-bottom: 30px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
                    <h2 style="color:#fff; font-size:1.1rem; font-weight:700;">🤝 Parceiros</h2>
                    <span style="color:#718096; font-size:0.7rem;">Ganhe mais com nossos parceiros</span>
                </div>
                <div style="
                    background: linear-gradient(135deg, #0d1a2b 0%, #1a1040 50%, #2a1040 100%);
                    border: 2px solid #7c3aed;
                    border-radius: 20px;
                    padding: 20px;
                    box-shadow: 0 8px 32px rgba(124, 58, 237, 0.35);
                    position: relative;
                    overflow: hidden;
                    cursor: pointer;
                " onclick="window.location.href='cpx-research.html'">
                    <div style="position:absolute;top:12px;right:12px;background:linear-gradient(90deg,#7c3aed,#6d28d9);padding:4px 14px;border-radius:40px;font-size:0.6rem;font-weight:700;color:white;z-index:2;">🏆 Parceiro Oficial</div>
                    <div style="position:relative;z-index:1;display:flex;align-items:center;gap:12px;margin-bottom:8px;">
                        <span style="font-size:2.5rem;">📊</span>
                        <div>
                            <div style="color:#fff;font-size:1.2rem;font-weight:700;">CPX Research</div>
                            <div style="color:#b0b8c8;font-size:0.7rem;margin-top:2px;">⭐⭐⭐⭐⭐ (4.8) • 2.5k+ usuários</div>
                        </div>
                    </div>
                    <p style="position:relative;z-index:1;color:#b0b8c8;font-size:0.9rem;line-height:1.6;margin:10px 0;">
                        <strong style="color:#c4b5fd;">Responda inquéritos de mercado</strong> e ganhe dinheiro com a
                        <strong style="color:#a78bfa;">CPX Research</strong>. O pagamento é feito diretamente pela CPX!
                    </p>
                    <div style="position:relative;z-index:1;display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;">
                        <span style="background:rgba(124,58,237,0.15);padding:6px 14px;border-radius:40px;color:#c4b5fd;font-size:0.75rem;">⏱️ 5-15 min</span>
                        <span style="background:rgba(124,58,237,0.15);padding:6px 14px;border-radius:40px;color:#c4b5fd;font-size:0.75rem;">💰 Pagamento direto</span>
                        <span style="background:rgba(76,217,100,0.15);padding:6px 14px;border-radius:40px;color:#4cd964;font-size:0.75rem;">🆓 100% gratuito</span>
                    </div>
                    <button type="button" style="width:100%;margin-top:14px;background:linear-gradient(90deg,#7c3aed,#6d28d9,#5b21b6);border:none;border-radius:60px;padding:14px;font-weight:700;font-size:1rem;color:white;cursor:pointer;">🚀 Acessar CPX Research</button>
                </div>
            </div>
        `;

        if (tarefasPendentes.length === 0 && jogosPendentes.length === 0) {
            html += '<div style="text-align:center;padding:40px 20px;background:linear-gradient(135deg,#1a2a1a 0%,#0d2818 50%,#0a3d1a 100%);border-radius:20px;border:2px solid #4cd964;"><div style="font-size:60px;margin-bottom:15px;">🎉</div><h2 style="color:#4cd964;margin-bottom:10px;">Parabéns!</h2><p style="color:#b0b8c8;">Você já completou todas as tarefas e jogos disponíveis!</p></div>';
        }

        if (!html) {
            html = '<div style="color:#b0b8c8;text-align:center;padding:24px;">Nenhuma tarefa disponível no momento.</div>';
        }
        container.innerHTML = html;

    } catch (error) {
        console.error("Erro ao carregar dados do usuário:", error);
        try {
            var cErr = document.getElementById("pesquisas-grid");
            if (cErr) {
                cErr.innerHTML = '<div style="color:#ff6b6b;padding:20px;text-align:center;">Erro ao carregar. Atualize a página.<br><small style="color:#718096;">' + (error && error.message ? error.message : "") + '</small></div>';
            }
        } catch (e2) {}
    }
});
}
