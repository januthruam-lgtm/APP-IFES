import {
  CardAlbumCollection,
  CardDefinition,
  CardDropResult,
  CardPackType,
  CardRarity,
  CardTradeProposal,
  UserCardInventory,
} from "../types";
import { COLLECTIONS_DATA } from "../data/cardsData";
import { CARD_PACKS_CONFIG } from "../data/packsData";
import {
  ensureDynamicAlbumsEvolution,
  getAllCardAlbums,
  getAllCardsList,
  getAllCardsMap,
  getAllGoldenCardsList,
  loadDynamicAlbums,
  saveDynamicAlbums,
} from "./dynamicAlbumsGenerator";
import { db } from "../../../lib/firebase";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  updateDoc,
} from "firebase/firestore";

const STORAGE_KEY = "brain_studio_cards_v3";

export const RARITY_SHARD_VALUES: Record<CardRarity, { recycle: number; craft: number }> = {
  comum: { recycle: 5, craft: 30 },
  rara: { recycle: 15, craft: 80 },
  epica: { recycle: 35, craft: 180 },
  lendaria: { recycle: 80, craft: 400 },
  mitica: { recycle: 200, craft: 900 },
};

export const INITIAL_CARD_INVENTORY: UserCardInventory = {
  cards: {
    cientistas_09: 1, // Galileu Galilei (Comum de boas-vindas)
    historia_09: 1, // Domínio do Fogo
    matematica_08: 1, // Sequência de Fibonacci
    biologia_09: 1, // Célula Eucariótica
  },
  starShards: 25,
  completedCollections: [],
  dynamicAlbums: [],
  totalPacksOpened: 0,
};

function mergeDynamicAlbumLists(
  a: CardAlbumCollection[] = [],
  b: CardAlbumCollection[] = []
): CardAlbumCollection[] {
  const map = new Map<string, CardAlbumCollection>();
  for (const col of [...a, ...b]) {
    if (col && col.id) map.set(col.id, col);
  }
  return Array.from(map.values()).sort((x, y) => x.unlockLevel - y.unlockLevel);
}

/**
 * Carrega o inventário de cartas do usuário localmente e sincroniza com o Firestore.
 */
export async function loadUserCardInventory(uid?: string): Promise<UserCardInventory> {
  const resolvedUid = uid || "local_user";
  let inv: UserCardInventory = {
    ...INITIAL_CARD_INVENTORY,
    dynamicAlbums: loadDynamicAlbums(resolvedUid),
  };

  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      const cached = window.localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as Partial<UserCardInventory>;
        inv = {
          ...INITIAL_CARD_INVENTORY,
          ...parsed,
          dynamicAlbums: mergeDynamicAlbumLists(inv.dynamicAlbums, parsed.dynamicAlbums),
        };
      }
    } catch (e) {
      console.warn("Erro ao ler inventário local de cartas:", e);
    }
  }

  if (uid && db) {
    try {
      const snap = await getDoc(doc(db, "colecoesUsuario", uid));
      if (snap.exists()) {
        const remoteData = snap.data() as Partial<UserCardInventory>;
        const mergedDynamic = mergeDynamicAlbumLists(inv.dynamicAlbums, remoteData.dynamicAlbums);
        inv = {
          ...inv,
          ...remoteData,
          cards: { ...inv.cards, ...(remoteData.cards || {}) },
          completedCollections: Array.from(
            new Set([...inv.completedCollections, ...(remoteData.completedCollections || [])])
          ),
          dynamicAlbums: mergedDynamic,
          starShards: Math.max(inv.starShards, remoteData.starShards ?? 0),
          totalPacksOpened: Math.max(inv.totalPacksOpened, remoteData.totalPacksOpened ?? 0),
        };
        saveDynamicAlbums(resolvedUid, mergedDynamic);
        if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(inv));
        }
      } else {
        await setDoc(doc(db, "colecoesUsuario", uid), inv);
      }
    } catch (err) {
      console.warn("Erro ao buscar cartas do Firestore (usando offline):", err);
    }
  }

  return inv;
}

/**
 * Salva o inventário de cartas em localStorage e no Cloud Firestore.
 */
export async function saveUserCardInventory(
  inv: UserCardInventory,
  uid?: string
): Promise<void> {
  const resolvedUid = uid || "local_user";
  const mergedDynamic = mergeDynamicAlbumLists(
    loadDynamicAlbums(resolvedUid, inv),
    inv.dynamicAlbums
  );
  const normalizedInv: UserCardInventory = {
    ...inv,
    dynamicAlbums: mergedDynamic,
  };
  saveDynamicAlbums(resolvedUid, mergedDynamic);

  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedInv));
    } catch (e) {
      console.warn("Erro ao salvar cartas no localStorage:", e);
    }
  }

  if (uid && db) {
    try {
      await setDoc(
        doc(db, "colecoesUsuario", uid),
        {
          ...normalizedInv,
          updatedAt: Date.now(),
        },
        { merge: true }
      );
    } catch (err) {
      console.warn("Erro ao salvar cartas no Firestore:", err);
    }
  }
}

/**
 * Mecânica estritamente modelada de abertura de pacotes (estilo Coin Master).
 * Garante aleatoriedade determinística com base em pesos e garantias de raridade.
 */
export function openCardPack(
  packType: CardPackType,
  currentInv: UserCardInventory,
  uid?: string,
  userLevel?: number
): {
  drops: CardDropResult[];
  updatedInventory: UserCardInventory;
  packDef: typeof CARD_PACKS_CONFIG[CardPackType];
} {
  const packDef = CARD_PACKS_CONFIG[packType] || CARD_PACKS_CONFIG.comum;
  const drops: CardDropResult[] = [];
  const nextCards = { ...currentInv.cards };

  const allAlbums = getAllCardAlbums(uid, currentInv);
  const maxEligibleLevel = typeof userLevel === "number" ? Math.max(30, userLevel + 4) : 999;
  const eligibleAlbums = allAlbums.filter((a) => a.unlockLevel <= maxEligibleLevel);
  const activeAlbums = eligibleAlbums.length > 0 ? eligibleAlbums : allAlbums;

  const allCardsList = activeAlbums.flatMap((a) => a.cards);
  const goldenCardsList = allCardsList.filter((c) => c.isGolden);
  const fallbackCardsList = getAllCardsList(uid, currentInv);
  const fallbackGoldenList = getAllGoldenCardsList(uid, currentInv);

  const rollRarity = (forceAtLeast?: CardRarity): CardRarity => {
    if (forceAtLeast) {
      const order: CardRarity[] = ["comum", "rara", "epica", "lendaria", "mitica"];
      const minIdx = order.indexOf(forceAtLeast);
      const eligible = order.slice(minIdx);
      return eligible[Math.floor(Math.random() * eligible.length)];
    }

    const rand = Math.random() * 100;
    const p = packDef.probabilities;

    let accum = 0;
    accum += p.mitica;
    if (rand <= accum) return "mitica";

    accum += p.lendaria;
    if (rand <= accum) return "lendaria";

    accum += p.epica;
    if (rand <= accum) return "epica";

    accum += p.rara;
    if (rand <= accum) return "rara";

    return "comum";
  };

  for (let i = 0; i < packDef.cardCount; i++) {
    const isGuaranteedSlot = i === 0 && packDef.guaranteedRarity;
    const targetRarity = rollRarity(isGuaranteedSlot ? packDef.guaranteedRarity : undefined);
    const isGoldenRoll = Math.random() * 100 < packDef.probabilities.goldenChance;

    const goldenPoolSource = goldenCardsList.length > 0 ? goldenCardsList : fallbackGoldenList;
    const cardsPoolSource = allCardsList.length > 0 ? allCardsList : fallbackCardsList;

    let pool: CardDefinition[] = [];
    if (isGoldenRoll && goldenPoolSource.length > 0) {
      pool = goldenPoolSource.filter((c) => c.rarity === targetRarity);
      if (pool.length === 0) pool = goldenPoolSource;
    } else {
      pool = cardsPoolSource.filter((c) => c.rarity === targetRarity && (!c.isGolden || isGoldenRoll));
    }

    if (pool.length === 0) {
      pool = cardsPoolSource.filter((c) => c.rarity === targetRarity);
    }
    if (pool.length === 0) {
      pool = cardsPoolSource;
    }

    // Dá um leve impulso de peso para cartas faltantes para facilitar conquistas de álbuns
    const totalWeight = pool.reduce((sum, c) => {
      const missingBoost = (nextCards[c.id] || 0) === 0 ? 1.45 : 1;
      return sum + c.dropRateWeight * missingBoost;
    }, 0);
    let randomWeight = Math.random() * totalWeight;
    let chosenCard = pool[0];

    for (const card of pool) {
      const missingBoost = (nextCards[card.id] || 0) === 0 ? 1.45 : 1;
      randomWeight -= card.dropRateWeight * missingBoost;
      if (randomWeight <= 0) {
        chosenCard = card;
        break;
      }
    }

    const previousCount = nextCards[chosenCard.id] || 0;
    const isNew = previousCount === 0;
    const isDuplicate = previousCount > 0;
    const newCount = previousCount + 1;
    nextCards[chosenCard.id] = newCount;

    drops.push({
      card: chosenCard,
      isNew,
      isDuplicate,
      duplicateCount: newCount,
    });
  }

  const updatedInventory: UserCardInventory = {
    ...currentInv,
    cards: nextCards,
    totalPacksOpened: currentInv.totalPacksOpened + 1,
  };

  return {
    drops,
    updatedInventory,
    packDef,
  };
}

/**
 * Converte 1 cópia repetida de uma carta em Fragmentos Estelares.
 * Preserva obrigatoriamente 1 cópia no álbum!
 */
export function recycleDuplicateCard(
  cardId: string,
  inv: UserCardInventory,
  uid?: string
): { success: boolean; shardsGranted: number; updatedInventory: UserCardInventory } {
  const currentCount = inv.cards[cardId] || 0;
  if (currentCount <= 1) {
    return { success: false, shardsGranted: 0, updatedInventory: inv };
  }

  const cardsMap = getAllCardsMap(uid, inv);
  const card = cardsMap[cardId];
  const shardsGranted = card ? RARITY_SHARD_VALUES[card.rarity].recycle : 5;

  const nextCards = { ...inv.cards };
  nextCards[cardId] = currentCount - 1;

  const updatedInventory: UserCardInventory = {
    ...inv,
    cards: nextCards,
    starShards: inv.starShards + shardsGranted,
  };

  return { success: true, shardsGranted, updatedInventory };
}

/**
 * Permite forjar uma carta que está faltando no álbum usando Fragmentos Estelares.
 */
export function craftMissingCard(
  cardId: string,
  inv: UserCardInventory,
  uid?: string
): { success: boolean; message: string; updatedInventory: UserCardInventory } {
  const cardsMap = getAllCardsMap(uid, inv);
  const card = cardsMap[cardId];
  if (!card) return { success: false, message: "Carta não encontrada.", updatedInventory: inv };

  const cost = RARITY_SHARD_VALUES[card.rarity].craft;
  if (inv.starShards < cost) {
    return {
      success: false,
      message: `Você precisa de ${cost} Fragmentos Estelares (possui ${inv.starShards}).`,
      updatedInventory: inv,
    };
  }

  const nextCards = { ...inv.cards };
  nextCards[cardId] = (nextCards[cardId] || 0) + 1;

  const updatedInventory: UserCardInventory = {
    ...inv,
    cards: nextCards,
    starShards: inv.starShards - cost,
  };

  return {
    success: true,
    message: `Carta "${card.name}" forjada com sucesso!`,
    updatedInventory,
  };
}

/**
 * Reivindica as recompensas de conclusão de um álbum ao juntar as 9 cartas
 * e gera automaticamente novos álbuns colecionáveis para níveis mais altos.
 */
export function claimAlbumCompletion(
  collectionId: string,
  inv: UserCardInventory,
  uid?: string,
  userLevel: number = 1
): {
  success: boolean;
  reward?: typeof COLLECTIONS_DATA[0]["completionReward"];
  collectionName?: string;
  updatedInventory: UserCardInventory;
  newlyGeneratedAlbums: CardAlbumCollection[];
} {
  const allAlbums = getAllCardAlbums(uid, inv);
  const collection = allAlbums.find((c) => c.id === collectionId);
  if (!collection) {
    return { success: false, updatedInventory: inv, newlyGeneratedAlbums: [] };
  }

  if (inv.completedCollections.includes(collectionId)) {
    return { success: false, updatedInventory: inv, newlyGeneratedAlbums: [] };
  }

  const hasAll = collection.cards.every((c) => (inv.cards[c.id] || 0) >= 1);
  if (!hasAll) {
    return { success: false, updatedInventory: inv, newlyGeneratedAlbums: [] };
  }

  const baseUpdated: UserCardInventory = {
    ...inv,
    completedCollections: [...inv.completedCollections, collectionId],
    starShards: inv.starShards + collection.completionReward.starShards,
  };

  const evolution = ensureDynamicAlbumsEvolution(uid || "local_user", userLevel, baseUpdated);

  return {
    success: true,
    reward: collection.completionReward,
    collectionName: collection.name,
    updatedInventory: evolution.updatedInventory,
    newlyGeneratedAlbums: evolution.newlyGeneratedAlbums,
  };
}

/**
 * Criação e escuta de propostas de troca de cartas com outros alunos do IFES.
 */
export async function createCommunityTrade(
  senderUid: string,
  senderName: string,
  senderCampus: string,
  senderAvatar: string,
  offeredCardId: string,
  requestedCardId: string,
  isGoldenTrade: boolean
): Promise<string> {
  const tradeId = `trade_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const proposal: CardTradeProposal = {
    id: tradeId,
    senderUid,
    senderName,
    senderCampus,
    senderAvatar,
    offeredCardId,
    requestedCardId,
    isGoldenTrade,
    status: "aberta",
    createdAt: Date.now(),
  };

  if (db) {
    try {
      await setDoc(doc(db, "propostasTroca", tradeId), proposal);
    } catch (e) {
      console.warn("Erro ao salvar proposta de troca no Firestore:", e);
    }
  }

  // Guarda em cache de propostas
  const savedProposals = getCachedCommunityTrades();
  savedProposals.unshift(proposal);
  localStorage.setItem("brain_studio_community_trades", JSON.stringify(savedProposals.slice(0, 50)));

  return tradeId;
}

export function getCachedCommunityTrades(): CardTradeProposal[] {
  try {
    const raw = localStorage.getItem("brain_studio_community_trades");
    if (raw) return JSON.parse(raw);
  } catch {}

  // Propostas de exemplo pré-populadas de alunos reais do IFES nos campi
  return [
    {
      id: "trade_demo_01",
      senderUid: "aluno_vitoria_44",
      senderName: "Matheus Oliveira",
      senderCampus: "Campus Vitória",
      senderAvatar: "👨‍💻",
      offeredCardId: "cientistas_04", // Nikola Tesla
      requestedCardId: "cientistas_02", // Albert Einstein
      isGoldenTrade: false,
      status: "aberta",
      createdAt: Date.now() - 3600000,
    },
    {
      id: "trade_demo_02",
      senderUid: "aluna_serra_12",
      senderName: "Beatriz Santos",
      senderCampus: "Campus Serra",
      senderAvatar: "👩‍🔬",
      offeredCardId: "biologia_04", // Seleção Natural
      requestedCardId: "biologia_02", // Mata Atlântica Capixaba
      isGoldenTrade: false,
      status: "aberta",
      createdAt: Date.now() - 7200000,
    },
    {
      id: "trade_demo_03",
      senderUid: "aluno_vila_velha_88",
      senderName: "Lucas Zanetti",
      senderCampus: "Campus Vila Velha",
      senderAvatar: "🧑‍🚀",
      offeredCardId: "matematica_04", // Proporção Áurea
      requestedCardId: "matematica_02", // Carl Friedrich Gauss
      isGoldenTrade: false,
      status: "aberta",
      createdAt: Date.now() - 14400000,
    },
  ];
}

export async function fetchCommunityTrades(): Promise<CardTradeProposal[]> {
  if (!db) return getCachedCommunityTrades();

  try {
    const q = query(collection(db, "propostasTroca"), where("status", "==", "aberta"));
    const snap = await getDocs(q);
    const trades: CardTradeProposal[] = [];
    snap.forEach((d) => {
      trades.push(d.data() as CardTradeProposal);
    });

    if (trades.length > 0) {
      localStorage.setItem("brain_studio_community_trades", JSON.stringify(trades));
      return trades;
    }
  } catch (err) {
    console.warn("Erro ao buscar propostas de troca no Firestore:", err);
  }

  return getCachedCommunityTrades();
}
