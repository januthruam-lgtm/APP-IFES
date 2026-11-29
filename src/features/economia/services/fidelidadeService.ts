/**
 * Brain Studio - Serviço do Programa de Fidelidade Acadêmica
 * Gestão de níveis por janela móvel (30 dias), cofre de retorno com teto de 500 moedas,
 * selos de colecionador, vales-desconto e metas semanais.
 */

import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { FIDELIDADE_CONFIG } from "../../../config/fidelidade.config";
import { movimentarMoedas, carregarExtratoLocal } from "./extratoService";

export interface EstadoFidelidadeUsuario {
  uid: string;
  nivelId: "bronze" | "prata" | "ouro" | "safira" | "diamante";
  gastoElegivel30d: number;
  saldoCofre: number;
  selosDisponiveis: number;
  selosTotalAcumulados: number;
  itensSelosDesbloqueados: string[];
  gastoSemanaAtual: number;
  chaveSemanaAtual: string;
  resgateSemanaAtual: {
    valor: number;
    resgatesCount: number;
    ultimaDataIso?: string;
  };
  metasSemanaisConcluidas: string[];
  valesDesconto: Array<{
    id: string;
    nivel: string;
    percentual: number;
    expiraEm: string;
    usado: boolean;
  }>;
}

const STORAGE_KEY_FIDELIDADE_PREFIX = "brain_studio_fidelidade_v1";

/**
 * Retorna a chave canônica da semana civil (ISO week) no fuso America/Sao_Paulo
 * Formato: "AAAA-WSS" (ex: "2026-W43")
 */
export function obterChaveSemanaSaoPaulo(data = new Date()): string {
  // Ajusta a data para o fuso horário America/Sao_Paulo
  const spDateStr = data.toLocaleDateString("en-CA", {
    timeZone: FIDELIDADE_CONFIG.FUSO_HORARIO,
  }); // YYYY-MM-DD
  const [year, month, day] = spDateStr.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1, day));

  // Segunda-feira como primeiro dia da semana ISO
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = target.getTime();
  target.setUTCMonth(0, 1);
  if (target.getUTCDay() !== 4) {
    target.setUTCMonth(0, 1 + ((4 - target.getUTCDay() + 7) % 7));
  }
  const weekNumber = 1 + Math.ceil((firstThursday - target.getTime()) / 604800000);
  return `${year}-W${String(weekNumber).padStart(2, "0")}`;
}

/**
 * Retorna o nível de cliente baseado no gasto elegível acumulado nos últimos 30 dias
 */
export function calcularNivelFidelidade(gasto30d: number) {
  const niveis = [...FIDELIDADE_CONFIG.NIVEIS_CLIENTE].reverse();
  const nivelEncontrado = niveis.find((n) => gasto30d >= n.gastoMinimo30d);
  return nivelEncontrado || FIDELIDADE_CONFIG.NIVEIS_CLIENTE[0];
}

/**
 * Estado padrão inicial do usuário no programa
 */
export function criarEstadoFidelidadePadrao(uid: string): EstadoFidelidadeUsuario {
  const chaveSemana = obterChaveSemanaSaoPaulo();
  return {
    uid,
    nivelId: "bronze",
    gastoElegivel30d: 0,
    saldoCofre: 0,
    selosDisponiveis: 0,
    selosTotalAcumulados: 0,
    itensSelosDesbloqueados: [],
    gastoSemanaAtual: 0,
    chaveSemanaAtual: chaveSemana,
    resgateSemanaAtual: {
      valor: 0,
      resgatesCount: 0,
    },
    metasSemanaisConcluidas: [],
    valesDesconto: [],
  };
}

import { getEffectiveUserId } from "../../../utils/userUtils";

/**
 * Normaliza rótulos de origem e categoria para as categorias canônicas do programa de fidelidade.
 */
export function normalizarCategoriaFidelidade(categoria: string): string {
  const c = categoria?.toLowerCase()?.trim() || "";
  if (c === "cidade" || c === "obras_cidade" || c.includes("cidade") || c.includes("construcao")) {
    return "obras_cidade";
  }
  if (c === "loja" || c === "loja_pets" || c === "pet" || c === "pets") {
    return "loja_pets";
  }
  if (c === "cartas" || c === "album" || c === "pacote" || c === "pacotes" || c === "cosmetico" || c === "cosmeticos") {
    return "cosmeticos";
  }
  if (c === "evolucao_pet" || c.includes("petisco") || c.includes("racao")) {
    return "evolucao_pet";
  }
  return categoria;
}

/**
 * Carrega estado de fidelidade (Firestore com fallback no localStorage)
 */
export async function carregarEstadoFidelidade(uid: string): Promise<EstadoFidelidadeUsuario> {
  const canonicalUid = getEffectiveUserId(uid);
  const chaveSemana = obterChaveSemanaSaoPaulo();
  const storageKey = `${STORAGE_KEY_FIDELIDADE_PREFIX}_${canonicalUid}`;

  let estado: EstadoFidelidadeUsuario | null = null;

  try {
    const rawLocal = localStorage.getItem(storageKey);
    if (rawLocal) {
      estado = JSON.parse(rawLocal);
    } else if (canonicalUid === "local_user") {
      // Tenta recuperar de chaves legadas
      for (const legacy of ["local-user", "local-student", "local_student"]) {
        const rawLeg = localStorage.getItem(`${STORAGE_KEY_FIDELIDADE_PREFIX}_${legacy}`);
        if (rawLeg) {
          try {
            estado = JSON.parse(rawLeg);
            break;
          } catch {}
        }
      }
    }
  } catch (e) {
    console.warn("Erro ao ler fidelidade local:", e);
  }

  try {
    const docRef = doc(db, "users", canonicalUid, "fidelidade", "perfil");
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      estado = { ...(estado || {}), ...snap.data() } as EstadoFidelidadeUsuario;
    }
  } catch (err) {
    // Modo offline ou sem permissão temporária
  }

  if (!estado) {
    estado = criarEstadoFidelidadePadrao(canonicalUid);
  }

  // Verifica se a semana virou para renovar cotas de resgate do cofre e metas semanais
  if (estado.chaveSemanaAtual !== chaveSemana) {
    estado.chaveSemanaAtual = chaveSemana;
    estado.gastoSemanaAtual = 0;
    estado.resgateSemanaAtual = { valor: 0, resgatesCount: 0 };
    estado.metasSemanaisConcluidas = [];
    salvarEstadoFidelidade(canonicalUid, estado);
  }

  // Recalcula o nível atual
  const nivel = calcularNivelFidelidade(estado.gastoElegivel30d);
  estado.nivelId = nivel.id as any;

  // Reconcilia com extrato contábil para garantir integridade e recuperar gastos passados
  try {
    estado = await reconciliarHistoricoFidelidade(canonicalUid, estado);
  } catch (recErr) {
    console.warn("Aviso na reconciliação de fidelidade:", recErr);
  }

  return estado;
}

/**
 * Salva estado de fidelidade local e remotamente
 */
export async function salvarEstadoFidelidade(uid: string, estado: EstadoFidelidadeUsuario): Promise<void> {
  const canonicalUid = getEffectiveUserId(uid);
  const storageKey = `${STORAGE_KEY_FIDELIDADE_PREFIX}_${canonicalUid}`;
  try {
    localStorage.setItem(storageKey, JSON.stringify(estado));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("brain_studio_fidelidade_updated", { detail: estado }));
    }
  } catch (err) {
    console.warn("Aviso ao salvar fidelidade local:", err);
  }

  try {
    const docRef = doc(db, "users", canonicalUid, "fidelidade", "perfil");
    await setDoc(docRef, estado, { merge: true });
  } catch (err) {
    // Offline tolerante
  }
}

/**
 * Verifica se uma categoria é elegível para cashback e selos
 */
export function isCategoriaElegivel(categoria: string, refId?: string): boolean {
  if (FIDELIDADE_CONFIG.GASTO_ELEGIVEL.ITENS_EXCLUIDOS.includes(categoria as any)) {
    return false;
  }
  if (refId && FIDELIDADE_CONFIG.GASTO_ELEGIVEL.ITENS_EXCLUIDOS.includes(refId as any)) {
    return false;
  }
  const normalizada = normalizarCategoriaFidelidade(categoria);
  return (
    FIDELIDADE_CONFIG.GASTO_ELEGIVEL.CATEGORIAS_PERMITIDAS.includes(normalizada as any) ||
    FIDELIDADE_CONFIG.GASTO_ELEGIVEL.CATEGORIAS_PERMITIDAS.includes(categoria as any) ||
    categoria === "loja" ||
    categoria === "cosmetico" ||
    categoria === "cidade" ||
    normalizada === "loja_pets" ||
    normalizada === "cosmeticos" ||
    normalizada === "obras_cidade" ||
    normalizada === "evolucao_pet"
  );
}

/**
 * Reconcilia o estado do programa de fidelidade com o extrato contábil de moedas.
 * Garante que gastos passados elegíveis reflitam no cofre, nível de cliente e selos.
 */
export async function reconciliarHistoricoFidelidade(
  uid: string,
  estadoAtual?: EstadoFidelidadeUsuario
): Promise<EstadoFidelidadeUsuario> {
  const canonicalUid = getEffectiveUserId(uid);
  const estado = estadoAtual ? { ...estadoAtual } : await carregarEstadoFidelidade(canonicalUid);
  const extrato = carregarExtratoLocal(canonicalUid);

  if (!extrato || extrato.length === 0) {
    return estado;
  }

  const agoraMs = Date.now();
  const limite30dMs = agoraMs - 30 * 24 * 60 * 60 * 1000;
  const chaveSemanaAtual = obterChaveSemanaSaoPaulo();

  let gastoReal30d = 0;
  let gastoRealSemana = 0;
  let totalCashbackCalculado = 0;
  let totalResgatadoHistorico = 0;
  let resgateSemanaReal = 0;
  let resgatesSemanaCount = 0;

  for (const item of extrato) {
    const dataItem = new Date(item.criadoEm).getTime();
    const isElegivel = isCategoriaElegivel(item.origem, item.refId);

    // Gastos elegíveis
    if ((item.tipo === "gasto" || item.tipo === "saida") && isElegivel) {
      if (dataItem >= limite30dMs) {
        gastoReal30d += item.valor;
      }
      const chaveItem = obterChaveSemanaSaoPaulo(new Date(item.criadoEm));
      if (chaveItem === chaveSemanaAtual) {
        gastoRealSemana += item.valor;
      }
      const nivel = calcularNivelFidelidade(gastoReal30d);
      const cashbackItem = Math.max(item.valor > 0 ? 1 : 0, Math.floor(item.valor * nivel.porcentagemRetorno));
      totalCashbackCalculado += cashbackItem;
    }

    // Resgates de cofre
    if (
      item.tipo === "cashback" ||
      item.origem === "fidelidade" ||
      (item.refId && item.refId.includes("resgate_cofre"))
    ) {
      totalResgatadoHistorico += item.valor;
      const chaveItem = obterChaveSemanaSaoPaulo(new Date(item.criadoEm));
      if (chaveItem === chaveSemanaAtual) {
        resgateSemanaReal += item.valor;
        resgatesSemanaCount += 1;
      }
    }
  }

  let modificado = false;

  // Ajusta gasto 30d se estiver defasado
  if (gastoReal30d > estado.gastoElegivel30d) {
    estado.gastoElegivel30d = gastoReal30d;
    modificado = true;
  }

  // Recalcula nível
  const novoNivel = calcularNivelFidelidade(estado.gastoElegivel30d);
  if (estado.nivelId !== novoNivel.id) {
    estado.nivelId = novoNivel.id as any;
    modificado = true;
  }

  // Recalcula selos acumulados
  const selosEsperados = Math.floor(estado.gastoElegivel30d / FIDELIDADE_CONFIG.SELOS.MOEDAS_POR_SELO);
  if (selosEsperados > estado.selosTotalAcumulados) {
    const diferenca = selosEsperados - estado.selosTotalAcumulados;
    estado.selosTotalAcumulados = selosEsperados;
    estado.selosDisponiveis = Math.max(0, estado.selosDisponiveis + diferenca);
    modificado = true;
  }

  // Recalcula saldo do cofre se tiver saldo defasado
  const saldoEsperado = Math.min(
    FIDELIDADE_CONFIG.COFRE.CAPACIDADE_MAXIMA,
    Math.max(0, totalCashbackCalculado - totalResgatadoHistorico)
  );

  if (saldoEsperado > estado.saldoCofre) {
    estado.saldoCofre = saldoEsperado;
    modificado = true;
  }

  if (gastoRealSemana > estado.gastoSemanaAtual) {
    estado.gastoSemanaAtual = gastoRealSemana;
    modificado = true;
  }

  if (resgateSemanaReal > estado.resgateSemanaAtual.valor) {
    estado.resgateSemanaAtual.valor = resgateSemanaReal;
    estado.resgateSemanaAtual.resgatesCount = Math.max(estado.resgateSemanaAtual.resgatesCount, resgatesSemanaCount);
    modificado = true;
  }

  if (modificado) {
    await salvarEstadoFidelidade(canonicalUid, estado);
  }

  return estado;
}

/**
 * Registra um gasto elegível e credita o cashback no cofre, selos e metas semanais.
 */
export async function registrarGastoElegivel(
  uid: string,
  valorGasto: number,
  categoria: string,
  refId?: string
): Promise<{
  estado: EstadoFidelidadeUsuario;
  cashbackNoCofre: number;
  novosSelos: number;
  metaSemanalAlcancada?: { id: string; retornoCofre: number };
}> {
  const canonicalUid = getEffectiveUserId(uid);
  const estado = await carregarEstadoFidelidade(canonicalUid);
  const categoriaNormalizada = normalizarCategoriaFidelidade(categoria);

  if (valorGasto <= 0 || !isCategoriaElegivel(categoria, refId)) {
    return { estado, cashbackNoCofre: 0, novosSelos: 0 };
  }

  // 1. Atualiza gasto nos últimos 30 dias e recalcula nível
  estado.gastoElegivel30d += valorGasto;
  const nivel = calcularNivelFidelidade(estado.gastoElegivel30d);
  estado.nivelId = nivel.id as any;

  // 2. Calcula percentual de cashback (Base + Semana Temática se aplicável)
  let percentualRetorno = nivel.porcentagemRetorno;
  const semanaTematicaAtiva = FIDELIDADE_CONFIG.SEMANAS_TEMATICAS.find(
    (st) => st.categoria === categoriaNormalizada
  );
  if (semanaTematicaAtiva) {
    percentualRetorno += semanaTematicaAtiva.bonusPercentualCofre;
  }

  // Garante que compras elegíveis geram retorno no cofre (no mínimo 1 moeda se o gasto for positivo)
  const cashbackCalculado = Math.max(
    valorGasto > 0 ? 1 : 0,
    Math.floor(valorGasto * percentualRetorno)
  );
  let cashbackReal = 0;

  // 3. Aplica teto do cofre (Capacidade máxima de 500 moedas)
  if (cashbackCalculado > 0) {
    const espacoNoCofre = Math.max(0, FIDELIDADE_CONFIG.COFRE.CAPACIDADE_MAXIMA - estado.saldoCofre);
    cashbackReal = Math.min(cashbackCalculado, espacoNoCofre);
    estado.saldoCofre += cashbackReal;
  }

  // 4. Concessão de Selos (1 selo a cada 100 moedas gastas acumuladas)
  const selosAnterioresTotal = Math.floor(
    Math.max(0, estado.gastoElegivel30d - valorGasto) / FIDELIDADE_CONFIG.SELOS.MOEDAS_POR_SELO
  );
  const selosNovosTotal = Math.floor(estado.gastoElegivel30d / FIDELIDADE_CONFIG.SELOS.MOEDAS_POR_SELO);
  const novosSelos = Math.max(0, selosNovosTotal - selosAnterioresTotal);

  if (novosSelos > 0) {
    estado.selosDisponiveis += novosSelos;
    estado.selosTotalAcumulados += novosSelos;
  }

  // 5. Progresso de metas semanais
  estado.gastoSemanaAtual += valorGasto;
  let metaAlcancada: { id: string; retornoCofre: number } | undefined;

  for (const meta of FIDELIDADE_CONFIG.METAS_SEMANAIS) {
    if (
      estado.gastoSemanaAtual >= meta.gastoMinimo &&
      !estado.metasSemanaisConcluidas.includes(meta.id)
    ) {
      estado.metasSemanaisConcluidas.push(meta.id);
      metaAlcancada = meta;
      // Bônus da meta vai direto para o cofre, respeitando teto
      const espacoNoCofre = Math.max(0, FIDELIDADE_CONFIG.COFRE.CAPACIDADE_MAXIMA - estado.saldoCofre);
      const bonusCofre = Math.min(meta.retornoCofre, espacoNoCofre);
      estado.saldoCofre += bonusCofre;
    }
  }

  await salvarEstadoFidelidade(canonicalUid, estado);

  return {
    estado,
    cashbackNoCofre: cashbackReal,
    novosSelos,
    metaSemanalAlcancada: metaAlcancada,
  };
}

/**
 * Resgate de moedas do cofre de fidelidade para o saldo do usuário.
 * Regras:
 * - Teto de 250 moedas por semana civil
 * - Máximo de 1 resgate por semana civil
 * - Requer pelo menos 1 missão diária concluída na data do resgate
 */
export async function resgatarCofreFidelidade(
  uid: string,
  missaoDiariaConcluidaHoje: boolean
): Promise<{
  sucesso: boolean;
  valorResgatado: number;
  novoSaldoCofre: number;
  mensagem: string;
}> {
  const canonicalUid = getEffectiveUserId(uid);
  const estado = await carregarEstadoFidelidade(canonicalUid);

  if (estado.saldoCofre <= 0) {
    return {
      sucesso: false,
      valorResgatado: 0,
      novoSaldoCofre: estado.saldoCofre,
      mensagem: "O cofre está vazio. Continue estudando e adquirindo obras para acumular retorno!",
    };
  }

  if (FIDELIDADE_CONFIG.COFRE.REQUER_MISSAO_DIARIA_CONCLUIDA && !missaoDiariaConcluidaHoje) {
    return {
      sucesso: false,
      valorResgatado: 0,
      novoSaldoCofre: estado.saldoCofre,
      mensagem: "Complete pelo menos 1 missão diária de estudo hoje para liberar o resgate do cofre.",
    };
  }

  const limiteSemanalRestante = Math.max(
    0,
    FIDELIDADE_CONFIG.COFRE.TETO_RESGATE_SEMANAL - estado.resgateSemanaAtual.valor
  );

  if (limiteSemanalRestante <= 0) {
    return {
      sucesso: false,
      valorResgatado: 0,
      novoSaldoCofre: estado.saldoCofre,
      mensagem: "Limite máximo de 250 moedas resgatadas por semana atingido. A cota renova na próxima segunda-feira.",
    };
  }

  const valorParaResgatar = Math.min(estado.saldoCofre, limiteSemanalRestante);

  // Executa lançamento atômico de ganho no livro-razão (extrato)
  const tx = await movimentarMoedas(
    canonicalUid,
    valorParaResgatar,
    "fidelidade",
    "resgate_cofre",
    `tx_cofre_${Date.now()}`,
    `Resgate do Cofre de Retorno (+${valorParaResgatar} moedas)`
  );

  if (!tx.sucesso) {
    return {
      sucesso: false,
      valorResgatado: 0,
      novoSaldoCofre: estado.saldoCofre,
      mensagem: "Não foi possível resgatar o cofre no momento. Tente novamente.",
    };
  }

  // Atualiza estado do cofre
  estado.saldoCofre -= valorParaResgatar;
  estado.resgateSemanaAtual.valor += valorParaResgatar;
  estado.resgateSemanaAtual.resgatesCount += 1;
  estado.resgateSemanaAtual.ultimaDataIso = new Date().toISOString();

  await salvarEstadoFidelidade(canonicalUid, estado);

  return {
    sucesso: true,
    valorResgatado: valorParaResgatar,
    novoSaldoCofre: estado.saldoCofre,
    mensagem: `Resgate de ${valorParaResgatar} moedas realizado com sucesso!`,
  };
}

/**
 * Resgate de item exclusivo do catálogo de selos de fidelidade
 */
export async function resgatarItemSelos(
  uid: string,
  itemId: string
): Promise<{ sucesso: boolean; mensagem: string; estadoAtual?: EstadoFidelidadeUsuario }> {
  const canonicalUid = getEffectiveUserId(uid);
  const item = FIDELIDADE_CONFIG.SELOS.CATALOGO.find((i) => i.id === itemId);
  if (!item) {
    return { sucesso: false, mensagem: "Item do catálogo não encontrado." };
  }

  const estado = await carregarEstadoFidelidade(canonicalUid);

  if (estado.itensSelosDesbloqueados.includes(itemId)) {
    return { sucesso: false, mensagem: "Você já possui este item exclusivo!" };
  }

  if (estado.selosDisponiveis < item.selos) {
    return {
      sucesso: false,
      mensagem: `Selos insuficientes. Você tem ${estado.selosDisponiveis} e o item exige ${item.selos} selos.`,
    };
  }

  estado.selosDisponiveis -= item.selos;
  estado.itensSelosDesbloqueados.push(itemId);

  await salvarEstadoFidelidade(canonicalUid, estado);

  return {
    sucesso: true,
    mensagem: `Parabéns! Você desbloqueou '${item.nome}' com seus selos de fidelidade.`,
    estadoAtual: estado,
  };
}

/**
 * Cálculo determinístico de descontos para compras (com teto de 20% e 150 moedas)
 */
export function calcularDescontoEfetivo(
  valorOriginal: number,
  nivelId: string,
  usarVale: boolean,
  descontoCidadePercentual = 0
): {
  valorOriginal: number;
  valorFinal: number;
  descontoMoedas: number;
  percentualDescontoAplicado: number;
} {
  if (valorOriginal <= 0) {
    return {
      valorOriginal: 0,
      valorFinal: 0,
      descontoMoedas: 0,
      percentualDescontoAplicado: 0,
    };
  }

  let percentualVale = 0;
  if (usarVale && valorOriginal >= FIDELIDADE_CONFIG.VALES_DESCONTO.VALOR_MINIMO_COMPRA) {
    percentualVale =
      (FIDELIDADE_CONFIG.VALES_DESCONTO.PORCENTAGEM_POR_NIVEL as any)[nivelId] || 0;
  }

  // Teto combinado: desconto da cidade + vale não pode ultrapassar 20%
  const somaPercentuais = Math.min(
    FIDELIDADE_CONFIG.VALES_DESCONTO.TETO_DESCONTO_COMBINADO,
    descontoCidadePercentual + percentualVale
  );

  const descontoBruto = Math.floor(valorOriginal * somaPercentuais);
  // Teto de desconto em moedas (150 moedas máximo de desconto)
  const descontoEfetivo = Math.min(descontoBruto, FIDELIDADE_CONFIG.VALES_DESCONTO.DESCONTO_MAXIMO_MOEDAS);
  const valorFinal = Math.max(0, valorOriginal - descontoEfetivo);

  return {
    valorOriginal,
    valorFinal,
    descontoMoedas: descontoEfetivo,
    percentualDescontoAplicado: somaPercentuais,
  };
}
