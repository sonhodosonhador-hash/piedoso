(function (global) {
  function gerarCodigoRef(uid) {
    var base = (uid || Math.random().toString(36)).replace(/[^a-zA-Z0-9]/g, '');
    var tail = base.slice(-6).toUpperCase();
    if (tail.length < 4) tail = (Math.random().toString(36).slice(2, 8) || 'XXXXXX').toUpperCase();
    return 'NMZ' + tail;
  }
  function lerRefDaURL() {
    try {
      var q = new URLSearchParams(window.location.search);
      return (q.get('ref') || q.get('codigo') || q.get('invite') || '').trim().toUpperCase();
    } catch (e) { return ''; }
  }
  function guardarRefLocal(codigo) {
    if (!codigo) return;
    try { localStorage.setItem('nmz_ref', String(codigo).toUpperCase()); } catch (e) {}
  }
  function obterRefLocal() {
    try { return (localStorage.getItem('nmz_ref') || '').toUpperCase(); } catch (e) { return ''; }
  }
  function limparRefLocal() {
    try { localStorage.removeItem('nmz_ref'); } catch (e) {}
  }
  function linkConvite(codigo) {
    try {
      return location.origin.replace(/\/$/, '') + '/login.html?ref=' + encodeURIComponent(codigo);
    } catch (e) {
      return 'login.html?ref=' + encodeURIComponent(codigo);
    }
  }
  async function processarAposRegisto(db, user, codigoUsado) {
    if (!user || !db) return null;
    var userRef = db.collection('users').doc(user.uid);
    var snap = await userRef.get();
    var data = snap.exists ? (snap.data() || {}) : {};
    var updates = {};
    var codigoProprio = data.codigoRef;
    if (!codigoProprio) {
      codigoProprio = gerarCodigoRef(user.uid);
      for (var t = 0; t < 3; t++) {
        var q = await db.collection('users').where('codigoRef', '==', codigoProprio).limit(1).get();
        if (q.empty) break;
        codigoProprio = gerarCodigoRef(user.uid + t + Date.now());
      }
      updates.codigoRef = codigoProprio;
    }
    var codigo = (codigoUsado || obterRefLocal() || '').toUpperCase().trim();
    if (codigo && !data.indicadoPor && codigo !== (codigoProprio || '').toUpperCase()) {
      var refQuery = await db.collection('users').where('codigoRef', '==', codigo).limit(1).get();
      if (!refQuery.empty) {
        var refDoc = refQuery.docs[0];
        if (refDoc.id !== user.uid) {
          updates.indicadoPor = codigo;
          updates.indicadoPorUid = refDoc.id;
          var refData = refDoc.data() || {};
          var referidos = Array.isArray(refData.referidos) ? refData.referidos.slice() : [];
          if (referidos.indexOf(user.uid) === -1) {
            referidos.push(user.uid);
            await refDoc.ref.set({ referidos: referidos, referidosCount: referidos.length }, { merge: true });
          }
        }
      }
      limparRefLocal();
    }
    if (Object.keys(updates).length) await userRef.set(updates, { merge: true });
    return codigoProprio;
  }
  /* Comissão de 10% sobre ganhos DESACTIVADA.
     O sistema de convites mantém apenas 50 MT nos 3 primeiros saques do convidado (saque.html + admin). */
  async function pagarComissaoIndicacao(db, userUid, valorUSDGanho, descricaoOrigem) {
    return; // 10% desactivado
  }
  global.NMZReferral = {
    gerarCodigoRef: gerarCodigoRef, lerRefDaURL: lerRefDaURL, guardarRefLocal: guardarRefLocal,
    obterRefLocal: obterRefLocal, limparRefLocal: limparRefLocal, linkConvite: linkConvite,
    processarAposRegisto: processarAposRegisto, pagarComissaoIndicacao: pagarComissaoIndicacao
  };
})(window);
