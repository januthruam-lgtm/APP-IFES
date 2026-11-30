/**
 * Brain Studio - Serviço Dinâmico de Desafios Acadêmicos com IA (Fase 8)
 * 
 * Alimenta Minigames (Memória, Palavras, Matemática e Lógica) com conteúdos
 * reais das disciplinas do AVA IFES e prevenção ativa de repetição.
 */

import { getAcademicContextForSubject } from "./avaGameContentService";
import {
  getCoherentMemoryPairs,
  getCoherentWordTerms,
  getCoherentMathProblems,
  getCoherentLogicChallenges,
} from "./academicGameBankService";

export interface MemoryPair {
  id: string;
  termA: string;
  termB: string;
  hint: string;
  subject?: string;
}

export interface AcademicTerm {
  id: string;
  word: string;
  hint: string;
  category?: string;
  explanation: string;
}

export interface AcademicMathProblem {
  id: string;
  equation: string;
  options: number[];
  correctAnswer: number;
  type: "Financeira" | "Equação" | "Porcentagem" | "Função" | "Aritmética" | "Computacional" | "Física";
  explanation: string;
  referenceSource?: string;
}

export interface AcademicLogicChallenge {
  id: string;
  title: string;
  instruction: string;
  question: string;
  options: (string | number)[];
  correctAnswer: string | number;
  explanation: string;
  referenceSource?: string;
}

const STORAGE_CHALLENGE_HISTORY_KEY = "brain_challenge_excludes_v1";
const memoryChallengeStore: Record<string, string> = {};

function safeStorageGet(key: string): string | null {
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryChallengeStore[key] ?? null;
    }
  }
  return memoryChallengeStore[key] ?? null;
}

function safeStorageSet(key: string, val: string): void {
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.setItem(key, val);
      return;
    } catch {}
  }
  memoryChallengeStore[key] = val;
}

function getApiBaseUrl(): string {
  if (typeof window !== "undefined") return "";
  return process.env.API_BASE_URL || "http://localhost:3000";
}

function loadExcludedItems(gameType: string, userId: string): string[] {
  try {
    const raw = safeStorageGet(`${STORAGE_CHALLENGE_HISTORY_KEY}_${gameType}_${userId}`);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

function saveExcludedItem(gameType: string, userId: string, item: string): void {
  if (!item) return;
  try {
    const current = loadExcludedItems(gameType, userId);
    const updated = [item, ...current.filter((x) => x !== item)].slice(0, 100);
    safeStorageSet(`${STORAGE_CHALLENGE_HISTORY_KEY}_${gameType}_${userId}`, JSON.stringify(updated));
  } catch {}
}

/**
 * GERAÇÃO DINÂMICA DE PARES DE MEMÓRIA (MemoryCardsGame)
 */
export async function fetchAcademicMemoryPairs(params: {
  userId: string;
  subject: string;
  topic?: string;
  difficulty?: string;
  count?: number;
}): Promise<MemoryPair[]> {
  const { userId, subject, topic = "", difficulty = "Médio", count = 6 } = params;
  const excludes = loadExcludedItems("memory", userId);
  const context = getAcademicContextForSubject(subject);

  if (context.hasRealContent) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/games/generate-challenges`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          gameType: "memory_pairs",
          subject,
          topic: topic || (context.topics[0] || ""),
          difficulty,
          count,
          academicContext: context.referenceSummary,
          excludeItems: excludes.slice(0, 20),
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data.pairs) && json.data.pairs.length >= 3) {
          json.data.pairs.forEach((p: MemoryPair) => saveExcludedItem("memory", userId, p.termA));
          return json.data.pairs;
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.warn("[ChallengeService] Falha na IA de memória, usando base interpretada da matéria:", err);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Fallback estritamente escopado na disciplina (prioriza pacote interpretado + ementa da própria matéria)
  const coherent = getCoherentMemoryPairs(subject, topic, count, userId);
  return coherent.map((p) => ({
    id: p.id,
    termA: p.termA,
    termB: p.termB,
    hint: p.hint,
    subject: p.courseName,
  }));
}

/**
 * GERAÇÃO DINÂMICA DE TERMOS PARA MESTRE DAS PALAVRAS (WordMasterGame)
 */
export async function fetchAcademicWordMasterTerms(params: {
  userId: string;
  subject: string;
  topic?: string;
  count?: number;
}): Promise<AcademicTerm[]> {
  const { userId, subject, topic = "", count = 6 } = params;
  const excludes = loadExcludedItems("wordmaster", userId);
  const context = getAcademicContextForSubject(subject);

  if (context.hasRealContent) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/games/generate-challenges`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          gameType: "academic_terms",
          subject,
          topic: topic || (context.topics[0] || ""),
          count,
          academicContext: context.referenceSummary,
          excludeItems: excludes.slice(0, 20),
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data.terms) && json.data.terms.length >= 2) {
          json.data.terms.forEach((t: AcademicTerm) => saveExcludedItem("wordmaster", userId, t.word));
          return json.data.terms;
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.warn("[ChallengeService] Erro ao buscar termos de IA, usando base interpretada da matéria:", err);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Fallback estritamente escopado na disciplina
  const coherent = getCoherentWordTerms(subject, count, topic);
  return coherent.map((w) => ({
    id: w.id,
    word: w.word,
    hint: w.hint,
    category: w.courseName,
    explanation: w.explanation,
  }));
}

/**
 * GERAÇÃO DINÂMICA DE PROBLEMAS MATEMÁTICOS CONTEXTUALIZADOS (MathRushGame)
 */
export async function fetchAcademicMathProblems(params: {
  userId: string;
  subject: string;
  topic?: string;
  difficulty?: string;
  count?: number;
}): Promise<AcademicMathProblem[]> {
  const { userId, subject, topic = "", difficulty = "Médio", count = 5 } = params;
  const excludes = loadExcludedItems("math", userId);
  const context = getAcademicContextForSubject(subject);

  if (context.hasRealContent) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/games/generate-challenges`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          gameType: "math_problems",
          subject,
          topic: topic || (context.topics[0] || ""),
          difficulty,
          count,
          academicContext: context.referenceSummary,
          excludeItems: excludes.slice(0, 15),
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data.problems) && json.data.problems.length >= 2) {
          json.data.problems.forEach((p: AcademicMathProblem) => saveExcludedItem("math", userId, p.equation));
          return json.data.problems;
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.warn("[ChallengeService] Erro ao buscar problemas quantitativos da IA, usando base interpretada:", err);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Fallback estritamente escopado na disciplina
  const coherent = getCoherentMathProblems(subject, count, topic);
  return coherent.map((m) => ({
    id: m.id,
    equation: m.equation,
    options: m.options,
    correctAnswer: m.correctAnswer,
    type: m.type,
    explanation: m.explanation,
    referenceSource: m.referenceSource,
  }));
}

/**
 * GERAÇÃO DINÂMICA DE DESAFIOS DE LÓGICA (BrainChallengeGame)
 */
export async function fetchAcademicBrainChallenges(params: {
  userId: string;
  subject: string;
  topic?: string;
  difficulty?: string;
  count?: number;
}): Promise<AcademicLogicChallenge[]> {
  const { userId, subject, topic = "", difficulty = "Médio", count = 4 } = params;
  const context = getAcademicContextForSubject(subject);

  if (context.hasRealContent) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/games/generate-challenges`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          gameType: "logic_challenges",
          subject,
          topic: topic || (context.topics[0] || ""),
          difficulty,
          count,
          academicContext: context.referenceSummary,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data.challenges) && json.data.challenges.length >= 2) {
          return json.data.challenges;
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.warn("[ChallengeService] Erro ao buscar desafios analíticos da IA, usando base interpretada:", err);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // Fallback estritamente escopado na disciplina
  const coherent = getCoherentLogicChallenges(subject, count, topic);
  return coherent.map((c) => ({
    id: c.id,
    title: c.title,
    instruction: c.instruction,
    question: c.question,
    options: c.options,
    correctAnswer: c.correctAnswer,
    explanation: c.explanation,
    referenceSource: c.referenceSource,
  }));
}
