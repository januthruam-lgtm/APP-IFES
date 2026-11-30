/**
 * Brain Studio - Gerador Evolutivo de Álbuns de Cartas Colecionáveis
 *
 * À medida que os álbuns de cartas são conquistados (ou o jogador avança para níveis mais altos),
 * o sistema gera automaticamente novos álbuns colecionáveis de 9 cartas coerentes com as
 * disciplinas e conteúdos reais do AVA IFES, integrados à abertura de pacotes, forja, trocas e baús.
 */

import { CardAlbumCollection, CardDefinition, CardRarity, UserCardInventory } from "../types";
import { COLLECTIONS_DATA } from "../data/cardsData";
import { getEnrolledAcademicCourses, KNOWN_IFES_TOPICS } from "../../games/services/avaGameContentService";
import { loadAllInterpretedSubjectPacks } from "../../games/services/curriculumStore";

const STORAGE_DYNAMIC_ALBUMS_PREFIX = "brain_studio_dynamic_albums_v1_";
const memoryDynamicAlbumsMap = new Map<string, CardAlbumCollection[]>();

interface AlbumThemeStyle {
  prefix: string;
  category: CardAlbumCollection["category"];
  icon: string;
  bannerGradient: string;
  chestType: CardAlbumCollection["completionReward"]["chestType"];
}

const ALBUM_THEMES: AlbumThemeStyle[] = [
  {
    prefix: "Maestria Acadêmica",
    category: "Ciências",
    icon: "🏆",
    bannerGradient: "from-indigo-600 via-purple-600 to-fuchsia-600",
    chestType: "epico",
  },
  {
    prefix: "Laboratório Supremo",
    category: "Tecnologia",
    icon: "🚀",
    bannerGradient: "from-cyan-600 via-blue-700 to-indigo-800",
    chestType: "epico",
  },
  {
    prefix: "Fronteiras Avançadas",
    category: "Exatas",
    icon: "⚡",
    bannerGradient: "from-amber-600 via-orange-600 to-rose-700",
    chestType: "lendario",
  },
  {
    prefix: "Códice dos Mestres",
    category: "Humanidades",
    icon: "📜",
    bannerGradient: "from-emerald-600 via-teal-700 to-cyan-800",
    chestType: "lendario",
  },
  {
    prefix: "Horizonte Lendário",
    category: "Natureza",
    icon: "🌌",
    bannerGradient: "from-fuchsia-700 via-rose-600 to-amber-600",
    chestType: "mitico",
  },
];

const RARITY_SLOTS: Array<{
  rarity: CardRarity;
  isGolden: boolean;
  primaryColor: string;
  glowColor: string;
  dropRateWeight: number;
  subtitleTag: string;
}> = [
  {
    rarity: "mitica",
    isGolden: true,
    primaryColor: "#EAB308",
    glowColor: "rgba(234, 179, 8, 0.65)",
    dropRateWeight: 3,
    subtitleTag: "Síntese Dourada Suprema",
  },
  {
    rarity: "lendaria",
    isGolden: false,
    primaryColor: "#F59E0B",
    glowColor: "rgba(245, 158, 11, 0.5)",
    dropRateWeight: 9,
    subtitleTag: "Pilar Conceitual Avançado",
  },
  {
    rarity: "lendaria",
    isGolden: false,
    primaryColor: "#F59E0B",
    glowColor: "rgba(245, 158, 11, 0.5)",
    dropRateWeight: 10,
    subtitleTag: "Fundamento Estratégico",
  },
  {
    rarity: "epica",
    isGolden: false,
    primaryColor: "#A855F7",
    glowColor: "rgba(168, 85, 247, 0.45)",
    dropRateWeight: 18,
    subtitleTag: "Aplicação Prática IFES",
  },
  {
    rarity: "epica",
    isGolden: false,
    primaryColor: "#8B5CF6",
    glowColor: "rgba(139, 92, 246, 0.45)",
    dropRateWeight: 18,
    subtitleTag: "Metodologia Essencial",
  },
  {
    rarity: "rara",
    isGolden: false,
    primaryColor: "#38BDF8",
    glowColor: "rgba(56, 189, 248, 0.35)",
    dropRateWeight: 34,
    subtitleTag: "Estudo de Caso AVA",
  },
  {
    rarity: "rara",
    isGolden: false,
    primaryColor: "#38BDF8",
    glowColor: "rgba(56, 189, 248, 0.35)",
    dropRateWeight: 34,
    subtitleTag: "Instrumento Técnico",
  },
  {
    rarity: "comum",
    isGolden: false,
    primaryColor: "#94A3B8",
    glowColor: "rgba(148, 163, 184, 0.25)",
    dropRateWeight: 55,
    subtitleTag: "Base Disciplinar",
  },
  {
    rarity: "comum",
    isGolden: false,
    primaryColor: "#94A3B8",
    glowColor: "rgba(148, 163, 184, 0.25)",
    dropRateWeight: 55,
    subtitleTag: "Conceito Fundamental",
  },
];

const CARD_EMOJIS = ["👑", "⚡", "🧠", "📐", "🔬", "📊", "💡", "📘", "🎯"];

function getStorageKey(uid: string): string {
  return `${STORAGE_DYNAMIC_ALBUMS_PREFIX}${uid || "local_user"}`;
}

function inferCategoryFromCourse(courseName: string, fallback: CardAlbumCollection["category"]): CardAlbumCollection["category"] {
  const lower = (courseName || "").toLowerCase();
  if (lower.includes("matem") || lower.includes("financ") || lower.includes("contab") || lower.includes("cálc")) return "Exatas";
  if (lower.includes("inform") || lower.includes("prog") || lower.includes("algorit") || lower.includes("sistema") || lower.includes("rede")) return "Tecnologia";
  if (lower.includes("biolog") || lower.includes("ecolog") || lower.includes("ambient")) return "Natureza";
  if (lower.includes("portug") || lower.includes("literat") || lower.includes("hist") || lower.includes("filos") || lower.includes("admin") || lower.includes("gest") || lower.includes("market")) return "Humanidades";
  return fallback;
}

export function loadDynamicAlbums(uid: string = "local_user", inv?: UserCardInventory): CardAlbumCollection[] {
  const fromInv = Array.isArray(inv?.dynamicAlbums) ? inv.dynamicAlbums : [];
  const fromMem = memoryDynamicAlbumsMap.get(uid) || [];
  let fromStorage: CardAlbumCollection[] = [];

  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      const raw = window.localStorage.getItem(getStorageKey(uid));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) fromStorage = parsed;
      }
    } catch {}
  }

  const merged = new Map<string, CardAlbumCollection>();
  for (const col of [...fromStorage, ...fromMem, ...fromInv]) {
    if (col && col.id && Array.isArray(col.cards) && col.cards.length > 0) {
      merged.set(col.id, col);
    }
  }
  const result = Array.from(merged.values()).sort((a, b) => a.unlockLevel - b.unlockLevel);
  memoryDynamicAlbumsMap.set(uid, result);
  return result;
}

export function saveDynamicAlbums(uid: string, albums: CardAlbumCollection[]): void {
  const deduped = new Map<string, CardAlbumCollection>();
  for (const col of albums) {
    if (col && col.id) deduped.set(col.id, col);
  }
  const sorted = Array.from(deduped.values()).sort((a, b) => a.unlockLevel - b.unlockLevel);
  memoryDynamicAlbumsMap.set(uid, sorted);

  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.setItem(getStorageKey(uid), JSON.stringify(sorted));
    } catch (e) {
      console.warn("[DynamicAlbums] Erro ao salvar no localStorage:", e);
    }
  }
}

export function getAllCardAlbums(uid?: string, inv?: UserCardInventory): CardAlbumCollection[] {
  const dynamic = loadDynamicAlbums(uid || "local_user", inv);
  const combined = [...COLLECTIONS_DATA, ...dynamic];
  const seen = new Set<string>();
  const unique: CardAlbumCollection[] = [];
  for (const col of combined) {
    if (!seen.has(col.id)) {
      seen.add(col.id);
      unique.push(col);
    }
  }
  return unique.sort((a, b) => a.unlockLevel - b.unlockLevel);
}

export function getAllCardsList(uid?: string, inv?: UserCardInventory): CardDefinition[] {
  const albums = getAllCardAlbums(uid, inv);
  return albums.flatMap((col) => col.cards);
}

export function getAllCardsMap(uid?: string, inv?: UserCardInventory): Record<string, CardDefinition> {
  const map: Record<string, CardDefinition> = {};
  for (const card of getAllCardsList(uid, inv)) {
    map[card.id] = card;
  }
  return map;
}

export function getAllGoldenCardsList(uid?: string, inv?: UserCardInventory): CardDefinition[] {
  return getAllCardsList(uid, inv).filter((c) => c.isGolden);
}

function buildDynamicAlbum(
  tierIndex: number,
  unlockLevel: number,
  reason: string
): CardAlbumCollection {
  const theme = ALBUM_THEMES[tierIndex % ALBUM_THEMES.length];
  const enrolledCourses = getEnrolledAcademicCourses();
  const interpretedPacks = Object.values(loadAllInterpretedSubjectPacks());

  const course =
    enrolledCourses.length > 0
      ? enrolledCourses[tierIndex % enrolledCourses.length]
      : {
          id: "ifes-geral",
          name: "Conhecimentos Integrados IFES",
          code: "IFES",
          professor: "Corpo Docente IFES",
          campus: "IFES",
          progressPercent: 100,
          shortname: "IFES",
        };

  const courseShort = course.shortname || course.name.split(/[:\-&]/)[0].trim().slice(0, 26);
  const cycleNum = Math.floor(tierIndex / Math.max(1, enrolledCourses.length)) + 1;
  const collectionId = `dyn_album_${tierIndex + 1}_lvl${unlockLevel}`;
  const collectionName =
    cycleNum > 1
      ? `${theme.prefix}: ${courseShort} • Ed. ${cycleNum}`
      : `${theme.prefix}: ${courseShort}`;

  const matchedPack = interpretedPacks.find(
    (p) => p.courseId === course.id || p.courseName.toLowerCase() === course.name.toLowerCase()
  );

  const rawTopics: Array<{
    name: string;
    description: string;
    trivia: string;
    concepts: string[];
  }> = [];

  if (matchedPack && matchedPack.topics.length > 0) {
    for (const t of matchedPack.topics) {
      rawTopics.push({
        name: t.name,
        description: t.description || t.referenceSummary || `Conceito estruturante de ${course.name}.`,
        trivia: t.referenceSummary || `Integrado diretamente ao conteúdo real de ${course.name} no AVA IFES.`,
        concepts: t.keyConcepts || [t.name],
      });
    }
  } else {
    const knownKey = Object.keys(KNOWN_IFES_TOPICS).find(
      (k) => k.toLowerCase() === course.name.toLowerCase()
    );
    const topicNames = knownKey ? KNOWN_IFES_TOPICS[knownKey] : [course.name];
    for (const topicName of topicNames) {
      rawTopics.push({
        name: topicName,
        description: `Domínio aplicado de "${topicName}" na disciplina ${course.name}.`,
        trivia: `Tópico oficial da matriz curricular de ${course.name} (${course.campus || "IFES"}).`,
        concepts: [topicName, courseShort],
      });
    }
  }

  // Garante exatamente 9 cartas únicas preenchendo com conceitos-chave quando necessário
  const conceptExtras: string[] = [];
  for (const rt of rawTopics) {
    for (const c of rt.concepts) {
      if (c && !rawTopics.some((t) => t.name.toLowerCase() === c.toLowerCase())) {
        conceptExtras.push(c);
      }
    }
  }

  const cards: CardDefinition[] = RARITY_SLOTS.map((slot, idx) => {
    const topicItem = rawTopics[idx % rawTopics.length];
    const isRepeatTopic = idx >= rawTopics.length;
    const extraConcept = conceptExtras[(idx - rawTopics.length) % Math.max(1, conceptExtras.length)];

    const cardTitle =
      idx === 0
        ? `Síntese: ${courseShort}`
        : isRepeatTopic && extraConcept
        ? `${extraConcept}`
        : isRepeatTopic
        ? `${topicItem.name} Avançado`
        : topicItem.name;

    const cleanTitle = cardTitle.length > 42 ? cardTitle.slice(0, 39).trim() + "..." : cardTitle;

    return {
      id: `${collectionId}_c${idx + 1}`,
      collectionId,
      collectionName,
      name: cleanTitle,
      subtitle: `${slot.subtitleTag} • ${courseShort}`,
      rarity: slot.rarity,
      isGolden: slot.isGolden,
      emoji: CARD_EMOJIS[idx % CARD_EMOJIS.length],
      description:
        idx === 0
          ? `Carta mítica dourada que sintetiza os fundamentos e aplicações avançadas de ${course.name}.`
          : topicItem.description,
      triviaFact: topicItem.trivia,
      eraOrField: `${course.name} • Nível ${unlockLevel}+`,
      primaryColor: slot.primaryColor,
      glowColor: slot.glowColor,
      dropRateWeight: slot.dropRateWeight,
    };
  });

  const rewardCoins = 550 + unlockLevel * 20;
  const rewardXp = 700 + unlockLevel * 25;
  const rewardShards = 120 + Math.floor(unlockLevel * 2.5);

  return {
    id: collectionId,
    name: collectionName,
    theme: `Coleção Evolutiva de ${course.name}`,
    category: inferCategoryFromCourse(course.name, theme.category),
    icon: theme.icon,
    description: `Álbum desbloqueável de nível superior focado nos conteúdos reais de ${course.name} do AVA IFES.`,
    unlockLevel,
    bannerGradient: theme.bannerGradient,
    totalCards: 9,
    cards,
    completionReward: {
      coins: rewardCoins,
      xp: rewardXp,
      starShards: rewardShards,
      badgeTitle: `Mestre de ${courseShort}`,
      chestType: theme.chestType,
    },
    isDynamic: true,
    subjectCourseName: course.name,
    generatedReason: reason,
    generatedAt: new Date().toISOString(),
    tierNumber: tierIndex + 1,
  };
}

/**
 * Avalia o progresso dos álbuns conquistados e o nível do aluno, gerando automaticamente
 * novos álbuns colecionáveis de nível mais alto sempre que álbuns são completados ou desbloqueados.
 */
export function ensureDynamicAlbumsEvolution(
  uid: string,
  userLevel: number,
  inventory: UserCardInventory
): {
  updatedInventory: UserCardInventory;
  newlyGeneratedAlbums: CardAlbumCollection[];
} {
  const existingDynamic = loadDynamicAlbums(uid, inventory);
  const workingAlbums = [...existingDynamic];
  const allCurrent = [...COLLECTIONS_DATA, ...workingAlbums];

  // Quantos álbuns já foram conquistados (reivindicados ou com todas as 9 cartas completas)
  const conqueredAlbumIds = new Set<string>(inventory.completedCollections || []);
  for (const col of allCurrent) {
    const owned = col.cards.filter((c) => (inventory.cards[c.id] || 0) > 0).length;
    if (owned >= col.totalCards) {
      conqueredAlbumIds.add(col.id);
    }
  }

  const conqueredCount = conqueredAlbumIds.size;
  const unlockedAlbumsCount = allCurrent.filter((c) => userLevel >= c.unlockLevel).length;
  const totalOwnedCards = Object.values(inventory.cards || {}).filter((qty) => qty > 0).length;

  // Inicia geração evolutiva assim que o jogador conquista algum álbum, desbloqueia múltiplos álbuns,
  // abre pacotes/conquista cartas (>= 8 cartas) ou avança de nível (>= 5).
  const hasAlbumMomentum =
    conqueredCount >= 1 || unlockedAlbumsCount >= 3 || totalOwnedCards >= 8 || userLevel >= 5;

  if (!hasAlbumMomentum) {
    return {
      updatedInventory: inventory,
      newlyGeneratedAlbums: [],
    };
  }

  // Cada álbum conquistado garante geração proporcional + sempre pelo menos 2 álbuns futuros em níveis maiores
  const targetDynamicCount = Math.min(24, Math.max(2, conqueredCount * 2 + Math.floor(unlockedAlbumsCount / 3)));
  const newlyGeneratedAlbums: CardAlbumCollection[] = [];

  const getHighestUnlockLevel = () =>
    [...COLLECTIONS_DATA, ...workingAlbums].reduce((max, c) => Math.max(max, c.unlockLevel), 30);

  let guard = 0;
  while (
    (workingAlbums.length < targetDynamicCount ||
      workingAlbums.filter((a) => a.unlockLevel > userLevel).length < 2) &&
    guard < 12
  ) {
    guard++;
    const highestLvl = getHighestUnlockLevel();
    const step = highestLvl < 50 ? 5 : highestLvl < 80 ? 7 : 8;
    const futureCount = workingAlbums.filter((a) => a.unlockLevel > userLevel).length;
    const nextUnlockLevel = Math.max(highestLvl + step, userLevel + (futureCount === 0 ? 4 : 9));

    const reason =
      conqueredCount > 0
        ? `Gerado automaticamente após conquistar ${conqueredCount} ${conqueredCount === 1 ? "álbum" : "álbuns"}`
        : `Gerado automaticamente ao evoluir para o Nível ${userLevel}`;

    const created = buildDynamicAlbum(workingAlbums.length, nextUnlockLevel, reason);
    workingAlbums.push(created);
    newlyGeneratedAlbums.push(created);
  }

  if (newlyGeneratedAlbums.length > 0 || (inventory.dynamicAlbums?.length || 0) !== workingAlbums.length) {
    saveDynamicAlbums(uid, workingAlbums);
    return {
      updatedInventory: {
        ...inventory,
        dynamicAlbums: workingAlbums,
      },
      newlyGeneratedAlbums,
    };
  }

  return {
    updatedInventory: inventory,
    newlyGeneratedAlbums: [],
  };
}
