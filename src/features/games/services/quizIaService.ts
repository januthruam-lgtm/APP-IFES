/**
 * Brain Studio - Serviço Inteligente de Quizzes com IA e Prevenção de Repetição (PARTE 3)
 *
 * Funcionalidades:
 * 1. Geração dinâmica de perguntas inéditas via Gemini IA para todas as matérias.
 * 2. Prevenção rigorosa de repetição: histórico persistente no Firestore e localStorage.
 * 3. Validação de similaridade semântica para impedir perguntas redundantes.
 * 4. Tratamento transparente de falhas (informa o estudante sem forçar perguntas repetidas).
 */

import { FirestoreService } from "../../../lib/firestoreService";

export interface QuizIaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  category: string;
  difficulty?: string;
  topic?: string;
  referenceSource?: string;
  generatedAt?: string;
}

export interface QuizHistoryRecord {
  id: string;
  normalizedQuestion: string;
  question: string;
  category: string;
  askedAt: string;
}

const STORAGE_QUIZ_HISTORY_KEY = "brain_studio_quiz_history_v1";

/**
 * Normaliza o texto de uma pergunta removendo acentuação, pontuação e espaços redundantes.
 */
export function normalizeQuestionText(text: string): string {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Calcula a similaridade de Jaccard entre dois conjuntos de palavras.
 * Se >= 0.70, considera semanticamente equivalente.
 */
export function isSemanticallySimilar(textA: string, textB: string): boolean {
  const normA = normalizeQuestionText(textA);
  const normB = normalizeQuestionText(textB);

  if (normA === normB) return true;

  const wordsA = new Set(normA.split(" ").filter((w) => w.length > 2));
  const wordsB = new Set(normB.split(" ").filter((w) => w.length > 2));

  if (wordsA.size === 0 || wordsB.size === 0) return false;

  let intersection = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) intersection++;
  }

  const union = new Set([...wordsA, ...wordsB]).size;
  const similarity = intersection / union;

  return similarity >= 0.70;
}

const memoryQuizStore: Record<string, string> = {};

function safeStorageGet(key: string): string | null {
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryQuizStore[key] ?? null;
    }
  }
  return memoryQuizStore[key] ?? null;
}

function safeStorageSet(key: string, val: string): void {
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.setItem(key, val);
      return;
    } catch {}
  }
  memoryQuizStore[key] = val;
}

function getApiBaseUrl(): string {
  if (typeof window !== "undefined") return "";
  return process.env.API_BASE_URL || "http://localhost:3000";
}

/**
 * Carrega o histórico local de perguntas já apresentadas ao jogador.
 */
export function loadLocalQuizHistory(userId: string): QuizHistoryRecord[] {
  try {
    const raw = safeStorageGet(`${STORAGE_QUIZ_HISTORY_KEY}_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

/**
 * Salva o histórico de perguntas localmente e tenta persistir no Firestore.
 */
export async function saveQuizQuestionToHistory(
  userId: string,
  question: QuizIaQuestion
): Promise<void> {
  const cleanNorm = normalizeQuestionText(question.question);
  const record: QuizHistoryRecord = {
    id: `qh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    normalizedQuestion: cleanNorm,
    question: question.question,
    category: question.category,
    askedAt: new Date().toISOString(),
  };

  // 1. Salvar no cache local
  try {
    const current = loadLocalQuizHistory(userId);
    // Limita a 500 itens no histórico para controle de memória
    const updated = [record, ...current.slice(0, 499)];
    safeStorageSet(`${STORAGE_QUIZ_HISTORY_KEY}_${userId}`, JSON.stringify(updated));
  } catch {}

  // 2. Persistir no Firestore associado à conta do aluno
  if (userId && userId !== "local_user") {
    try {
      await FirestoreService.setDocument(`users/${userId}/quizHistory`, record.id, record);
    } catch (err) {
      console.warn("[QuizService] Falha ao persistir no Firestore:", err);
    }
  }
}

/**
 * Verifica se a pergunta já foi apresentada anteriormente ao aluno.
 */
export function isQuestionAlreadyAsked(
  questionText: string,
  history: QuizHistoryRecord[]
): boolean {
  for (const h of history) {
    if (isSemanticallySimilar(questionText, h.question)) {
      return true;
    }
  }
  return false;
}

import {
  getAcademicContextForSubject,
  getStudentWeaknessesLocal,
  getEnrolledAcademicCourses,
  getTopicsForSubject,
} from "./avaGameContentService";

export type QuizDifficultyLevel = "Fácil" | "Intermediária" | "Médio" | "Difícil" | "Avançada";

/**
 * Gera perguntas dinâmicas e inéditas usando a IA com prevenção ativa de repetição e ancoragem no AVA IFES.
 */
export async function generateUnprecedentedQuizQuestions(params: {
  userId: string;
  subject: string;
  topic?: string;
  difficulty?: QuizDifficultyLevel;
  schoolLevel?: string;
  count?: number;
  academicContext?: string;
  isReviewMode?: boolean;
}): Promise<{
  success: boolean;
  questions: QuizIaQuestion[];
  error?: string;
}> {
  const {
    userId,
    subject,
    topic = "",
    difficulty = "Médio",
    schoolLevel = "Ensino Médio e Técnico IFES",
    count = 5,
    academicContext,
    isReviewMode = false,
  } = params;

  // 1. Carregar histórico do estudante (local + remoto)
  const localHistory = loadLocalQuizHistory(userId);
  const excludeSnippets = localHistory.slice(0, 35).map((h) => h.question);

  // 2. Extrair contexto real dos conteúdos das matérias do IFES
  const ctxObj = getAcademicContextForSubject(subject);
  const context = academicContext || ctxObj.referenceSummary;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/quiz/generate-questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        subject,
        topic,
        difficulty,
        schoolLevel,
        count,
        academicContext: context,
        isReviewMode,
        excludeQuestions: excludeSnippets,
        language: "pt-BR",
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Servidor retornou status HTTP ${res.status}`);
    }

    const data = await res.json();
    if (!data.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
      throw new Error("Nenhuma pergunta válida retornada pelo gerador de IA.");
    }

    // 3. Filtragem secundária rigorosa contra repetições no cliente (similaridade Jaccard)
    const filteredQuestions: QuizIaQuestion[] = [];
    for (const q of data.questions) {
      if (!isQuestionAlreadyAsked(q.question, localHistory)) {
        filteredQuestions.push({
          ...q,
          difficulty,
          category: subject,
          generatedAt: new Date().toISOString(),
        });
      }
    }

    if (filteredQuestions.length === 0) {
      throw new Error(
        `Todas as perguntas geradas coincidiram com o histórico anterior. O sistema tentou prevenir duplicidade, mas esgotou variações imediatas de ${subject}. Selecione outro tópico.`
      );
    }

    return {
      success: true,
      questions: filteredQuestions,
    };
  } catch (err: any) {
    if (err?.name !== "AbortError") {
      console.error("[QuizIAService] Erro ao gerar perguntas inéditas:", err);
    }
    return {
      success: false,
      questions: [],
      error:
        err?.name === "AbortError"
          ? `A geração de perguntas de ${subject} demorou mais do que o esperado. Tente novamente em instantes.`
          : err?.message ||
            `Não foi possível gerar novas perguntas de ${subject} neste momento. Verifique a conexão e tente novamente.`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * MODO REVISÃO INTELIGENTE: Gera um quiz direcionado para os tópicos em que o estudante errou anteriormente.
 */
export async function generateSmartReviewQuiz(params: {
  userId: string;
  count?: number;
}): Promise<{
  success: boolean;
  questions: QuizIaQuestion[];
  targetTopic?: string;
  targetSubject?: string;
  error?: string;
}> {
  const { userId, count = 5 } = params;
  const weaknesses = getStudentWeaknessesLocal(userId);

  if (weaknesses.length === 0) {
    // Se o estudante não tiver erros registrados ainda, gera uma revisão geral da primeira disciplina matriculada
    const firstCourse = getEnrolledAcademicCourses()[0]?.name || "Teoria Geral da Administração II";
    const firstTopic = getTopicsForSubject(firstCourse)[0] || "";
    return generateUnprecedentedQuizQuestions({
      userId,
      subject: firstCourse,
      topic: firstTopic,
      difficulty: "Intermediária",
      count,
      isReviewMode: true,
    });
  }

  // Pega o ponto fraco mais crítico (com mais erros ou mais recente)
  const sortedWeaknesses = [...weaknesses].sort((a, b) => b.incorrectAttempts - a.incorrectAttempts);
  const target = sortedWeaknesses[0];

  const res = await generateUnprecedentedQuizQuestions({
    userId,
    subject: target.subject,
    topic: target.topic,
    difficulty: "Intermediária",
    count,
    isReviewMode: true,
    academicContext: `Ponto fraco do estudante: ${target.topic} na disciplina ${target.subject}. Questão anterior em que errou: "${target.questionSnippet}". Reforce o conceito central explicando a resolução correta.`,
  });

  return {
    ...res,
    targetTopic: target.topic,
    targetSubject: target.subject,
  };
}
