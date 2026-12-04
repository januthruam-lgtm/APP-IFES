import {
  collection,
  doc,
  setDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  runTransaction,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { db } from "../../lib/firebase";

export interface RealEquipe {
  id: string;
  nome: string;
  tag: string;
  descricao: string;
  criadaPor: string;
  liderNome: string;
  badgeEmoji: string;
  membros: string[];
  totalXp: number;
  createdAt: number;
  updatedAt?: number;
  lastMessage?: {
    text: string;
    senderName: string;
    timestamp: number;
  };
}

export const EQUIPES_COLLECTION = "equipes";

/**
 * Escuta em tempo real todas as equipes cadastradas no Firestore,
 * ordenadas pelo total de XP (ranking real).
 */
export function subscribeEquipes(
  onUpdate: (equipes: RealEquipe[]) => void
): () => void {
  const ref = collection(db, EQUIPES_COLLECTION);
  const q = query(ref, orderBy("createdAt", "desc"));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: RealEquipe[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          nome: d.nome || "Equipe Sem Nome",
          tag: d.tag || "IFES",
          descricao: d.descricao || "",
          criadaPor: d.criadaPor || "",
          liderNome: d.liderNome || "Estudante IFES",
          badgeEmoji: d.badgeEmoji || "🛡️",
          membros: Array.isArray(d.membros) ? d.membros : [d.criadaPor || "aluno"],
          totalXp: typeof d.totalXp === "number" ? d.totalXp : 0,
          createdAt: d.createdAt || Date.now(),
          updatedAt: d.updatedAt,
          lastMessage: d.lastMessage || undefined,
        });
      });
      onUpdate(list);
    },
    (err) => {
      console.warn("[EquipesService] Erro ao carregar equipes:", err);
      // Retorna array vazio em caso de erro, NUNCA dados fictícios!
      onUpdate([]);
    }
  );
}

/**
 * Cria uma nova equipe real e salva no Firestore e na API para que apareça imediatamente para todos os usuários.
 */
export async function createRealEquipe(params: {
  nome: string;
  tag: string;
  descricao: string;
  badgeEmoji: string;
  userId: string;
  userName: string;
}): Promise<RealEquipe> {
  const { nome, tag, descricao, badgeEmoji, userId, userName } = params;
  const cleanTag = tag ? (tag.startsWith("#") ? tag.toUpperCase() : "#" + tag.toUpperCase()) : "#" + nome.slice(0, 4).toUpperCase();
  const equipeId = `equipe_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ref = doc(db, EQUIPES_COLLECTION, equipeId);

  const novaEquipe: RealEquipe = {
    id: equipeId,
    nome: nome.trim(),
    tag: cleanTag.slice(0, 6),
    descricao: descricao.trim() || "Equipe colaborativa de estudos.",
    criadaPor: userId,
    liderNome: userName || "Estudante IFES",
    badgeEmoji: badgeEmoji || "⚔️",
    membros: [userId],
    totalXp: 100,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    lastMessage: {
      text: `Equipe "${nome.trim()}" criada por ${userName || "Estudante"}!`,
      senderName: "Sistema",
      timestamp: Date.now(),
    },
  };

  // Grava no Firestore para sincronização em tempo real universal
  await setDoc(ref, novaEquipe);

  // Também replica no endpoint /api/teams/create para compatibilidade com o servidor
  try {
    await fetch("/api/teams/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: novaEquipe.nome,
        tag: novaEquipe.tag,
        description: novaEquipe.descricao,
        badgeIcon: novaEquipe.badgeEmoji,
        creatorName: novaEquipe.liderNome,
        creatorId: novaEquipe.criadaPor,
      }),
    });
  } catch (err) {
    console.warn("Aviso ao sincronizar equipe com a API backend:", err);
  }

  return novaEquipe;
}

/**
 * Entra em uma equipe real no Firestore adicionando o usuário à lista de membros.
 */
export async function joinRealEquipe(
  equipeId: string,
  userId: string
): Promise<void> {
  const ref = doc(db, EQUIPES_COLLECTION, equipeId);
  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(ref);
    if (!snap.exists()) {
      throw new Error("Equipe não encontrada.");
    }
    transaction.update(ref, {
      membros: arrayUnion(userId),
    });
  });
}

/**
 * Sai de uma equipe real no Firestore.
 */
export async function leaveRealEquipe(
  equipeId: string,
  userId: string
): Promise<void> {
  const ref = doc(db, EQUIPES_COLLECTION, equipeId);
  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(ref);
    if (!snap.exists()) return;
    transaction.update(ref, {
      membros: arrayRemove(userId),
    });
  });
}
