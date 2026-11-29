import {
  registrarGastoElegivel,
  carregarEstadoFidelidade,
  resgatarCofreFidelidade,
  reconciliarHistoricoFidelidade,
  isCategoriaElegivel,
} from "../src/features/economia/services/fidelidadeService";
import {
  movimentarMoedas,
  carregarExtratoLocal,
} from "../src/features/economia/services/extratoService";
import { FIDELIDADE_CONFIG } from "../src/config/fidelidade.config";

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FALHA: ${msg}`);
    process.exit(1);
  }
  console.log(`  ✓ ${msg}`);
}

async function runCashbackTests() {
  console.log("\n=======================================================");
  console.log("TESTES E2E: SISTEMA DE CASHBACK & COFRE DE RETORNO");
  console.log("=======================================================");

  const testUid = `test_cashback_user_${Date.now()}`;

  // Mock de localStorage
  const store: Record<string, string> = {};
  (global as any).localStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, val: string) => {
      store[key] = val;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      for (const k of Object.keys(store)) delete store[k];
    },
  };

  (global as any).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  // Inicializa perfil de usuário
  localStorage.setItem(
    "brain_studio_user_v3",
    JSON.stringify({ id: testUid, coins: 1000, name: "Estudante Cashback" })
  );

  console.log("\n[1] Estado Inicial do Clube de Fidelidade:");
  const estado0 = await carregarEstadoFidelidade(testUid);
  assert(estado0.saldoCofre === 0, "Cofre inicial está com 0 moedas");
  assert(estado0.gastoElegivel30d === 0, "Gasto elegível inicial é 0");
  assert(estado0.nivelId === "bronze", "Nível inicial é Bronze");
  assert(estado0.selosDisponiveis === 0, "0 selos disponíveis inicialmente");

  console.log("\n[2] Acúmulo de Cashback em Compras Elegíveis:");

  // Compra 1: Loja (50 moedas)
  const g1 = await registrarGastoElegivel(testUid, 50, "loja", "energia");
  assert(g1.cashbackNoCofre >= 1, `Compra de 50 na loja gerou cashback (+${g1.cashbackNoCofre})`);
  assert(g1.estado.saldoCofre >= 1, `Cofre acumulou moedas (saldo: ${g1.estado.saldoCofre})`);
  assert(g1.estado.gastoElegivel30d === 50, "Gasto elegível 30d agora é 50");

  // Compra 2: Obras Cidade (800 moedas -> deve subir para Prata!)
  const g2 = await registrarGastoElegivel(testUid, 800, "obras_cidade", "biblioteca");
  assert(g2.cashbackNoCofre > 0, `Construção na cidade gerou cashback (+${g2.cashbackNoCofre})`);
  assert(g2.estado.gastoElegivel30d === 850, "Gasto elegível 30d agora é 850");
  assert(g2.estado.nivelId === "prata", "Nível de cliente avançou para Prata (≥ 800)");
  assert(g2.estado.selosDisponiveis >= 8, `Acumulou ${g2.estado.selosDisponiveis} selos (≥ 8)`);

  // Compra 3: Compra pequena (10 moedas) -> deve gerar pelo menos 1 moeda de cashback
  const g3 = await registrarGastoElegivel(testUid, 10, "cosmetico", "pet_badge");
  assert(g3.cashbackNoCofre >= 1, "Compra de 10 moedas gerou pelo menos 1 moeda no cofre");

  console.log("\n[3] Rejeição de Itens Não Elegíveis:");
  const saldoAntesExcluido = g3.estado.saldoCofre;
  const gExcluido = await registrarGastoElegivel(testUid, 100, "loja", "congelar_ofensiva");
  assert(gExcluido.cashbackNoCofre === 0, "Item 'congelar_ofensiva' não gera cashback");
  assert(gExcluido.estado.saldoCofre === saldoAntesExcluido, "Saldo do cofre permaneceu inalterado");

  console.log("\n[4] Resgate de Moedas do Cofre:");
  const saldoCofreAntesResgate = g3.estado.saldoCofre;
  assert(saldoCofreAntesResgate > 0, `Cofre possui saldo para resgate: ${saldoCofreAntesResgate}`);

  const resgate1 = await resgatarCofreFidelidade(testUid, true);
  assert(resgate1.sucesso, `Resgate do cofre realizado com sucesso: ${resgate1.mensagem}`);
  assert(resgate1.valorResgatado === saldoCofreAntesResgate, `Resgatou valor total disponível (${resgate1.valorResgatado})`);
  assert(resgate1.novoSaldoCofre === 0, "Saldo do cofre após resgate total ficou em 0");

  const estadoAposResgate = await carregarEstadoFidelidade(testUid);
  assert(estadoAposResgate.saldoCofre === 0, "Estado persistido do cofre confirma 0");
  assert(estadoAposResgate.resgateSemanaAtual.valor === saldoCofreAntesResgate, "Resgate da semana contabilizado");

  console.log("\n[5] Reconciliação Automática de Gastos Históricos do Extrato:");
  // Simula usuário que gastou moedas no extrato antes de fidelidade ser ativada
  const userRecUid = `test_user_rec_${Date.now()}`;
  await movimentarMoedas(userRecUid, -200, "cidade", "museu", "tx_rec_1", "Construção do Museu");
  await movimentarMoedas(userRecUid, -300, "loja", "item_raro", "tx_rec_2", "Item Raro da Loja");

  const extratoRec = carregarExtratoLocal(userRecUid);
  assert(extratoRec.length === 2, "Extrato do novo usuário possui 2 saídas registradas");

  // Ao carregar fidelidade desse usuário, deve auto-reconciliar
  const estadoRec = await carregarEstadoFidelidade(userRecUid);
  assert(estadoRec.gastoElegivel30d === 500, `Gasto elegível reconciliado com precisão: ${estadoRec.gastoElegivel30d} (esperado: 500)`);
  assert(estadoRec.saldoCofre >= 5, `Cofre recuperou cashback retroativo: ${estadoRec.saldoCofre} moedas`);
  assert(estadoRec.selosTotalAcumulados === 5, `Selos acumulados reconciliados: ${estadoRec.selosTotalAcumulados} (esperado: 5)`);

  console.log("\n=======================================================");
  console.log("🎉 TODOS OS TESTES E2E DE CASHBACK E COFRE PASSARAM COM SUCESSO!");
  console.log("=======================================================\n");
  process.exit(0);
}

runCashbackTests().catch((err) => {
  console.error("Erro nos testes de cashback:", err);
  process.exit(1);
});
