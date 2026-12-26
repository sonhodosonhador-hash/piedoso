// Função para marcar uma tarefa como concluída (ATÔMICA)
async function marcarTarefaConcluida(userId, tarefaId) {
    const userRef = db.collection("users").doc(userId);

    try {
        return await db.runTransaction(async (transaction) => {

            const doc = await transaction.get(userRef);

            let tarefasConcluidas = [];

            if (doc.exists && doc.data().tarefasConcluidas) {
                tarefasConcluidas = doc.data().tarefasConcluidas;
            }

            console.log(`🔍 Verificando se ${tarefaId} já foi concluída...`);
            console.log(`📋 Tarefas já concluídas:`, tarefasConcluidas);

            if (tarefasConcluidas.includes(tarefaId)) {
                console.log(`⚠️ Tarefa ${tarefaId} JÁ existe no array!`);
                return false; // já foi feita
            }

            tarefasConcluidas.push(tarefaId);
            console.log(`✅ Adicionando ${tarefaId}. Novo array:`, tarefasConcluidas);

            transaction.set(userRef, {
                tarefasConcluidas: tarefasConcluidas
            }, { merge: true });

            return true;
        });

    } catch (error) {
        console.error("❌ Erro ao marcar tarefa:", error);
        return false;
    }
}


// Função para verificar se uma tarefa já foi concluída
async function isTarefaConcluida(userId, tarefaId) {
    const userRef = db.collection("users").doc(userId);

    try {
        const doc = await userRef.get();

        console.log(`🔎 Verificando tarefa ${tarefaId} para usuário ${userId}`);
        console.log(`📄 Documento existe:`, doc.exists);

        if (doc.exists && doc.data().tarefasConcluidas) {
            const tarefas = doc.data().tarefasConcluidas;
            console.log(`📋 Tarefas do usuário:`, tarefas);
            console.log(`🎯 Tarefa ${tarefaId} está no array?`, tarefas.includes(tarefaId));
            return tarefas.includes(tarefaId);
        }

        console.log(`📭 Nenhuma tarefa encontrada para o usuário`);
        return false;

    } catch (error) {
        console.error("❌ Erro ao verificar tarefa:", error);
        return false;
    }
}


// Função para esconder card
function esconderCard(cardId) {
    console.log(`🙈 Tentando esconder card: ${cardId}`);
    const card = document.getElementById(cardId);
    
    if (card) {
        console.log(`✅ Card ${cardId} encontrado. Escondendo...`);
        card.classList.add('card-concluido');
    } else {
        console.error(`❌ Card ${cardId} NÃO encontrado no DOM!`);
    }
}


// BLOQUEIO GLOBAL contra spam de cliques
let processamentoAtivo = false;


// Função principal
async function processarConclusao(userId, tarefaId, valorUSD, cardId, urlOferta = null) {

    // bloqueia múltiplos cliques
    if (processamentoAtivo) {
        console.log(`⏳ Processamento já está ativo. Ignorando clique.`);
        return false;
    }
    
    processamentoAtivo = true;
    console.log(`🚀 Iniciando processamento da tarefa: ${tarefaId}`);

    try {

        const jaConcluida = await isTarefaConcluida(userId, tarefaId);

        if (jaConcluida) {
            console.log(`⚠️ Tarefa ${tarefaId} já concluída!`);
            alert("Você já concluiu esta tarefa anteriormente!");
            esconderCard(cardId);
            return false;
        }

        // abre link da oferta (se existir)
        if (urlOferta) {
            console.log(`🔗 Abrindo link: ${urlOferta}`);
            window.open(urlOferta, '_blank');
        }

        // tenta marcar no banco PRIMEIRO (evita duplicação)
        console.log(`💾 Tentando marcar ${tarefaId} como concluída...`);
        const foiMarcado = await marcarTarefaConcluida(userId, tarefaId);

        if (!foiMarcado) {
            console.log(`❌ Falha ao marcar ${tarefaId}`);
            alert("Tarefa já foi concluída.");
            esconderCard(cardId);
            return false;
        }

        console.log(`✅ Tarefa marcada com sucesso! Atualizando saldo...`);
        // só paga se realmente foi marcada
        const sucesso = await atualizarSaldo(userId, valorUSD);

        if (sucesso) {
            console.log(`💰 Saldo atualizado! +${valorUSD} USD`);
            alert(`Parabéns! Você ganhou +${valorUSD} USD (${usdToMzn(valorUSD).toFixed(2)} MZN)!`);
            esconderCard(cardId);
        } else {
            console.error(`❌ Erro ao atualizar saldo!`);
            alert("Erro ao processar recompensa. Tente novamente.");
        }

        return sucesso;

    } catch (error) {
        console.error("❌ Erro no processamento:", error);
        return false;

    } finally {
        processamentoAtivo = false;
        console.log(`🏁 Processamento finalizado para ${tarefaId}`);
    }
}