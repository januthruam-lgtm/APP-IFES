/**
 * Brain Studio - Pipeline Central de Leitura, Interpretação e Integração Curricular para Games
 *
 * Responsável por:
 * 1. Ler TODOS os conteúdos disponíveis de TODAS as matérias matriculadas/cadastradas:
 *    - Seções e itens do AVA Moodle IFES (em cache ou via /api/ava/course-contents)
 *    - Tarefas e avaliações sincronizadas (loadSyncedAssignments)
 *    - Trilhas e módulos de estudo (bs_offline_tracks)
 *    - Tarefas de estudo do aluno (brain_studio_tasks_v3)
 *    - Decks de flashcards (bs_offline_decks)
 *    - Obras da biblioteca associadas (brain_biblioteca_obras)
 *    - Materiais enviados ou colados pelo estudante (loadCustomStudyMaterials)
 * 2. Interpretar cada matéria com a Gemini IA (/api/games/interpret-curriculum) ou sintetizador
 *    estritamente escopado na própria disciplina (zero contaminação cruzada entre matérias).
 * 3. Persistir os pacotes interpretados em localStorage (curriculumStore) e Firestore
 *    (users/{uid}/interpretedCurriculum/{courseId}) para consumo imediato em todos os 8 minigames.
 */

import { IfesCourse, IfesAssignment, UserProfile } from "../../../types";
import {
  loadSyncedAssignments,
  loadCachedCourseSections,
  saveCachedCourseSections,
  loadCustomStudyMaterials,
  CachedAvaSection,
  CustomStudyMaterialRecord,
} from "../../../utils/courseSync";
import { FirestoreService } from "../../../lib/firestoreService";
import { getEnrolledAcademicCourses } from "./avaGameContentService";
import {
  AcademicTopicDefinition,
  AcademicQuestionItem,
  AcademicMemoryPairItem,
  AcademicWordTermItem,
  AcademicQuantitativeProblem,
  AcademicLogicChallengeItem,
  findCurricularDatabaseEntry,
} from "./academicGameBankService";
import {
  InterpretedSubjectPack,
  SimulationPack,
  EcoScenarioData,
  TycoonScenarioData,
  CipherChallengeItem,
  CurriculumSourceMode,
  getInterpretedSubjectPack,
  saveInterpretedSubjectPack,
} from "./curriculumStore";

export interface CollectedCourseMaterials {
  course: IfesCourse;
  avaSections: CachedAvaSection[];
  assignments: IfesAssignment[];
  customMaterials: CustomStudyMaterialRecord[];
  trackSummaries: string[];
  taskSnippets: string[];
  flashcardSnippets: string[];
  librarySnippets: string[];
  rawContentDigest: string;
  rawSourcesSummary: InterpretedSubjectPack["rawSourcesSummary"];
  contentHash: string;
}

export interface SyncCurriculumProgress {
  completed: number;
  total: number;
  currentCourseName: string;
}

export interface SyncCurriculumResult {
  totalCourses: number;
  interpretedCount: number;
  avaSectionsCount: number;
  insufficientCourses: string[];
  packs: InterpretedSubjectPack[];
}

function getApiBaseUrl(): string {
  if (typeof window !== "undefined") return "";
  return process.env.API_BASE_URL || "http://localhost:3000";
}

function normalizeMatch(value: string): string {
  return (value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesCourse(candidateText: string | undefined, course: IfesCourse): boolean {
  if (!candidateText) return false;
  const cand = normalizeMatch(candidateText);
  const cName = normalizeMatch(course.name);
  const cShort = normalizeMatch(course.shortname || "");
  const cCode = normalizeMatch((course.code || "").replace(/-cefor|-ifes/gi, ""));

  if (!cand) return false;
  if (cand === cName) return true;
  if (cName.length >= 5 && (cand.includes(cName) || cName.includes(cand))) return true;
  if (cShort.length >= 4 && (cand.includes(cShort) || cShort.includes(cand))) return true;
  if (cCode.length >= 4 && cand.includes(cCode)) return true;

  // Token overlap (>= 2 significant tokens shared)
  const stopWords = new Set(["de", "da", "do", "das", "dos", "e", "em", "para", "com", "na", "no", "geral", "ii", "i"]);
  const cTokens = cName.split(" ").filter((t) => t.length >= 4 && !stopWords.has(t));
  if (cTokens.length >= 2) {
    const matched = cTokens.filter((t) => cand.includes(t));
    if (matched.length >= 2) return true;
  }
  return false;
}

function computeSimpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h_${(hash >>> 0).toString(36)}`;
}

function safeReadLocalJson<T>(key: string): T | null {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function cleanUppercaseWord(raw: string): string {
  return (raw || "")
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z]/g, "");
}

/**
 * Coleta TODOS os materiais disponíveis localmente para uma disciplina específica.
 */
export function collectAllMaterialsForCourse(course: IfesCourse): CollectedCourseMaterials {
  const avaSections = loadCachedCourseSections(course.id, course.name);

  const allAssignments = loadSyncedAssignments();
  const assignments = allAssignments.filter(
    (a) =>
      (a.courseId && a.courseId === course.id) ||
      matchesCourse(a.courseName, course)
  );

  const customMaterials = loadCustomStudyMaterials(course.name);

  // Trilhas em bs_offline_tracks
  const trackSummaries: string[] = [];
  const offlineTracks = safeReadLocalJson<any[]>("bs_offline_tracks");
  if (Array.isArray(offlineTracks)) {
    for (const tr of offlineTracks) {
      if (tr?.id === course.id || matchesCourse(tr?.title || tr?.name, course)) {
        const mods = Array.isArray(tr.modules) ? tr.modules : [];
        for (const m of mods) {
          const concepts = Array.isArray(m.keyConcepts) ? m.keyConcepts.join(", ") : "";
          const line = `${m.title || ""}${m.summary ? `: ${m.summary}` : ""}${concepts ? ` (Conceitos: ${concepts})` : ""}`.trim();
          if (line && !line.includes("Exploramos as raízes epistemológicas")) {
            trackSummaries.push(line);
          }
          if (Array.isArray(m.lessons)) {
            for (const l of m.lessons) {
              if (l?.conceptText && !l.conceptText.includes("prevenção de erros sistêmicos") && !l.conceptText.includes("exige examinar o problema que ela veio solucionar")) {
                trackSummaries.push(`${l.title || "Aula"}: ${l.conceptText}`);
              }
            }
          }
        }
      }
    }
  }

  // Tarefas em brain_studio_tasks_v3
  const taskSnippets: string[] = [];
  const tasks = safeReadLocalJson<any[]>("brain_studio_tasks_v3");
  if (Array.isArray(tasks)) {
    for (const tk of tasks) {
      if (matchesCourse(tk?.category, course) || matchesCourse(tk?.title, course)) {
        if (tk?.title) taskSnippets.push(String(tk.title).trim());
      }
    }
  }

  // Decks de flashcards em bs_offline_decks
  const flashcardSnippets: string[] = [];
  const decks = safeReadLocalJson<any[]>("bs_offline_decks");
  if (Array.isArray(decks)) {
    for (const d of decks) {
      if (matchesCourse(d?.category || d?.title, course)) {
        const text = `${d.title || ""}${d.description ? ` - ${d.description}` : ""}`.trim();
        if (text) flashcardSnippets.push(text);
      }
    }
  }

  // Obras da biblioteca em brain_biblioteca_obras
  const librarySnippets: string[] = [];
  const obras = safeReadLocalJson<any[]>("brain_biblioteca_obras");
  if (Array.isArray(obras)) {
    for (const ob of obras) {
      if (matchesCourse(ob?.categoria || ob?.titulo, course)) {
        const caps = Array.isArray(ob?.capitulos)
          ? ob.capitulos.slice(0, 3).map((c: any) => `${c.titulo || ""}: ${(c.conteudo || "").slice(0, 220)}`).join(" | ")
          : "";
        const text = `${ob.titulo || ""}${ob.resumo ? `: ${ob.resumo}` : ""}${caps ? ` (${caps})` : ""}`.trim();
        if (text) librarySnippets.push(text);
      }
    }
  }

  // Montar digest textual rico para a IA interpretar
  const digestParts: string[] = [];
  let avaItemsCount = 0;

  if (avaSections.length > 0) {
    digestParts.push("=== SEÇÕES E MATERIAIS DO AVA MOODLE ===");
    for (const sec of avaSections) {
      const itemLines = Array.isArray(sec.items)
        ? sec.items.map((it) => {
            avaItemsCount++;
            return `  * [${it.type || "recurso"}] ${it.name}${it.description ? ` — ${it.description}` : ""}`;
          })
        : [];
      digestParts.push(
        `Unidade/Seção: ${sec.name}${sec.summary ? ` (${sec.summary})` : ""}\n${itemLines.join("\n")}`
      );
    }
  }

  if (assignments.length > 0) {
    digestParts.push(
      "=== ATIVIDADES E AVALIAÇÕES DO AVA ===\n" +
        assignments
          .map((a) => `- ${a.title} (${a.type || "tarefa"}): ${a.description || ""}`)
          .join("\n")
    );
  }

  if (customMaterials.length > 0) {
    digestParts.push(
      "=== MATERIAIS ENVIADOS / ANOTADOS PELO ESTUDANTE ===\n" +
        customMaterials
          .map((m) => `[${m.title} (${m.sourceType})]:\n${m.text.slice(0, 3000)}`)
          .join("\n\n")
    );
  }

  if (trackSummaries.length > 0) {
    digestParts.push("=== TRILHAS DE ESTUDO ===\n" + trackSummaries.slice(0, 12).join("\n"));
  }
  if (taskSnippets.length > 0) {
    digestParts.push("=== TAREFAS REGISTRADAS ===\n" + taskSnippets.map((t) => `- ${t}`).join("\n"));
  }
  if (flashcardSnippets.length > 0) {
    digestParts.push("=== DECKS DE FLASHCARDS ===\n" + flashcardSnippets.map((f) => `- ${f}`).join("\n"));
  }
  if (librarySnippets.length > 0) {
    digestParts.push("=== BIBLIOTECA ===\n" + librarySnippets.join("\n"));
  }

  const rawContentDigest = digestParts.join("\n\n").slice(0, 12000);
  const bankEntry = findCurricularDatabaseEntry(course.name);
  const hashBasis = JSON.stringify({
    id: course.id,
    name: course.name,
    digest: rawContentDigest,
    hasBank: Boolean(bankEntry),
    v: 2,
  });

  return {
    course,
    avaSections,
    assignments,
    customMaterials,
    trackSummaries,
    taskSnippets,
    flashcardSnippets,
    librarySnippets,
    rawContentDigest,
    rawSourcesSummary: {
      avaSectionsCount: avaSections.length,
      avaItemsCount,
      assignmentsCount: assignments.length,
      materialsCount: customMaterials.length,
      tracksCount: trackSummaries.length,
      tasksCount: taskSnippets.length,
      flashcardsCount: flashcardSnippets.length,
      totalCharacters: rawContentDigest.length,
    },
    contentHash: computeSimpleHash(hashBasis),
  };
}

/**
 * Busca no backend (/api/ava/course-contents/:courseId) as seções do AVA Moodle que ainda não estão em cache.
 */
export async function fetchAndCacheAllAvaSections(user?: Partial<UserProfile> | null): Promise<number> {
  if (typeof fetch === "undefined") return 0;

  const courses = getEnrolledAcademicCourses();
  const campusUrl = user?.ifesAccount?.campusUrl || "https://ava3.cefor.ifes.edu.br";
  const token = user?.ifesAccount?.token || "";
  let cachedCount = 0;

  for (const course of courses) {
    const existing = loadCachedCourseSections(course.id, course.name);
    if (existing.length > 0) {
      cachedCount += existing.length;
      continue;
    }

    try {
      const query = new URLSearchParams();
      if (campusUrl) query.append("campusUrl", campusUrl);
      if (token) query.append("token", token);

      const controller = new AbortController();
      const tId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(
        `${getApiBaseUrl()}/api/ava/course-contents/${encodeURIComponent(course.id)}?${query.toString()}`,
        { signal: controller.signal }
      );
      clearTimeout(tId);

      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.sections) && data.sections.length > 0) {
          const mapped: CachedAvaSection[] = data.sections.map((s: any) => ({
            id: String(s.id || `sec-${Math.random()}`),
            name: String(s.name || "Unidade Curricular"),
            summary: String(s.summary || ""),
            items: Array.isArray(s.modules)
              ? s.modules.map((m: any) => ({
                  id: String(m.id),
                  name: String(m.name || "Recurso"),
                  type: String(m.modname || "resource"),
                  url: m.url,
                  description: m.description,
                  completed: Boolean(m.completed),
                }))
              : Array.isArray(s.items)
              ? s.items
              : [],
          }));
          saveCachedCourseSections(course.id, course.name, mapped);
          cachedCount += mapped.length;
        }
      }
    } catch {
      // Silencioso: se Moodle offline/não conectado, segue para outras fontes locais/ementa
    }
  }

  return cachedCount;
}

/**
 * Constrói simulações coerentes (EcoChallenge, BusinessTycoon e CodeBreaker)
 * estritamente a partir dos tópicos, perguntas e contexto da própria disciplina.
 */
function buildCoherentSimulationPack(
  course: IfesCourse,
  topics: AcademicTopicDefinition[],
  quizQuestions: AcademicQuestionItem[],
  aiSim?: Partial<SimulationPack> | null
): SimulationPack {
  const safeTopics = topics.length > 0
    ? topics
    : [
        {
          id: "t_default",
          name: course.name,
          unitName: "Unidade 1",
          description: `Fundamentos de ${course.name}`,
          keyConcepts: [course.name],
          referenceSummary: course.name,
          difficulty: "Médio" as const,
        },
      ];

  // 1. EcoScenario temático da disciplina
  const aiEco = aiSim?.ecoScenario;
  const ecoScenario: EcoScenarioData =
    aiEco && Array.isArray(aiEco.projects) && aiEco.projects.length >= 3
      ? {
          themeTitle: aiEco.themeTitle || `Gestão Aplicada: ${course.name}`,
          subtitle: aiEco.subtitle || `Decisões estratégicas nos projetos de ${course.name}`,
          ecoMetricLabel: aiEco.ecoMetricLabel || "Impacto Acadêmico",
          revMetricLabel: aiEco.revMetricLabel || "Resultado Prático",
          projects: aiEco.projects.slice(0, 6).map((p, i) => ({
            id: p.id || `ep_${i}`,
            name: p.name,
            description: p.description,
            cost: Number(p.cost) || 1200,
            ecoGain: Number(p.ecoGain) || 15,
            revGain: Number(p.revGain) || 1800,
            satisfactionGain: Number(p.satisfactionGain) || 10,
            topicTag: p.topicTag || safeTopics[i % safeTopics.length].name,
            explanation: p.explanation || `Projeto baseado em ${safeTopics[i % safeTopics.length].name}.`,
          })),
          crises:
            Array.isArray(aiEco.crises) && aiEco.crises.length > 0
              ? aiEco.crises
              : [
                  {
                    id: `crisis_${course.id}`,
                    title: `Desafio Técnico em ${safeTopics[0].name}`,
                    description: `Surgiu um gargalo crítico envolvendo ${safeTopics[0].name} na disciplina ${course.name}. Qual abordagem seguir?`,
                    options: [
                      {
                        label: `Aplicar boas práticas de ${safeTopics[0].keyConcepts?.[0] || safeTopics[0].name}`,
                        cost: 900,
                        ecoImpact: 14,
                        revImpact: 600,
                        satImpact: 10,
                        feedback: `Decisão alinhada aos fundamentos de ${course.name}!`,
                      },
                      {
                        label: "Ignorar validação técnica para economizar tempo",
                        cost: 0,
                        ecoImpact: -12,
                        revImpact: -200,
                        satImpact: -12,
                        feedback: `A falta de rigor técnico comprometeu ${safeTopics[0].name}.`,
                      },
                    ],
                  },
                ],
        }
      : {
          themeTitle: `Laboratório de Decisões • ${course.name}`,
          subtitle: `Aplique os conceitos de ${course.name} para equilibrar qualidade, recursos e impacto`,
          ecoMetricLabel: "Rigor & Sustentabilidade",
          revMetricLabel: "Retorno Técnico",
          projects: safeTopics.slice(0, 4).map((tp, idx) => ({
            id: `sim_eco_${course.id}_${idx}`,
            name: `Iniciativa: ${tp.name}`,
            description: tp.description || `Implementação prática de ${tp.keyConcepts.join(", ")} em ${course.name}.`,
            cost: 1200 + idx * 450,
            ecoGain: 14 + idx * 3,
            revGain: 1600 + idx * 400,
            satisfactionGain: 10 + idx * 2,
            topicTag: tp.unitName || tp.name,
            explanation: tp.referenceSummary || `Baseado em ${tp.name}.`,
          })),
          crises: safeTopics.slice(0, 2).map((tp, idx) => ({
            id: `sim_crisis_${course.id}_${idx}`,
            title: `Ocorrência Crítica: ${tp.name}`,
            description: `Um problema real ligado a "${tp.keyConcepts[0] || tp.name}" exige escolha imediata em ${course.name}.`,
            options: [
              {
                label: `Revisar protocolos de ${tp.keyConcepts[0] || tp.name}`,
                cost: 800,
                ecoImpact: 14,
                revImpact: 500,
                satImpact: 10,
                feedback: `A aplicação correta de ${tp.name} estabilizou o cenário.`,
              },
              {
                label: "Improvisar sem base metodológica",
                cost: 0,
                ecoImpact: -12,
                revImpact: -300,
                satImpact: -10,
                feedback: `Desrespeitar os princípios de ${tp.name} gerou retrabalho.`,
              },
            ],
          })),
        };

  // 2. TycoonScenario temático da disciplina
  const aiTyc = aiSim?.tycoonScenario;
  const tycoonScenario: TycoonScenarioData =
    aiTyc && Array.isArray(aiTyc.roles) && aiTyc.roles.length >= 2
      ? {
          domainTitle: aiTyc.domainTitle || `Simulador Aplicado: ${course.name}`,
          subtitle: aiTyc.subtitle || `Gestão de projetos e entregas de ${course.name}`,
          companyLabel: aiTyc.companyLabel || `Núcleo de ${course.shortname || course.name}`,
          productLabel: aiTyc.productLabel || "Entregas Técnicas",
          rawMaterialLabel: aiTyc.rawMaterialLabel || "Insumos / Recursos",
          roles: aiTyc.roles,
          macroEvents: Array.isArray(aiTyc.macroEvents) && aiTyc.macroEvents.length > 0 ? aiTyc.macroEvents : safeTopics.slice(0, 4).map((tp, idx) => ({
            month: (idx + 1) * 2,
            title: `Ciclo Avaliativo: ${tp.name}`,
            description: tp.description || `Demanda focada em ${tp.name}.`,
            impactType: idx % 2 === 0 ? "positive" : "neutral",
            demandMultiplier: idx % 2 === 0 ? 1.25 : 1.05,
            costMultiplier: 1.0,
            topicReference: tp.unitName || tp.name,
          })),
          upgrades: Array.isArray(aiTyc.upgrades) && aiTyc.upgrades.length > 0 ? aiTyc.upgrades : safeTopics.slice(0, 3).map((tp, idx) => ({
            id: `upg_${course.id}_${idx}`,
            name: `Domínio em ${tp.keyConcepts[0] || tp.name}`,
            description: `Aplica ${tp.name} para elevar qualidade e reduzir custos.`,
            cost: 2200 + idx * 800,
            unlocked: false,
            effectText: `+${15 + idx * 5}% Eficiência em ${course.shortname || course.name}`,
          })),
        }
      : {
          domainTitle: `Simulador IFES • ${course.name}`,
          subtitle: `Gerencie equipe, insumos e qualidade aplicando ${course.name}`,
          companyLabel: `Estúdio Técnico de ${course.shortname || course.name}`,
          productLabel: "Projetos & Soluções",
          rawMaterialLabel: "Recursos Técnicos",
          roles: [
            {
              id: "role_estag",
              title: `Estagiário de ${course.shortname || "Pesquisa"}`,
              specialty: safeTopics[0]?.keyConcepts[0] || "Apoio Operacional",
              monthlySalary: 900,
              efficiencyBonus: 10,
              qualityBonus: 5,
              moraleBonus: 8,
              avatar: "🎓",
            },
            {
              id: "role_esp",
              title: `Especialista em ${safeTopics[0]?.name.slice(0, 26) || "Execução"}`,
              specialty: safeTopics[0]?.name || course.name,
              monthlySalary: 2600,
              efficiencyBonus: 24,
              qualityBonus: 18,
              moraleBonus: 5,
              avatar: "🧠",
            },
            {
              id: "role_coord",
              title: `Líder de ${safeTopics[1]?.name.slice(0, 24) || "Qualidade"}`,
              specialty: safeTopics[1]?.name || "Coordenação",
              monthlySalary: 3800,
              efficiencyBonus: 30,
              qualityBonus: 25,
              moraleBonus: 15,
              avatar: "⚡",
            },
          ],
          macroEvents: safeTopics.slice(0, 4).map((tp, idx) => ({
            month: Math.min(12, (idx + 1) * 3 - 1),
            title: `Foco Acadêmico: ${tp.name}`,
            description: tp.description || `Demanda do ciclo voltada a ${tp.name} (${course.name}).`,
            impactType: idx === 1 ? "negative" : "positive",
            demandMultiplier: idx === 1 ? 0.9 : 1.3,
            costMultiplier: idx === 1 ? 1.15 : 1.0,
            topicReference: tp.unitName || tp.name,
          })),
          upgrades: safeTopics.slice(0, 3).map((tp, idx) => ({
            id: `upg_${course.id}_${idx}`,
            name: `Metodologia: ${tp.keyConcepts[0] || tp.name}`,
            description: `Integra ${tp.name} ao fluxo de trabalho da equipe.`,
            cost: 2800 + idx * 1200,
            unlocked: false,
            effectText: `+${15 + idx * 5}% Capacidade & Valor`,
          })),
        };

  // 3. CipherChallenges para CodeBreakerGame (checkpoints pedagógicos)
  const rawCiphers = Array.isArray(aiSim?.cipherChallenges) ? aiSim.cipherChallenges : [];
  const cipherChallenges: CipherChallengeItem[] =
    rawCiphers.length >= 2
      ? rawCiphers.slice(0, 5).map((c, idx) => ({
          id: c.id || `cc_${course.id}_${idx}`,
          topicName: c.topicName || safeTopics[0].name,
          prompt: c.prompt,
          options: (Array.isArray(c.options) && c.options.length === 4 ? c.options : ["Opção A", "Opção B", "Opção C", "Opção D"]) as [string, string, string, string],
          correctIndex: typeof c.correctIndex === "number" ? c.correctIndex : 0,
          explanation: c.explanation || `Conceito de ${course.name}.`,
        }))
      : quizQuestions.slice(0, 4).map((q, idx) => ({
          id: `cc_from_q_${q.id || idx}`,
          topicName: q.topicName || safeTopics[0].name,
          prompt: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        }));

  return {
    ecoScenario,
    tycoonScenario,
    cipherChallenges,
  };
}

/**
 * Extrai palavras-chave limpas de textos reais de uma matéria (quando a matéria é personalizada
 * e a IA está offline).
 */
function extractTermsFromCollectedMaterials(
  course: IfesCourse,
  collected: CollectedCourseMaterials
): AcademicWordTermItem[] {
  const stopWords = new Set([
    "DISCIPLINA", "UNIDADE", "MODULO", "ATIVIDADE", "ESTUDO", "APLICACAO", "TRABALHO",
    "TAREFA", "AVALIACAO", "CONCEITO", "EXERCICIO", "MATERIA", "CONTEUDO", "MATERIAL",
    "SOBRE", "ENTRE", "COMO", "PARA", "MAIS", "PELO", "PELA", "SUAS", "SEUS",
    "GERAL", "SISTEMA", "PROCESSO", "SECAO", "TOPICO",
  ]);

  const rawSources: { text: string; source: string }[] = [];
  for (const sec of collected.avaSections) {
    rawSources.push({ text: `${sec.name} ${sec.summary || ""}`, source: sec.name });
    for (const it of sec.items) {
      rawSources.push({ text: `${it.name} ${it.description || ""}`, source: sec.name });
    }
  }
  for (const mat of collected.customMaterials) {
    rawSources.push({ text: `${mat.title} ${mat.text}`, source: mat.title });
  }
  for (const ass of collected.assignments) {
    rawSources.push({ text: `${ass.title} ${ass.description || ""}`, source: ass.title });
  }
  for (const tr of collected.trackSummaries) {
    rawSources.push({ text: tr, source: "Trilha de Estudos" });
  }

  const found = new Map<string, AcademicWordTermItem>();
  for (const src of rawSources) {
    const tokens = src.text.split(/[\s,.;:!?()[\]{}"'\/\\-]+/);
    for (const tk of tokens) {
      const clean = cleanUppercaseWord(tk);
      if (clean.length >= 5 && clean.length <= 10 && !stopWords.has(clean) && !found.has(clean)) {
        const snippet = src.text.replace(/\s+/g, " ").trim().slice(0, 140);
        found.set(clean, {
          id: `syn_w_${course.id}_${found.size}`,
          courseId: course.id,
          courseName: course.name,
          topicName: src.source,
          word: clean,
          displayWord: tk.trim(),
          hint: `Termo extraído de "${src.source}" em ${course.name}.`,
          explanation: `Contexto no material: "${snippet}"`,
          referenceSource: `AVA/Material • ${src.source}`,
        });
      }
      if (found.size >= 8) break;
    }
    if (found.size >= 8) break;
  }

  return Array.from(found.values());
}

/**
 * Sintetiza ou normaliza um `InterpretedSubjectPack` completo e 100% isolado na disciplina.
 */
export function synthesizeDeterministicSubjectPack(
  course: IfesCourse,
  collected: CollectedCourseMaterials,
  aiPack?: Partial<InterpretedSubjectPack> | null
): InterpretedSubjectPack {
  const bankEntry = findCurricularDatabaseEntry(course.name);
  const hasRealAvaOrMaterials =
    collected.avaSections.length > 0 ||
    collected.assignments.length > 0 ||
    collected.customMaterials.length > 0 ||
    collected.trackSummaries.length > 0 ||
    collected.flashcardSnippets.length > 0 ||
    collected.librarySnippets.length > 0;

  // Caso 1: A IA respondeu com sucesso
  if (aiPack && Array.isArray(aiPack.topics) && aiPack.topics.length > 0) {
    const sourceMode: CurriculumSourceMode =
      collected.avaSections.length > 0
        ? "ava_ai_interpreted"
        : collected.customMaterials.length > 0
        ? "materials_ai_interpreted"
        : "ifes_syllabus_bank";

    const topics: AcademicTopicDefinition[] = aiPack.topics;
    const quizQuestions: AcademicQuestionItem[] =
      Array.isArray(aiPack.quizQuestions) && aiPack.quizQuestions.length > 0
        ? aiPack.quizQuestions
        : bankEntry?.questions || [];
    const memoryPairs: AcademicMemoryPairItem[] =
      Array.isArray(aiPack.memoryPairs) && aiPack.memoryPairs.length >= 3
        ? aiPack.memoryPairs
        : bankEntry?.memoryPairs || [];
    const wordTerms: AcademicWordTermItem[] =
      Array.isArray(aiPack.wordTerms) && aiPack.wordTerms.length >= 2
        ? aiPack.wordTerms
        : bankEntry?.wordTerms || extractTermsFromCollectedMaterials(course, collected);
    const mathProblems: AcademicQuantitativeProblem[] =
      Array.isArray(aiPack.mathProblems) && aiPack.mathProblems.length > 0
        ? aiPack.mathProblems
        : bankEntry?.mathProblems || [];
    const logicChallenges: AcademicLogicChallengeItem[] =
      Array.isArray(aiPack.logicChallenges) && aiPack.logicChallenges.length > 0
        ? aiPack.logicChallenges
        : bankEntry?.logicChallenges || [];

    const simulationPack = buildCoherentSimulationPack(
      course,
      topics,
      quizQuestions,
      aiPack.simulationPack
    );

    return {
      courseId: course.id,
      courseName: course.name,
      courseCode: course.code,
      contentHash: collected.contentHash,
      updatedAt: new Date().toISOString(),
      sourceMode,
      insufficientContent: false,
      rawSourcesSummary: collected.rawSourcesSummary,
      topics,
      quizQuestions,
      memoryPairs,
      wordTerms,
      mathProblems,
      logicChallenges,
      simulationPack,
    };
  }

  // Caso 2: Sem conteúdo real E sem ementa cadastrada -> informa explicitamente insuficiência (sem inventar!)
  if (!hasRealAvaOrMaterials && !bankEntry) {
    return {
      courseId: course.id,
      courseName: course.name,
      courseCode: course.code,
      contentHash: collected.contentHash,
      updatedAt: new Date().toISOString(),
      sourceMode: "insufficient_content",
      insufficientContent: true,
      rawSourcesSummary: collected.rawSourcesSummary,
      topics: [],
      quizQuestions: [],
      memoryPairs: [],
      wordTerms: [],
      mathProblems: [],
      logicChallenges: [],
      simulationPack: buildCoherentSimulationPack(course, [], [], null),
    };
  }

  // Caso 3: Temos conteúdos reais do AVA/Materiais e/ou ementa oficial da própria matéria
  const topics: AcademicTopicDefinition[] = [];

  // Adiciona tópicos extraídos das seções reais do AVA Moodle
  collected.avaSections.forEach((sec, idx) => {
    const concepts = sec.items.map((it) => it.name).filter(Boolean).slice(0, 5);
    topics.push({
      id: `ava_sec_${course.id}_${idx}`,
      name: sec.name,
      unitName: `AVA IFES • ${sec.name}`,
      description: sec.summary || (concepts.length > 0 ? `Recursos: ${concepts.join(", ")}` : `Conteúdo do AVA em ${course.name}`),
      keyConcepts: concepts.length > 0 ? concepts : [sec.name],
      referenceSummary: `Extraído diretamente do AVA Moodle de ${course.name}: ${sec.name}. ${sec.summary || ""}`.trim(),
      difficulty: "Médio",
    });
  });

  // Adiciona tópicos de materiais customizados enviados pelo estudante
  collected.customMaterials.forEach((mat, idx) => {
    topics.push({
      id: `mat_top_${course.id}_${idx}`,
      name: mat.title,
      unitName: `Material Enviado (${mat.sourceType.toUpperCase()})`,
      description: mat.text.replace(/\s+/g, " ").trim().slice(0, 140),
      keyConcepts: [mat.title],
      referenceSummary: mat.text.slice(0, 400),
      difficulty: "Médio",
    });
  });

  // Complementa com ementa da própria matéria (se houver e se topics estiver vazio/curto)
  if (bankEntry) {
    for (const bt of bankEntry.topics) {
      if (!topics.some((t) => normalizeMatch(t.name) === normalizeMatch(bt.name))) {
        topics.push(bt);
      }
    }
  }

  // Extrai pares/questões/termos quando não há bankEntry mas há materiais reais (ex: disciplina personalizada)
  const extractedPairs: AcademicMemoryPairItem[] = [];
  const extractedQuestions: AcademicQuestionItem[] = [];
  const extractedLogic: AcademicLogicChallengeItem[] = [];

  if (!bankEntry && hasRealAvaOrMaterials) {
    // Cria pares de memória conceituais a partir das seções/itens reais do AVA ou materiais
    for (const sec of collected.avaSections) {
      for (const it of sec.items) {
        if (it.name && (it.description || sec.summary)) {
          extractedPairs.push({
            id: `syn_mem_${course.id}_${extractedPairs.length}`,
            courseId: course.id,
            courseName: course.name,
            topicName: sec.name,
            termA: it.name.slice(0, 42),
            termB: (it.description || sec.summary || sec.name).slice(0, 90),
            hint: sec.name,
            referenceSource: `AVA IFES • ${sec.name}`,
          });
        }
      }
    }
    for (const ass of collected.assignments) {
      if (ass.title && ass.description) {
        extractedPairs.push({
          id: `syn_mem_ass_${course.id}_${extractedPairs.length}`,
          courseId: course.id,
          courseName: course.name,
          topicName: ass.title,
          termA: ass.title.slice(0, 42),
          termB: ass.description.slice(0, 90),
          hint: `${ass.type || "Atividade"} • ${course.name}`,
          referenceSource: `AVA Tarefa • ${ass.title}`,
        });
      }
    }

    // Cria questões estruturadas fiéis às unidades/itens reais disponíveis
    if (topics.length >= 2) {
      topics.slice(0, 5).forEach((tp, idx) => {
        const otherTopics = topics.filter((_, i) => i !== idx).map((o) => o.name);
        const distractors = [
          ...otherTopics.slice(0, 3),
          "Tema pertencente a outra disciplina fora da ementa",
          "Conteúdo não abordado nos módulos",
          "Tópico exclusivo de área externa",
        ].slice(0, 3);

        const conceptDesc = tp.description || tp.referenceSummary.slice(0, 120);
        const rawOpts = [tp.name, ...distractors];
        const correctVal = tp.name;
        const rotated = [...rawOpts.slice(idx % 4), ...rawOpts.slice(0, idx % 4)];

        extractedQuestions.push({
          id: `syn_q_${course.id}_${idx}`,
          courseId: course.id,
          courseName: course.name,
          topicId: tp.id,
          topicName: tp.name,
          unitName: tp.unitName || tp.name,
          question: `Em ${course.name}, qual unidade ou tópico trata especificamente de: "${conceptDesc}"?`,
          options: rotated as [string, string, string, string],
          correctIndex: Math.max(0, rotated.indexOf(correctVal)),
          explanation: `De acordo com os conteúdos registrados para ${course.name}, essa descrição corresponde a "${tp.name}".`,
          difficulty: tp.difficulty,
          referenceSource: `Conteúdo Real • ${tp.unitName || course.name}`,
        });
      });

      extractedLogic.push({
        id: `syn_log_${course.id}_1`,
        courseId: course.id,
        courseName: course.name,
        topicName: topics[0].name,
        title: `Associação Curricular • ${course.name}`,
        instruction: "Identifique o conceito aderente ao conteúdo estudado:",
        question: `Entre os itens abaixo, qual faz parte diretamente da unidade "${topics[0].name}" em ${course.name}?`,
        options: [
          topics[0].keyConcepts[0] || topics[0].name,
          "Cálculo diferencial de motores trifásicos",
          "Sintaxe de compilação em Assembly x86",
          "Legislação aduaneira marítima",
        ].filter((v, i, arr) => arr.indexOf(v) === i),
        correctAnswer: topics[0].keyConcepts[0] || topics[0].name,
        explanation: `"${topics[0].keyConcepts[0] || topics[0].name}" integra os conteúdos reais desta matéria no seu plano de estudos.`,
        referenceSource: `AVA/Material • ${topics[0].name}`,
      });
    }
  }

  const finalQuestions = bankEntry ? bankEntry.questions : extractedQuestions;
  const finalMemoryPairs = bankEntry ? bankEntry.memoryPairs : extractedPairs;
  const finalWordTerms = bankEntry
    ? bankEntry.wordTerms
    : extractTermsFromCollectedMaterials(course, collected);
  const finalMath = bankEntry ? bankEntry.mathProblems : [];
  const finalLogic = bankEntry ? bankEntry.logicChallenges : extractedLogic;

  const sourceMode: CurriculumSourceMode =
    collected.avaSections.length > 0
      ? "ava_structured"
      : collected.customMaterials.length > 0
      ? "materials_ai_interpreted"
      : "ifes_syllabus_bank";

  return {
    courseId: course.id,
    courseName: course.name,
    courseCode: course.code,
    contentHash: collected.contentHash,
    updatedAt: new Date().toISOString(),
    sourceMode,
    insufficientContent:
      topics.length === 0 &&
      finalQuestions.length === 0 &&
      finalMemoryPairs.length === 0,
    rawSourcesSummary: collected.rawSourcesSummary,
    topics,
    quizQuestions: finalQuestions,
    memoryPairs: finalMemoryPairs,
    wordTerms: finalWordTerms,
    mathProblems: finalMath,
    logicChallenges: finalLogic,
    simulationPack: buildCoherentSimulationPack(course, topics, finalQuestions, null),
  };
}

let geminiQuotaCooldownUntil = 0;

/**
 * Lê, interpreta e persiste o pacote curricular completo de UMA matéria para gamificação.
 */
export async function interpretCourseForGames(
  course: IfesCourse,
  user?: Partial<UserProfile> | null,
  forceRefresh = false,
  options?: { skipAi?: boolean }
): Promise<InterpretedSubjectPack> {
  const collected = collectAllMaterialsForCourse(course);
  const existing = getInterpretedSubjectPack(course.name, course.id);

  if (
    !forceRefresh &&
    existing &&
    existing.contentHash === collected.contentHash &&
    !existing.insufficientContent &&
    existing.topics.length > 0
  ) {
    return existing;
  }

  const bankEntry = findCurricularDatabaseEntry(course.name);
  const hasRealContent = collected.rawContentDigest.length >= 25;
  const aiAllowed =
    !options?.skipAi &&
    Date.now() >= geminiQuotaCooldownUntil &&
    (hasRealContent || Boolean(bankEntry)) &&
    typeof fetch !== "undefined";

  let aiPack: Partial<InterpretedSubjectPack> | null = null;

  // Só chama a IA se houver conteúdo real ou ementa oficial conhecida e não estiver em janela de cooldown
  if (aiAllowed) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 18000);

      const topicsHint = bankEntry ? bankEntry.topics.map((t) => t.name) : [];
      const res = await fetch(`${getApiBaseUrl()}/api/games/interpret-curriculum`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          courseId: course.id,
          courseName: course.name,
          courseCode: course.code || "",
          rawContentDigest: collected.rawContentDigest,
          topicsHint,
        }),
      });
      clearTimeout(timeoutId);

      if (res.status === 429) {
        geminiQuotaCooldownUntil = Date.now() + 60000;
      } else if (res.ok) {
        const json = await res.json();
        if (json?.success && json.pack) {
          aiPack = json.pack as Partial<InterpretedSubjectPack>;
        } else if (json?.reason === "RATE_LIMITED") {
          const waitSec = Math.max(15, Number(json.retryAfterSeconds) || 60);
          geminiQuotaCooldownUntil = Date.now() + waitSec * 1000;
        }
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.warn(`[CurriculumPipeline] IA indisponível para "${course.name}", usando síntese local:`, err?.message);
      }
    }
  }

  const finalPack = synthesizeDeterministicSubjectPack(course, collected, aiPack);
  saveInterpretedSubjectPack(finalPack);

  // Persiste também no Firestore quando usuário estiver autenticado
  const uid = user?.id || user?.uid || "";
  if (uid && uid !== "local_user") {
    try {
      const safeDocId = (course.id || normalizeMatch(course.name).replace(/\s+/g, "_")).slice(0, 80);
      await FirestoreService.setDocument(
        `users/${uid}/interpretedCurriculum`,
        safeDocId,
        {
          ...finalPack,
          // Evita ultrapassar limites do Firestore mantendo resumo compacto
          quizQuestions: finalPack.quizQuestions.slice(0, 10),
          memoryPairs: finalPack.memoryPairs.slice(0, 10),
          wordTerms: finalPack.wordTerms.slice(0, 10),
          mathProblems: finalPack.mathProblems.slice(0, 8),
          logicChallenges: finalPack.logicChallenges.slice(0, 6),
        }
      );
    } catch (err) {
      console.warn("[CurriculumPipeline] Falha ao salvar no Firestore:", err);
    }
  }

  return finalPack;
}

/**
 * Lê e interpreta TODAS as matérias matriculadas/cadastradas para a área de gamificação.
 * Prioriza chamadas de IA dentro da cota (sem rajadas paralelas) e sintetiza localmente as demais.
 */
export async function syncAndInterpretAllCourses(
  user?: Partial<UserProfile> | null,
  options?: {
    forceRefresh?: boolean;
    onProgress?: (progress: SyncCurriculumProgress) => void;
  }
): Promise<SyncCurriculumResult> {
  const avaSectionsCount = await fetchAndCacheAllAvaSections(user);
  const courses = getEnrolledAcademicCourses();
  const packs: InterpretedSubjectPack[] = [];
  const insufficientCourses: string[] = [];

  // Prioriza matérias sem ementa pré-estruturada (que mais se beneficiam de IA) e limita a 3 chamadas IA por rodada
  const MAX_AI_CALLS_PER_SYNC = 3;
  let aiCallsUsed = 0;

  const prioritized = [...courses].sort((a, b) => {
    const aHasBank = findCurricularDatabaseEntry(a.name) ? 1 : 0;
    const bHasBank = findCurricularDatabaseEntry(b.name) ? 1 : 0;
    return aHasBank - bHasBank;
  });

  let completed = 0;
  for (const course of prioritized) {
    options?.onProgress?.({
      completed,
      total: courses.length,
      currentCourseName: course.name,
    });

    const collected = collectAllMaterialsForCourse(course);
    const existing = getInterpretedSubjectPack(course.name, course.id);
    const needsRecompute =
      Boolean(options?.forceRefresh) ||
      !existing ||
      existing.contentHash !== collected.contentHash ||
      existing.insufficientContent ||
      existing.topics.length === 0;

    let skipAi = true;
    if (needsRecompute && aiCallsUsed < MAX_AI_CALLS_PER_SYNC && Date.now() >= geminiQuotaCooldownUntil) {
      const hasRaw = collected.rawContentDigest.length >= 25;
      const hasBank = Boolean(findCurricularDatabaseEntry(course.name));
      if (hasRaw || hasBank) {
        skipAi = false;
        aiCallsUsed++;
      }
    }

    const pack = await interpretCourseForGames(course, user, Boolean(options?.forceRefresh), { skipAi });
    packs.push(pack);
    if (pack.insufficientContent) {
      insufficientCourses.push(pack.courseName);
    }

    completed++;
    options?.onProgress?.({
      completed,
      total: courses.length,
      currentCourseName: course.name,
    });
  }

  return {
    totalCourses: courses.length,
    interpretedCount: packs.filter((p) => !p.insufficientContent).length,
    avaSectionsCount,
    insufficientCourses,
    packs,
  };
}
