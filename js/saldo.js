// js/saldo.js
// Centraliza saldo + histórico + multiplicador x2 (Dobrar 24h)
// NOTA: comissão de indicação NÃO é paga aqui (sistema de convites = 50 MT nos saques)
// ESCRITAS: o navegador nunca escreve no Firestore. Tudo passa pela Edge Function (Supabase hyper-api).

const TAXA_CAMBIO = 63.9;

function usdToMzn(usd) {
    return parseFloat((usd * TAXA_CAMBIO).toFixed(2));
}

function mznToUsd(mzn) {
    return parseFloat((mzn / TAXA_CAMBIO).toFixed(4));
}

/**
 * Lê dobrarAte do documento do user e devolve multiplicador (1 ou 2).
 */
function obterMultiplicador(data) {
    if (!data || !data.dobrarAte) return 1;
    var t = 0;
    try {
        if (data.dobrarAte.toDate) t = data.dobrarAte.toDate().getTime();
        else if (typeof data.dobrarAte === 'number') t = data.dobrarAte;
        else t = new Date(data.dobrarAte).getTime() || 0;
    } catch (e) {
        t = 0;
    }
    return t > Date.now() ? 2 : 1;
}

// Chamada autenticada ao servidor (Supabase hyper-api)
async function chamarUserAPI(action, dados) {
    const user = firebase.auth().currentUser;
    if (!user) throw new Error("Sessão expirada");
    const token = await user.getIdToken();
    const res = await fetch("https://blcxcnqssycmmefoiasl.supabase.co/functions/v1/hyper-api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify(Object.assign({ action: action }, dados || {}))
    });
    let data = {};
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error(data.error || "Erro no servidor.");
    return data;
}

function carregarSaldo() {
    firebase.auth().onAuthStateChanged((user) => {
        if (!user) return;

        const userRef = firebase.firestore().collection("users").doc(user.uid);

        userRef.onSnapshot((doc) => {
            if (!doc.exists) {
                if (!window.__nmzPerfilPedido) {
                    window.__nmzPerfilPedido = true;
                    chamarUserAPI("criar_perfil").catch(function (e) { console.error("criar_perfil:", e); window.__nmzPerfilPedido = false; });
                }
                return;
            }

            const data = doc.data();
            let saldoUSD = parseFloat(data.saldoUSD);
            let saldoMZN = parseFloat(data.saldoMZN);
            if (isNaN(saldoUSD) && !isNaN(saldoMZN)) saldoUSD = saldoMZN / TAXA_CAMBIO;
            if (isNaN(saldoMZN) && !isNaN(saldoUSD)) saldoMZN = saldoUSD * TAXA_CAMBIO;
            if (isNaN(saldoUSD)) saldoUSD = 0;
            if (isNaN(saldoMZN)) saldoMZN = 0;

            const elUSD = document.getElementById("saldoUSD");
            const elMZN = document.getElementById("saldoMZN");
            if (elUSD) elUSD.textContent = saldoUSD.toFixed(2);
            if (elMZN) elMZN.textContent = saldoMZN.toFixed(2);

        }, (error) => {
            console.error("Erro ao carregar saldo:", error);
        });
    });
}

/**
 * Adiciona ganho em USD (o servidor aplica o x2, os limites e grava).
 * Usar SEMPRE esta função (tarefas, pesquisas, CPX client-side, etc.).
 */
async function adicionarGanho(valorUSD, tipo = "outros", descricao = "Ganho recebido") {
    if (!valorUSD || valorUSD <= 0) return false;
    if (!firebase.auth().currentUser) return false;
    try {
        const r = await chamarUserAPI("ganho", { moeda: "USD", valor: parseFloat(valorUSD), tipo: tipo, descricao: descricao });
        console.log('✅ Ganho $' + r.valorUSD + ' (' + tipo + ') mult=' + r.mult);
        return true;
    } catch (error) {
        console.error("❌ Erro ao adicionar ganho:", error);
        return false;
    }
}

/**
 * Adiciona ganho em MZN (útil para jogos: Safari Match, Fruit Merge).
 */
async function adicionarGanhoMZN(valorMZN, tipo = "jogo", descricao = "Ganho do jogo") {
    if (!valorMZN || valorMZN <= 0) return false;
    if (!firebase.auth().currentUser) return false;
    try {
        const r = await chamarUserAPI("ganho", { moeda: "MZN", valor: parseFloat(valorMZN), tipo: tipo, descricao: descricao });
        console.log('✅ Ganho ' + r.valorMZN + ' MT (' + tipo + ') mult=' + r.mult);
        return true;
    } catch (error) {
        console.error("❌ Erro ao adicionar ganho MZN:", error);
        return false;
    }
}

/**
 * DESATIVADA no navegador: creditar outro utilizador a partir do cliente é inseguro
 * (qualquer pessoa podia chamar esta função na consola). Postbacks CPX têm de chegar
 * ao SERVIDOR (Edge Function), nunca passar por uma página.
 */
async function adicionarGanhoParaUid(uid, valorUSD, tipo, descricao) {
    console.error("adicionarGanhoParaUid foi desativada no cliente. Use um postback no servidor.");
    return false;
}

document.addEventListener("DOMContentLoaded", carregarSaldo);

window.chamarUserAPI = window.chamarUserAPI || chamarUserAPI;
window.carregarSaldo = carregarSaldo;
window.adicionarGanho = adicionarGanho;
window.adicionarGanhoMZN = adicionarGanhoMZN;
window.adicionarGanhoParaUid = adicionarGanhoParaUid;
window.usdToMzn = usdToMzn;
window.mznToUsd = mznToUsd;
window.obterMultiplicador = obterMultiplicador;
window.TAXA_CAMBIO = TAXA_CAMBIO;
