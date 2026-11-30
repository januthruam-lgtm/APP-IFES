/**
 * Brain Studio - Repositório Síncrono do Currículo Interpretado para Gamificação
 *
 * Armazena os pacotes curriculares interpretados por disciplina (vindos do AVA IFES,
 * materiais anexados e IA) em localStorage + memória SSR-safe, permitindo acesso
 * instantâneo em todos os 8 minigames sem dependências circulares.
 */

import type {
  AcademicTopicDefinition,
  AcademicQuestionItem,
  AcademicMemoryPairItem,
  AcademicWordTermItem,
  AcademicQuantitativeProblem,
  AcademicLogicChallengeItem,
} from "./academicGameBankService";

export interface EcoProjectChoice {
  id: string;
  name: string;
  description: string;
  cost: number;
  ecoGain: number;
  revGain: number;
  satisfactionGain: number;
  topicTag: string;
  explanation?: string;
}

export interface EcoCrisisEvent {
  id: string;
  title: string;
  description: string;
  options: {
    label: string;
    cost: number;
    ecoImpact: number;
    revImpact: number;
    satImpact: number;
    feedback: string;
  }[];
}

export interface EcoScenarioData {
  themeTitle: string;
  subtitle: string;
  ecoMetricLabel: string;
  revMetricLabel: string;
  projects: EcoProjectChoice[];
  crises: EcoCrisisEvent[];
}

export interface TycoonRoleItem {
  id: string;
  title: string;
  specialty: string;
  monthlySalary: number;
  efficiencyBonus: number;
  qualityBonus: number;
  moraleBonus: number;
  avatar: string;
}

export interface TycoonMacroEvent {
  month: number;
  title: string;
  description: string;
  impactType: "positive" | "negative" | "neutral";
  demandMultiplier: number;
  costMultiplier: number;
  topicReference: string;
}

export interface TycoonUpgradeItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  unlocked: boolean;
  effectText: string;
}

export interface TycoonScenarioData {
  domainTitle: string;
  subtitle: string;
  companyLabel: string;
  productLabel: string;
  rawMaterialLabel: string;
  roles: TycoonRoleItem[];
  macroEvents: TycoonMacroEvent[];
  upgrades: TycoonUpgradeItem[];
}

export interface CipherChallengeItem {
  id: string;
  topicName: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  clueDigitHint?: string;
}

export interface SimulationPack {
  ecoScenario: EcoScenarioData;
  tycoonScenario: TycoonScenarioData;
  cipherChallenges: CipherChallengeItem[];
}

export type CurriculumSourceMode =
  | "ava_ai_interpreted"
  | "materials_ai_interpreted"
  | "ava_structured"
  | "ifes_syllabus_bank"
  | "insufficient_content";

export interface InterpretedSubjectPack {
  courseId: string;
  courseName: string;
  courseCode?: string;
  contentHash: string;
  updatedAt: string;
  sourceMode: CurriculumSourceMode;
  insufficientContent: boolean;
  rawSourcesSummary: {
    avaSectionsCount: number;
    avaItemsCount: number;
    assignmentsCount: number;
    materialsCount: number;
    tracksCount: number;
    tasksCount: number;
    flashcardsCount: number;
    totalCharacters: number;
  };
  topics: AcademicTopicDefinition[];
  quizQuestions: AcademicQuestionItem[];
  memoryPairs: AcademicMemoryPairItem[];
  wordTerms: AcademicWordTermItem[];
  mathProblems: AcademicQuantitativeProblem[];
  logicChallenges: AcademicLogicChallengeItem[];
  simulationPack: SimulationPack;
}

const STORAGE_INTERPRETED_CURRICULUM_KEY = "brain_studio_interpreted_curriculum_v1";
const memoryPackStore: Record<string, InterpretedSubjectPack> = {};

function normalizeKey(value: string): string {
  return (value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function loadAllInterpretedSubjectPacks(): Record<string, InterpretedSubjectPack> {
  const merged: Record<string, InterpretedSubjectPack> = { ...memoryPackStore };
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_INTERPRETED_CURRICULUM_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          for (const [k, v] of Object.entries(parsed)) {
            if (v && typeof v === "object") {
              merged[k] = v as InterpretedSubjectPack;
            }
          }
        }
      }
    } catch {}
  }
  return merged;
}

export function saveInterpretedSubjectPack(pack: InterpretedSubjectPack): void {
  if (!pack || !pack.courseName) return;
  const key = pack.courseId || normalizeKey(pack.courseName);
  memoryPackStore[key] = pack;

  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      const all = loadAllInterpretedSubjectPacks();
      all[key] = pack;
      window.localStorage.setItem(STORAGE_INTERPRETED_CURRICULUM_KEY, JSON.stringify(all));
      window.dispatchEvent(
        new CustomEvent("brain_studio:curriculum_interpreted", {
          detail: {
            courseId: pack.courseId,
            courseName: pack.courseName,
            sourceMode: pack.sourceMode,
            topicsCount: pack.topics.length,
          },
        })
      );
    } catch (e) {
      console.warn("[CurriculumStore] Falha ao persistir currículo interpretado:", e);
    }
  }
}

export function getInterpretedSubjectPack(
  subjectNameOrId: string,
  courseId?: string
): InterpretedSubjectPack | null {
  const all = loadAllInterpretedSubjectPacks();
  const packs = Object.values(all);
  if (packs.length === 0) return null;

  if (courseId && all[courseId]) {
    return all[courseId];
  }
  if (all[subjectNameOrId]) {
    return all[subjectNameOrId];
  }

  const target = normalizeKey(subjectNameOrId);
  if (!target) return null;

  // 1. Exact courseId or exact normalized courseName match
  for (const p of packs) {
    if (courseId && p.courseId === courseId) return p;
    if (normalizeKey(p.courseName) === target) return p;
  }

  // 2. Partial containment match (at least 5 chars to avoid accidental collision)
  for (const p of packs) {
    const pNorm = normalizeKey(p.courseName);
    if (
      (pNorm.length >= 5 && target.includes(pNorm)) ||
      (target.length >= 5 && pNorm.includes(target))
    ) {
      return p;
    }
  }

  return null;
}

export function clearAllInterpretedSubjectPacks(): void {
  Object.keys(memoryPackStore).forEach((k) => delete memoryPackStore[k]);
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_INTERPRETED_CURRICULUM_KEY);
    } catch {}
  }
}
