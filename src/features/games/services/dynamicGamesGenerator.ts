/**
 * Brain Studio - Gerador Evolutivo de Novos Estilos de Games por Conquista e Nível
 *
 * À medida que o estudante conquista os jogos atuais (joga, pontua ou desbloqueia novos níveis),
 * este motor cria automaticamente novos estilos jogáveis de minigames com regras próprias,
 * multiplicadores e foco direto nas disciplinas reais do AVA IFES para desbloqueio em níveis mais altos.
 */

import {
  DynamicGameEngine,
  MINIGAMES_CONFIG,
  MinigameDefinition,
  UserGamesProfile,
} from "../types";
import { getEnrolledAcademicCourses, KNOWN_IFES_TOPICS } from "./avaGameContentService";
import { loadAllInterpretedSubjectPacks } from "./curriculumStore";
import { db } from "../../../lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

const STORAGE_DYNAMIC_GAMES_PREFIX = "brain_studio_dynamic_games_v1_";
const memoryDynamicGamesMap = new Map<string, MinigameDefinition[]>();

interface StyleBlueprint {
  key: string;
  archetype: string;
  engine: DynamicGameEngine;
  category: MinigameDefinition["category"];
  iconName: string;
  accentColor: string;
  bgGradient: string;
  imageBanner: string;
  timeLimitSeconds: number;
  roundCount: number;
  maxMistakes?: number;
  scoreMultiplier: number;
  estimatedDuration: string;
  buildTagline: (subject: string) => string;
  buildDescription: (subject: string, topics: string[]) => string;
  buildHowToPlay: (subject: string) => string[];
}

const STYLE_BLUEPRINTS: StyleBlueprint[] = [
  {
    key: "blitz_relampago",
    archetype: "Contra-Relógio Relâmpago",
    engine: "quiz_duel",
    category: "Conhecimento",
    iconName: "Zap",
    accentColor: "#F59E0B",
    bgGradient: "from-amber-600/25 via-orange-500/10 to-transparent",
    imageBanner: "/src/assets/images/game_quiz_battle_1793362261465.jpg",
    timeLimitSeconds: 75,
    roundCount: 10,
    maxMistakes: 3,
    scoreMultiplier: 1.5,
    estimatedDuration: "1 - 2 min",
    buildTagline: (subject) => `Duelo relâmpago de 75s sobre ${subject} com bônus 1.5x`,
    buildDescription: (subject, topics) =>
      `Responda a uma bateria acelerada de questões reais de ${subject} (${topics.slice(0, 2).join(", ") || "AVA IFES"}) antes que os 75 segundos acabem.`,
    buildHowToPlay: (subject) => [
      `Você tem 75 segundos para vencer 10 desafios de ${subject}.`,
      "Acertos em sequência ativam combo multiplicador de 1.5x.",
      "Limite máximo de 3 erros: pense rápido e com precisão!",
    ],
  },
  {
    key: "morte_subita",
    archetype: "Sobrevivência Morte Súbita",
    engine: "quiz_duel",
    category: "Conhecimento",
    iconName: "Flame",
    accentColor: "#EF4444",
    bgGradient: "from-rose-600/25 via-red-500/10 to-transparent",
    imageBanner: "/src/assets/images/game_quiz_battle_1793362261465.jpg",
    timeLimitSeconds: 110,
    roundCount: 12,
    maxMistakes: 1,
    scoreMultiplier: 1.85,
    estimatedDuration: "2 - 3 min",
    buildTagline: (subject) => `Modo hardcore sem margem de erro focado em ${subject}`,
    buildDescription: (subject, topics) =>
      `Desafio de alta precisão: 12 rodadas avançadas de ${subject} (${topics.slice(0, 2).join(", ") || "conteúdo AVA"}). Um único erro encerra a sequência!`,
    buildHowToPlay: (subject) => [
      `Enfrente 12 questões graduais de ${subject} em modo Sobrevivência.`,
      "Você possui apenas 1 chance (morte súbita): analise cada alternativa.",
      "Cada vitória rende pontuação multiplicada em 1.85x!",
    ],
  },
  {
    key: "matriz_conexoes",
    archetype: "Matriz de Conexões Rápidas",
    engine: "memory_matrix",
    category: "Memória",
    iconName: "Sparkles",
    accentColor: "#8B5CF6",
    bgGradient: "from-purple-600/25 via-fuchsia-500/10 to-transparent",
    imageBanner: "/src/assets/images/game_memory_cards_1793362261932.jpg",
    timeLimitSeconds: 90,
    roundCount: 6,
    scoreMultiplier: 1.45,
    estimatedDuration: "2 min",
    buildTagline: (subject) => `Conecte conceitos e definições de ${subject} sob pressão`,
    buildDescription: (subject, topics) =>
      `Associe rapidamente pares conceituais e fórmulas de ${subject} (${topics.slice(0, 2).join(", ") || "unidades do curso"}) dentro de 90 segundos.`,
    buildHowToPlay: (subject) => [
      `Embaralhamos conceitos e definições reais de ${subject}.`,
      "Selecione o conceito e sua definição correspondente para formar o par.",
      "Pares consecutivos aumentam o bônus de tempo e pontuação (1.45x).",
    ],
  },
  {
    key: "forja_terminologica",
    archetype: "Forja de Termos Técnicos",
    engine: "word_forge",
    category: "Linguagem",
    iconName: "BookOpen",
    accentColor: "#EC4899",
    bgGradient: "from-pink-600/25 via-fuchsia-500/10 to-transparent",
    imageBanner: "/src/assets/images/games_hub_banner_1793362260591.jpg",
    timeLimitSeconds: 105,
    roundCount: 6,
    scoreMultiplier: 1.55,
    estimatedDuration: "2 - 3 min",
    buildTagline: (subject) => `Decifre termos-chave e vocabulário técnico de ${subject}`,
    buildDescription: (subject, topics) =>
      `Desembaralhe e monte termos essenciais de ${subject} (${topics.slice(0, 2).join(", ") || "ementa IFES"}) usando dicas pedagógicas.`,
    buildHowToPlay: (subject) => [
      `Toque nas letras embaralhadas para reconstruir termos de ${subject}.`,
      "Use a dica contextual da disciplina sempre que precisar.",
      "Complete até 6 palavras técnicas antes do relógio zerar!",
    ],
  },
  {
    key: "maratona_quantitativa",
    archetype: "Maratona Quantitativa Extrema",
    engine: "speed_calc",
    category: "Exatas",
    iconName: "Zap",
    accentColor: "#0EA5E9",
    bgGradient: "from-sky-600/25 via-cyan-500/10 to-transparent",
    imageBanner: "/src/assets/images/games_hub_banner_1793362260591.jpg",
    timeLimitSeconds: 70,
    roundCount: 10,
    scoreMultiplier: 1.7,
    estimatedDuration: "2 min",
    buildTagline: (subject) => `Cálculos aplicados de ${subject} com tempo dinâmico`,
    buildDescription: (subject, topics) =>
      `Resolva problemas numéricos e fórmulas reais de ${subject} (${topics.slice(0, 2).join(", ") || "prática AVA"}). Acertos somam +4s no relógio!`,
    buildHowToPlay: (subject) => [
      `Resolva expressões e casos quantitativos de ${subject}.`,
      "Cada acerto adiciona +4 segundos e amplia o multiplicador (1.7x).",
      "Erros descontam 5 segundos: calcule com foco!",
    ],
  },
  {
    key: "circuito_logico",
    archetype: "Circuito Lógico Mestre",
    engine: "logic_gauntlet",
    category: "Lógica",
    iconName: "Puzzle",
    accentColor: "#10B981",
    bgGradient: "from-emerald-600/25 via-teal-500/10 to-transparent",
    imageBanner: "/src/assets/images/games_hub_banner_1793362260591.jpg",
    timeLimitSeconds: 120,
    roundCount: 6,
    maxMistakes: 2,
    scoreMultiplier: 1.75,
    estimatedDuration: "3 min",
    buildTagline: (subject) => `Dedução avançada e análise de cenários de ${subject}`,
    buildDescription: (subject, topics) =>
      `Supere 6 enigmas analíticos e dedutivos contextualizados em ${subject} (${topics.slice(0, 2).join(", ") || "módulos IFES"}).`,
    buildHowToPlay: (subject) => [
      `Analise cada problema lógico baseado em ${subject}.`,
      "Você tem até 2 erros tolerados ao longo dos 6 estágios.",
      "Justificativas detalhadas são exibidas após cada resposta.",
    ],
  },
  {
    key: "cofre_criptografico",
    archetype: "Cofre Criptográfico AVA",
    engine: "cipher_vault",
    category: "Dedução",
    iconName: "KeyRound",
    accentColor: "#6366F1",
    bgGradient: "from-indigo-600/25 via-violet-500/10 to-transparent",
    imageBanner: "/src/assets/images/games_hub_banner_1793362260591.jpg",
    timeLimitSeconds: 150,
    roundCount: 5,
    scoreMultiplier: 1.9,
    estimatedDuration: "3 - 4 min",
    buildTagline: (subject) => `Quebre o cofre de 5 dígitos respondendo desafios de ${subject}`,
    buildDescription: (subject) =>
      `Combine dedução numérica estilo Code Breaker com checkpoints reais de ${subject}: cada acerto revela um dígito exato da senha secreta!`,
    buildHowToPlay: (subject) => [
      `Responda checkpoints de ${subject} para destravar pistas da senha de 5 dígitos.`,
      "Insira palpites no cofre: Verde = posição exata, Amarelo = dígito presente.",
      "Quebre o código em até 8 tentativas para bônus de 1.9x!",
    ],
  },
  {
    key: "simulacao_executiva",
    archetype: "Simulador de Crise Executiva",
    engine: "strategy_sim",
    category: "Gestão",
    iconName: "TrendingUp",
    accentColor: "#D97706",
    bgGradient: "from-orange-600/25 via-amber-500/10 to-transparent",
    imageBanner: "/src/assets/images/game_business_tycoon_1793362262524.jpg",
    timeLimitSeconds: 180,
    roundCount: 6,
    scoreMultiplier: 2.0,
    estimatedDuration: "3 - 5 min",
    buildTagline: (subject) => `Tome decisões estratégicas de alto impacto em ${subject}`,
    buildDescription: (subject) =>
      `Simulador em 6 rodadas críticas baseado nos cenários e projetos de ${subject}: equilibre orçamento, qualidade técnica e sustentabilidade.`,
    buildHowToPlay: (subject) => [
      `Enfrente crises e decisões de projeto extraídas de ${subject}.`,
      "Cada escolha altera Orçamento, Qualidade Técnica e Impacto.",
      "Mantenha todos os indicadores positivos até a rodada 6 para pontuação 2.0x!",
    ],
  },
  {
    key: "boss_multidisciplinar",
    archetype: "Boss Acadêmico Multidisciplinar",
    engine: "quiz_duel",
    category: "Estratégia",
    iconName: "Brain",
    accentColor: "#A855F7",
    bgGradient: "from-fuchsia-600/25 via-purple-600/15 to-transparent",
    imageBanner: "/src/assets/images/game_eco_challenge_1793362262383.jpg",
    timeLimitSeconds: 140,
    roundCount: 12,
    maxMistakes: 2,
    scoreMultiplier: 2.2,
    estimatedDuration: "3 - 4 min",
    buildTagline: () => "Desafio supremo integrando TODAS as matérias do seu AVA IFES",
    buildDescription: () =>
      "Enfrente o Boss Multidisciplinar: 12 rodadas que misturam todas as suas disciplinas matriculadas e materiais interpretados com recompensa máxima.",
    buildHowToPlay: () => [
      "As questões alternam automaticamente entre todas as disciplinas do seu AVA IFES.",
      "Você tem 140 segundos e no máximo 2 erros tolerados.",
      "Multiplicador lendário de 2.2x em pontos, XP e IF Coins!",
    ],
  },
];

function getStorageKey(userId: string): string {
  return `${STORAGE_DYNAMIC_GAMES_PREFIX}${userId || "local_user"}`;
}

function getCourseDisplayShort(courseName: string): string {
  const clean = (courseName || "").trim();
  if (clean.length <= 26) return clean;
  const parts = clean.split(/[:\-&]/)[0].trim();
  if (parts.length >= 6 && parts.length <= 28) return parts;
  return clean.slice(0, 25).trim() + "...";
}

function getTopicsPoolForCourse(courseName: string): string[] {
  const packs = loadAllInterpretedSubjectPacks();
  const matchedPack = Object.values(packs).find(
    (p) => p.courseName.toLowerCase() === courseName.toLowerCase()
  );
  if (matchedPack && matchedPack.topics.length > 0) {
    return matchedPack.topics.map((t) => t.name);
  }
  const knownKey = Object.keys(KNOWN_IFES_TOPICS).find(
    (k) => k.toLowerCase() === courseName.toLowerCase()
  );
  if (knownKey) return KNOWN_IFES_TOPICS[knownKey];
  return [courseName];
}

export function loadDynamicGames(userId: string = "local_user"): MinigameDefinition[] {
  const mem = memoryDynamicGamesMap.get(userId);
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      const raw = window.localStorage.getItem(getStorageKey(userId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryDynamicGamesMap.set(userId, parsed);
          return parsed;
        }
      }
    } catch {}
  }
  return mem ? [...mem] : [];
}

export function saveDynamicGames(userId: string, games: MinigameDefinition[]): void {
  const dedupedMap = new Map<string, MinigameDefinition>();
  for (const g of games) {
    if (g && g.id) {
      dedupedMap.set(g.id, g);
    }
  }
  const sorted = Array.from(dedupedMap.values()).sort((a, b) => a.minLevel - b.minLevel);
  memoryDynamicGamesMap.set(userId, sorted);

  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.setItem(getStorageKey(userId), JSON.stringify(sorted));
    } catch (e) {
      console.warn("[DynamicGames] Erro ao salvar no localStorage:", e);
    }
  }

  if (db && userId && userId !== "local_user") {
    try {
      setDoc(
        doc(db, "jogosEstatisticas", userId),
        {
          uid: userId,
          dynamicGames: sorted,
          atualizadoEm: Date.now(),
        },
        { merge: true }
      ).catch(() => {});
    } catch {}
  }
}

export async function syncDynamicGamesFromFirestore(userId: string): Promise<MinigameDefinition[]> {
  const local = loadDynamicGames(userId);
  if (!db || !userId || userId === "local_user") return local;

  try {
    const snap = await getDoc(doc(db, "jogosEstatisticas", userId));
    if (snap.exists()) {
      const data = snap.data() as { dynamicGames?: MinigameDefinition[] };
      if (Array.isArray(data?.dynamicGames) && data.dynamicGames.length > 0) {
        const merged = new Map<string, MinigameDefinition>();
        for (const g of local) merged.set(g.id, g);
        for (const g of data.dynamicGames) {
          if (g && g.id) merged.set(g.id, g);
        }
        const combined = Array.from(merged.values()).sort((a, b) => a.minLevel - b.minLevel);
        memoryDynamicGamesMap.set(userId, combined);
        if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
          window.localStorage.setItem(getStorageKey(userId), JSON.stringify(combined));
        }
        return combined;
      }
    }
  } catch (err) {
    console.warn("[DynamicGames] Erro ao sincronizar com Firestore:", err);
  }
  return local;
}

export function getAllMinigamesConfig(userId?: string): MinigameDefinition[] {
  const dynamic = loadDynamicGames(userId || "local_user");
  const combined = [...MINIGAMES_CONFIG, ...dynamic];
  const seen = new Set<string>();
  const unique: MinigameDefinition[] = [];
  for (const game of combined) {
    if (!seen.has(game.id)) {
      seen.add(game.id);
      unique.push(game);
    }
  }
  return unique.sort((a, b) => a.minLevel - b.minLevel);
}

function buildDynamicGameDefinition(
  index: number,
  minLevel: number,
  reason: string
): MinigameDefinition {
  const blueprint = STYLE_BLUEPRINTS[index % STYLE_BLUEPRINTS.length];
  const enrolledCourses = getEnrolledAcademicCourses();
  const isMulti = blueprint.key === "boss_multidisciplinar" || enrolledCourses.length === 0;
  const targetCourse = isMulti
    ? "Multidisciplinar AVA IFES"
    : enrolledCourses[(index * 3 + Math.floor(index / STYLE_BLUEPRINTS.length)) % enrolledCourses.length].name;

  const shortSubject = isMulti ? "AVA IFES" : getCourseDisplayShort(targetCourse);
  const topics = isMulti ? ["Todas as Disciplinas"] : getTopicsPoolForCourse(targetCourse);

  const tier: "Avançado" | "Mestre" | "Lendário" =
    minLevel >= 70 ? "Lendário" : minLevel >= 48 ? "Mestre" : "Avançado";

  const tierMultiplierBonus = tier === "Lendário" ? 0.35 : tier === "Mestre" ? 0.15 : 0;
  const finalMultiplier = Number((blueprint.scoreMultiplier + tierMultiplierBonus).toFixed(2));
  const scaledCoins = Math.round(70 * finalMultiplier + minLevel * 1.2);
  const scaledXp = Math.round(95 * finalMultiplier + minLevel * 1.8);

  const cycleSuffix = Math.floor(index / STYLE_BLUEPRINTS.length) + 1;
  const titlePrefix = cycleSuffix > 1 ? ` II` : "";
  const title = isMulti
    ? `${blueprint.archetype}${titlePrefix}`
    : `${blueprint.archetype}: ${shortSubject}${cycleSuffix > 1 ? ` (${cycleSuffix})` : ""}`;

  const id = `dyn_${blueprint.key}_lvl${minLevel}_${index + 1}`;

  return {
    id,
    title,
    tagline: blueprint.buildTagline(shortSubject),
    minLevel,
    iconName: blueprint.iconName,
    category: blueprint.category,
    accentColor: blueprint.accentColor,
    bgGradient: blueprint.bgGradient,
    imageBanner: blueprint.imageBanner,
    description: blueprint.buildDescription(targetCourse, topics),
    howToPlay: blueprint.buildHowToPlay(shortSubject),
    rewardsDescription: `Até ${scaledCoins} IF Coins e ${scaledXp} XP (${finalMultiplier}x bônus)`,
    estimatedDuration: blueprint.estimatedDuration,
    isDynamic: true,
    dynamicConfig: {
      engine: blueprint.engine,
      styleArchetype: blueprint.archetype,
      subjectFocus: targetCourse,
      timeLimitSeconds: blueprint.timeLimitSeconds,
      roundCount: blueprint.roundCount,
      maxMistakes: blueprint.maxMistakes,
      scoreMultiplier: finalMultiplier,
      difficultyTier: tier,
      generatedAt: new Date().toISOString(),
      triggerReason: reason,
    },
  };
}

/**
 * Avalia os jogos já conquistados pelo estudante (partidas vencidas/jogadas e jogos desbloqueados)
 * e gera automaticamente novos estilos de games para serem desbloqueados em níveis mais altos.
 */
export function ensureDynamicGamesEvolution(
  userId: string,
  userLevel: number,
  profile?: UserGamesProfile
): {
  allGames: MinigameDefinition[];
  newlyGenerated: MinigameDefinition[];
} {
  const existingDynamic = loadDynamicGames(userId);
  const allCurrent = [...MINIGAMES_CONFIG, ...existingDynamic];

  // Quantos jogos já foram conquistados (jogados com pontuação > 0 ou desbloqueados + jogados)
  const conqueredIds = new Set<string>();
  if (profile) {
    for (const [gid, best] of Object.entries(profile.personalBests || {})) {
      if ((best || 0) > 0) conqueredIds.add(gid);
    }
    for (const h of profile.history || []) {
      if (h.gameId) conqueredIds.add(h.gameId);
    }
  }
  const unlockedCount = allCurrent.filter((g) => userLevel >= g.minLevel).length;
  const conqueredCount = conqueredIds.size;

  // Só começa a gerar estilos de níveis mais altos quando o jogador já conquistou pelo menos 1 game
  // ou já desbloqueou múltiplos minigames / avançou de nível (>= 5)
  const hasConquestMomentum =
    conqueredCount >= 1 || (profile?.totalMatches || 0) >= 1 || unlockedCount >= 3 || userLevel >= 5;

  if (!hasConquestMomentum) {
    return {
      allGames: getAllMinigamesConfig(userId),
      newlyGenerated: [],
    };
  }

  // Quantos estilos dinâmicos devem existir no catálogo:
  // Cresce a cada novo jogo conquistado e garante sempre pelo menos 2 estilos futuros além do nível atual!
  const targetFromConquests = Math.max(2, conqueredCount * 2 + Math.floor(unlockedCount / 2));
  const futureLockedDynamic = existingDynamic.filter((g) => g.minLevel > userLevel);

  const newlyGenerated: MinigameDefinition[] = [];
  const workingList = [...existingDynamic];

  const getHighestMinLevel = () =>
    [...MINIGAMES_CONFIG, ...workingList].reduce((max, g) => Math.max(max, g.minLevel), 30);

  let guard = 0;
  while (
    (workingList.length < Math.min(27, targetFromConquests) ||
      workingList.filter((g) => g.minLevel > userLevel).length < 2) &&
    guard < 12
  ) {
    guard++;
    const highestLvl = getHighestMinLevel();
    // Garante progressão escalonada de níveis mais altos (34, 38, 43, 48, 54, 60, 66, ..., 100+)
    const step = highestLvl < 50 ? 4 : highestLvl < 80 ? 6 : 7;
    const baseNextLvl = Math.max(highestLvl + step, userLevel + (workingList.filter((g) => g.minLevel > userLevel).length === 0 ? 3 : 7));
    const nextMinLevel = baseNextLvl;

    const reason =
      conqueredCount > 0
        ? `Gerado automaticamente após conquistar ${conqueredCount} ${conqueredCount === 1 ? "game" : "games"}`
        : `Gerado automaticamente ao alcançar o Nível ${userLevel}`;

    const newGame = buildDynamicGameDefinition(workingList.length, nextMinLevel, reason);
    workingList.push(newGame);
    newlyGenerated.push(newGame);
  }

  if (newlyGenerated.length > 0) {
    saveDynamicGames(userId, workingList);

    // Enriquecimento opcional e não-bloqueante via Gemini no servidor (se disponível)
    if (typeof window !== "undefined" && typeof fetch === "function") {
      const firstNew = newlyGenerated[0];
      fetch("/api/games/generate-style", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectFocus: firstNew.dynamicConfig?.subjectFocus,
          styleArchetype: firstNew.dynamicConfig?.styleArchetype,
          minLevel: firstNew.minLevel,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.success && data.title && data.tagline) {
            const latest = loadDynamicGames(userId);
            const idx = latest.findIndex((g) => g.id === firstNew.id);
            if (idx >= 0) {
              latest[idx] = {
                ...latest[idx],
                title: String(data.title).slice(0, 64),
                tagline: String(data.tagline).slice(0, 140),
                description: data.description ? String(data.description).slice(0, 260) : latest[idx].description,
              };
              saveDynamicGames(userId, latest);
              window.dispatchEvent(new CustomEvent("brain_studio:dynamic_games_updated"));
            }
          }
        })
        .catch(() => {});
    }
  }

  return {
    allGames: getAllMinigamesConfig(userId),
    newlyGenerated,
  };
}
