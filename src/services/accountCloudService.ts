/**
 * Brain Studio - Serviço Unificado de Conta na Nuvem & Vínculo E-mail ↔ Matrícula
 *
 * Garante que qualquer alteração feita pelo usuário (perfil, nome, apelido, foto,
 * e-mail, matrícula, campus, curso, tema, idioma, acessibilidade, cursos, tarefas,
 * XP, moedas, mascote, conquistas, cartas) permaneça salva no Firestore associada
 * simultaneamente ao e-mail e à matrícula, permitindo login e restauração completa
 * em qualquer outro dispositivo.
 */

import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  Unsubscribe,
} from "firebase/firestore";
import { db, auth, OperationType, handleFirestoreError } from "../lib/firebase";
import {
  UserProfile,
  IfesCourse,
  IfesAssignment,
  IfesClassSchedule,
  IfesAccountInfo,
} from "../types";
import {
  normalizeEmail,
  normalizeMatricula,
  getEffectiveUserId,
} from "../utils/userUtils";
import { createBlankUser } from "../data/initialData";
import { isMockOrPlaceholderCourse } from "../utils/courseSync";

const ACCOUNT_BINDINGS_COL = "accountBindings";
const USERS_COL = "users";
const MAX_AVATAR_LEN = 160000;

export interface AppCloudSyncExtras {
  themeMode?: "claro" | "escuro";
  language?: string;
  modoFoco?: boolean;
  tutorialCompleted?: boolean;
  accessibility?: Record<string, any>;
  ifesCourses?: IfesCourse[];
  ifesAssignments?: IfesAssignment[];
  ifesSchedules?: IfesClassSchedule[];
  tasks?: any[];
}

export interface ResolvedCloudAccount {
  canonicalUid: string;
  profile: UserProfile;
  appSync?: AppCloudSyncExtras;
  foundInCloud: boolean;
  updatedAt: number;
}

/**
 * Remove recursivamente chaves com valor `undefined` (que o Firestore rejeita),
 * preservando arrays e valores primitivos válidos.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function fallbackDeterministicHash(input: string): string {
  // Dual-hash 64-bit hex deterministic fallback for environments without Web Crypto subtle
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const p2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${p1}${p2}${p1}${p2}${p1}`.slice(0, 40);
}

export async function sha256ShortHex(raw: string): Promise<string> {
  const input = raw.trim().toLowerCase();
  try {
    const cryptoObj = globalThis.crypto;
    if (cryptoObj?.subtle && typeof TextEncoder !== "undefined") {
      const encoded = new TextEncoder().encode(input);
      const digest = await cryptoObj.subtle.digest("SHA-256", encoded);
      const bytes = Array.from(new Uint8Array(digest));
      return bytes
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, 40);
    }
  } catch {
    // Fallback below
  }
  return fallbackDeterministicHash(input);
}

export async function getEmailBindingDocId(email: string): Promise<string | null> {
  const norm = normalizeEmail(email);
  if (!norm) return null;
  const hex = await sha256ShortHex(`email:${norm}`);
  return `email_${hex}`;
}

export async function getMatriculaBindingDocId(matricula: string): Promise<string | null> {
  const norm = normalizeMatricula(matricula);
  if (!norm) return null;
  const hex = await sha256ShortHex(`matricula:${norm}`);
  return `mat_${hex}`;
}

export async function getMatriculaCanonicalUid(matricula: string): Promise<string | null> {
  const norm = normalizeMatricula(matricula);
  if (!norm) return null;
  const hex = await sha256ShortHex(`canonical_ifes:${norm}`);
  return `ifes_${hex.slice(0, 32)}`;
}

function isNetworkOrOfflineError(err: any): boolean {
  const code = String(err?.code || "").toLowerCase();
  const msg = String(err?.message || "").toLowerCase();
  return (
    err?.name === "AbortError" ||
    code === "unavailable" ||
    code === "cancelled" ||
    msg.includes("the client is offline") ||
    msg.includes("network") ||
    msg.includes("failed to get document because the client is offline")
  );
}

async function safeGetDoc(col: string, docId: string): Promise<Record<string, any> | null> {
  const path = `${col}/${docId}`;
  try {
    const snap = await getDoc(doc(db, col, docId));
    return snap.exists() ? (snap.data() as Record<string, any>) : null;
  } catch (err: any) {
    if (isNetworkOrOfflineError(err)) {
      return null;
    }
    if (String(err?.code || "").includes("permission-denied") || String(err?.message || "").includes("permissions")) {
      // Log and surface permission diagnostics per Firebase skill
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        console.warn("[AccountCloud] Permission check during lookup:", wrapped);
        return null;
      }
    }
    console.warn(`[AccountCloud] Erro ao ler ${path}:`, err);
    return null;
  }
}

export function sanitizeIfesAccountForCloud(
  ifesAccount?: IfesAccountInfo | null
): IfesAccountInfo | undefined {
  if (!ifesAccount) return undefined;
  const clean: IfesAccountInfo = {
    connected: Boolean(ifesAccount.connected),
    username: String(ifesAccount.username || "").trim(),
    fullname: String(ifesAccount.fullname || "").trim(),
    campusUrl: String(ifesAccount.campusUrl || "").trim(),
    campusName: String(ifesAccount.campusName || "").trim(),
    lastSync: String(ifesAccount.lastSync || "").trim(),
    matricula: String(ifesAccount.matricula || ifesAccount.username || "").trim(),
    email: normalizeEmail(ifesAccount.email) || String(ifesAccount.email || "").trim(),
    department: String(ifesAccount.department || "").trim(),
    city: String(ifesAccount.city || "").trim(),
    userPictureUrl:
      typeof ifesAccount.userPictureUrl === "string" && ifesAccount.userPictureUrl.length <= 2048
        ? ifesAccount.userPictureUrl
        : undefined,
  };
  return stripUndefinedDeep(clean);
}

export function readCurrentAppSyncExtras(): AppCloudSyncExtras {
  if (typeof window === "undefined") return {};
  const extras: AppCloudSyncExtras = {};
  try {
    const tema = localStorage.getItem("tema");
    if (tema === "claro" || tema === "escuro") extras.themeMode = tema;

    const lang = localStorage.getItem("brain_studio_lang");
    if (lang) extras.language = lang;

    const foco = localStorage.getItem("brain_studio_modo_foco");
    if (foco !== null) extras.modoFoco = foco === "true";

    const tut = localStorage.getItem("brain_studio_tutorial_completed");
    if (tut !== null) extras.tutorialCompleted = tut === "true";

    const a11yRaw = localStorage.getItem("brain_studio_accessibility_v1");
    if (a11yRaw) extras.accessibility = JSON.parse(a11yRaw);

    const coursesRaw = localStorage.getItem("brain_studio_synced_courses_v1");
    if (coursesRaw) {
      const parsed = JSON.parse(coursesRaw);
      if (Array.isArray(parsed)) {
        extras.ifesCourses = parsed
          .filter((c) => !isMockOrPlaceholderCourse(c))
          .slice(0, 60);
      }
    }

    const assignRaw = localStorage.getItem("brain_studio_synced_assignments_v1");
    if (assignRaw) {
      const parsed = JSON.parse(assignRaw);
      if (Array.isArray(parsed)) extras.ifesAssignments = parsed.slice(0, 80);
    }

    const schedRaw = localStorage.getItem("brain_studio_synced_schedules_v1");
    if (schedRaw) {
      const parsed = JSON.parse(schedRaw);
      if (Array.isArray(parsed)) extras.ifesSchedules = parsed.slice(0, 80);
    }

    const tasksRaw =
      localStorage.getItem("brain_studio_tasks_v3") ||
      localStorage.getItem("brain_studio_tasks_v1");
    if (tasksRaw) {
      const parsed = JSON.parse(tasksRaw);
      if (Array.isArray(parsed)) extras.tasks = parsed.slice(0, 120);
    }
  } catch {}
  return stripUndefinedDeep(extras);
}

export function buildCloudProfilePayload(
  canonicalUid: string,
  profile: UserProfile,
  explicitExtras?: AppCloudSyncExtras
): Record<string, any> {
  const emailLower =
    normalizeEmail(profile.email) || normalizeEmail(profile.ifesAccount?.email);
  const matriculaRaw = (
    profile.ifesAccount?.matricula ||
    profile.ifesAccount?.username ||
    ""
  ).trim();
  const matriculaNorm = normalizeMatricula(matriculaRaw);

  const linkedSet = new Set<string>(
    Array.isArray(profile.linkedAuthUids) ? profile.linkedAuthUids.filter(Boolean) : []
  );
  if (auth.currentUser?.uid) {
    linkedSet.add(auth.currentUser.uid);
  }
  if (canonicalUid && !canonicalUid.startsWith("ifes_") && !canonicalUid.includes("@")) {
    linkedSet.add(canonicalUid);
  }

  const rawAvatar = typeof profile.avatar === "string" ? profile.avatar.trim() : "";
  const safeAvatar = rawAvatar.length <= MAX_AVATAR_LEN ? rawAvatar : "";

  const mergedExtras: AppCloudSyncExtras = {
    ...readCurrentAppSyncExtras(),
    ...(explicitExtras || {}),
  };

  const payload: Record<string, any> = {
    canonicalUid,
    id: canonicalUid,
    uid: canonicalUid,
    linkedAuthUids: Array.from(linkedSet),
    email: profile.email?.trim() || emailLower || "",
    emailLower,
    matricula: matriculaRaw,
    matriculaNorm,
    name: profile.name?.trim() || "Estudante",
    nickname: typeof profile.nickname === "string" ? profile.nickname.trim().slice(0, 60) : "",
    avatar: safeAvatar,
    xp: profile.xp ?? 0,
    coins: profile.coins ?? 75,
    level: profile.level ?? 1,
    energy: profile.energy ?? 50,
    maxEnergy: profile.maxEnergy ?? 50,
    lastEnergyRecharge: profile.lastEnergyRecharge || new Date().toISOString(),
    streakDays: profile.streakDays ?? 1,
    lastActiveDate: profile.lastActiveDate || new Date().toISOString().split("T")[0],
    streakHistory: Array.isArray(profile.streakHistory) ? profile.streakHistory.slice(-60) : [],
    selectedCourseId: profile.selectedCourseId || "",
    teamId: profile.teamId ?? null,
    lastEnergyRequestDate: profile.lastEnergyRequestDate,
    activeTheme: profile.activeTheme || "paper",
    unlockedThemes: Array.isArray(profile.unlockedThemes) ? profile.unlockedThemes : [],
    customColors: profile.customColors,
    pet: profile.pet,
    unlockedCards: Array.isArray(profile.unlockedCards) ? profile.unlockedCards : [],
    equippedBadge: profile.equippedBadge || "",
    unlockedBadges: Array.isArray(profile.unlockedBadges) ? profile.unlockedBadges : [],
    completedModules: Array.isArray(profile.completedModules) ? profile.completedModules : [],
    stats: profile.stats,
    congelamentosOfensiva: profile.congelamentosOfensiva,
    marcosOfensivaResgatados: profile.marcosOfensivaResgatados,
    missoesDiariasResgatadas: profile.missoesDiariasResgatadas,
    itensInventario: profile.itensInventario,
    plano: profile.plano,
    expiraEm: profile.expiraEm,
    xpBoostAte: profile.xpBoostAte,
    ifesAccount: sanitizeIfesAccountForCloud(profile.ifesAccount),
    perfilInstituicao: profile.perfilInstituicao,
    notificationPreferences: profile.notificationPreferences,
    appSync: mergedExtras,
    updatedAt: Date.now(),
  };

  return stripUndefinedDeep(payload);
}

/**
 * Grava índices seguros (por hash SHA-256) em /accountBindings associando
 * e-mail e matrícula ao mesmo canonicalUid. Nunca salva senhas ou tokens.
 */
export async function syncAccountBindings(
  canonicalUid: string,
  email?: string | null,
  matricula?: string | null
): Promise<void> {
  if (!canonicalUid || canonicalUid === "local_user") return;

  const normEmail = normalizeEmail(email);
  const normMatricula = normalizeMatricula(matricula);
  const now = Date.now();

  const tasks: Promise<void>[] = [];

  if (normEmail) {
    const emailDocId = await getEmailBindingDocId(normEmail);
    if (emailDocId) {
      const path = `${ACCOUNT_BINDINGS_COL}/${emailDocId}`;
      tasks.push(
        setDoc(
          doc(db, ACCOUNT_BINDINGS_COL, emailDocId),
          {
            canonicalUid,
            hasEmail: true,
            hasMatricula: Boolean(normMatricula),
            updatedAt: now,
          },
          { merge: true }
        ).catch((err) => {
          if (!isNetworkOrOfflineError(err)) {
            try {
              handleFirestoreError(err, OperationType.WRITE, path);
            } catch (e) {
              console.warn("[AccountCloud] Aviso ao gravar binding de email:", e);
            }
          }
        })
      );
    }
  }

  if (normMatricula) {
    const matDocId = await getMatriculaBindingDocId(normMatricula);
    if (matDocId) {
      const path = `${ACCOUNT_BINDINGS_COL}/${matDocId}`;
      tasks.push(
        setDoc(
          doc(db, ACCOUNT_BINDINGS_COL, matDocId),
          {
            canonicalUid,
            hasEmail: Boolean(normEmail),
            hasMatricula: true,
            updatedAt: now,
          },
          { merge: true }
        ).catch((err) => {
          if (!isNetworkOrOfflineError(err)) {
            try {
              handleFirestoreError(err, OperationType.WRITE, path);
            } catch (e) {
              console.warn("[AccountCloud] Aviso ao gravar binding de matrícula:", e);
            }
          }
        })
      );
    }
  }

  await Promise.all(tasks);
}

/**
 * Mescla dois perfis sem perder progresso, preferências ou identidade personalizada.
 */
export function mergeProfilesPreservingProgress(
  primary: Partial<UserProfile>,
  secondary: Partial<UserProfile>,
  canonicalUid: string
): UserProfile {
  const base = createBlankUser(
    primary.name || secondary.name || "Estudante",
    primary.email || secondary.email || ""
  );

  const mergedEmail =
    normalizeEmail(primary.email) ||
    normalizeEmail(secondary.email) ||
    primary.email ||
    secondary.email ||
    "";

  const pName = primary.name?.trim();
  const sName = secondary.name?.trim();
  const mergedName =
    (pName && pName !== "Estudante" && pName !== "Estudante IFES" ? pName : "") ||
    (sName && sName !== "Estudante" && sName !== "Estudante IFES" ? sName : "") ||
    pName ||
    sName ||
    base.name;

  const mergedIfes: IfesAccountInfo | undefined =
    primary.ifesAccount || secondary.ifesAccount
      ? {
          ...(secondary.ifesAccount || ({} as IfesAccountInfo)),
          ...(primary.ifesAccount || ({} as IfesAccountInfo)),
          connected: Boolean(primary.ifesAccount?.connected || secondary.ifesAccount?.connected),
          matricula:
            primary.ifesAccount?.matricula ||
            secondary.ifesAccount?.matricula ||
            primary.ifesAccount?.username ||
            secondary.ifesAccount?.username ||
            "",
          username:
            primary.ifesAccount?.username ||
            secondary.ifesAccount?.username ||
            primary.ifesAccount?.matricula ||
            secondary.ifesAccount?.matricula ||
            "",
          email:
            normalizeEmail(primary.ifesAccount?.email) ||
            normalizeEmail(secondary.ifesAccount?.email) ||
            mergedEmail,
        }
      : undefined;

  const unionStrings = (a?: string[], b?: string[]): string[] => {
    return Array.from(new Set([...(a || []), ...(b || [])].filter(Boolean)));
  };

  const unionNumbers = (a?: number[], b?: number[]): number[] => {
    return Array.from(new Set([...(a || []), ...(b || [])]));
  };

  const mergedPet =
    primary.pet?.name && primary.pet.name !== "Athena"
      ? { ...(secondary.pet || {}), ...primary.pet }
      : secondary.pet?.name
      ? { ...(primary.pet || {}), ...secondary.pet }
      : primary.pet || secondary.pet || base.pet;

  return stripUndefinedDeep({
    ...base,
    ...secondary,
    ...primary,
    id: canonicalUid,
    uid: canonicalUid,
    canonicalUid,
    linkedAuthUids: unionStrings(primary.linkedAuthUids, secondary.linkedAuthUids),
    email: mergedEmail,
    name: mergedName,
    nickname: primary.nickname || secondary.nickname || undefined,
    avatar: primary.avatar || secondary.avatar || undefined,
    xp: Math.max(primary.xp ?? 0, secondary.xp ?? 0),
    coins: Math.max(primary.coins ?? 0, secondary.coins ?? 0),
    level: Math.max(primary.level ?? 1, secondary.level ?? 1),
    maxEnergy: Math.max(primary.maxEnergy ?? 50, secondary.maxEnergy ?? 50),
    energy: Math.max(primary.energy ?? 50, secondary.energy ?? 50),
    streakDays: Math.max(primary.streakDays ?? 1, secondary.streakDays ?? 1),
    unlockedThemes: unionStrings(primary.unlockedThemes as string[], secondary.unlockedThemes as string[]) as any,
    unlockedBadges: unionStrings(primary.unlockedBadges, secondary.unlockedBadges),
    unlockedCards: unionStrings(primary.unlockedCards, secondary.unlockedCards),
    completedModules: unionNumbers(primary.completedModules, secondary.completedModules),
    pet: mergedPet,
    ifesAccount: mergedIfes,
  });
}

/**
 * Resolve uma conta na nuvem a partir de qualquer combinação de authUid, e-mail e matrícula.
 * Garante que login em dispositivo diferente restaure exatamente a conta vinculada.
 */
export async function resolveCloudAccount(hints: {
  authUid?: string | null;
  email?: string | null;
  matricula?: string | null;
}): Promise<ResolvedCloudAccount | null> {
  const authUid = (hints.authUid || auth.currentUser?.uid || "").trim();
  const normEmail = normalizeEmail(hints.email);
  const normMatricula = normalizeMatricula(hints.matricula);

  const candidateUids: string[] = [];

  // 1. Consulta índice por e-mail
  if (normEmail) {
    const emailBindingId = await getEmailBindingDocId(normEmail);
    if (emailBindingId) {
      const binding = await safeGetDoc(ACCOUNT_BINDINGS_COL, emailBindingId);
      if (binding?.canonicalUid && typeof binding.canonicalUid === "string") {
        candidateUids.push(binding.canonicalUid);
      }
    }
  }

  // 2. Consulta índice por matrícula
  if (normMatricula) {
    const matBindingId = await getMatriculaBindingDocId(normMatricula);
    if (matBindingId) {
      const binding = await safeGetDoc(ACCOUNT_BINDINGS_COL, matBindingId);
      if (binding?.canonicalUid && typeof binding.canonicalUid === "string") {
        if (!candidateUids.includes(binding.canonicalUid)) {
          candidateUids.push(binding.canonicalUid);
        }
      }
    }
  }

  // 3. UID direto do Firebase Auth
  if (authUid && !candidateUids.includes(authUid)) {
    candidateUids.push(authUid);
  }

  // 4. UID determinístico de matrícula IFES
  if (normMatricula) {
    const deterministicIfesUid = await getMatriculaCanonicalUid(normMatricula);
    if (deterministicIfesUid && !candidateUids.includes(deterministicIfesUid)) {
      candidateUids.push(deterministicIfesUid);
    }
  }

  if (candidateUids.length === 0) return null;

  // Busca os documentos encontrados na nuvem
  const fetchedDocs: Array<{ uid: string; data: Record<string, any> }> = [];
  for (const uid of candidateUids) {
    const data = await safeGetDoc(USERS_COL, uid);
    if (data) {
      fetchedDocs.push({ uid, data });
    }
  }

  if (fetchedDocs.length === 0) {
    return null;
  }

  // Ordena pelo registro mais completo / mais recentemente atualizado, priorizando conta com authUid se empate
  fetchedDocs.sort((a, b) => {
    const aUpdated = Number(a.data.updatedAt || 0);
    const bUpdated = Number(b.data.updatedAt || 0);
    if (bUpdated !== aUpdated) return bUpdated - aUpdated;
    return a.uid === authUid ? -1 : 1;
  });

  // Se houver Firebase Auth ativo e o documento mais rico era um `ifes_...`, garantimos que o Firebase Auth UID seja vinculado
  const winner = fetchedDocs[0];
  let canonicalUid = winner.data.canonicalUid || winner.uid;

  let mergedProfile: UserProfile = {
    ...(winner.data as UserProfile),
    id: canonicalUid,
    uid: canonicalUid,
    canonicalUid,
  };

  let mergedAppSync: AppCloudSyncExtras | undefined = winner.data.appSync;

  // Mescla outros documentos vinculados encontrados (ex.: usuário iniciou com matrícula em 1 device e Google em outro)
  for (let i = 1; i < fetchedDocs.length; i++) {
    const other = fetchedDocs[i].data;
    mergedProfile = mergeProfilesPreservingProgress(
      mergedProfile,
      other as Partial<UserProfile>,
      canonicalUid
    );
    if (other.appSync) {
      const otherCourses: IfesCourse[] = Array.isArray(other.appSync.ifesCourses)
        ? other.appSync.ifesCourses
        : [];
      const curCourses: IfesCourse[] = Array.isArray(mergedAppSync?.ifesCourses)
        ? mergedAppSync!.ifesCourses!
        : [];
      mergedAppSync = {
        ...other.appSync,
        ...(mergedAppSync || {}),
        ifesCourses: curCourses.length > 0 ? curCourses : otherCourses,
      };
    }
  }

  // Garante vinculação do authUid atual em linkedAuthUids
  if (authUid) {
    const linked = new Set<string>(mergedProfile.linkedAuthUids || []);
    if (!linked.has(authUid)) {
      linked.add(authUid);
      mergedProfile.linkedAuthUids = Array.from(linked);
    }
  }

  return {
    canonicalUid,
    profile: mergedProfile,
    appSync: mergedAppSync,
    foundInCloud: true,
    updatedAt: Number(winner.data.updatedAt || Date.now()),
  };
}

/**
 * Determina o canonicalUid definitivo quando um usuário cria conta ou faz login,
 * reutilizando conta existente encontrada por email/matrícula ou gerando o UID canônico.
 */
export async function resolveOrCreateCanonicalUid(hints: {
  authUid?: string | null;
  email?: string | null;
  matricula?: string | null;
  currentCanonicalUid?: string | null;
}): Promise<string> {
  const existing = await resolveCloudAccount(hints);
  if (existing?.canonicalUid) {
    return existing.canonicalUid;
  }

  if (hints.currentCanonicalUid && hints.currentCanonicalUid !== "local_user") {
    return hints.currentCanonicalUid;
  }
  if (hints.authUid) {
    return hints.authUid;
  }
  if (hints.matricula) {
    const matUid = await getMatriculaCanonicalUid(hints.matricula);
    if (matUid) return matUid;
  }
  const normEmail = normalizeEmail(hints.email);
  if (normEmail) {
    const hex = await sha256ShortHex(`user_email:${normEmail}`);
    return `usr_${hex.slice(0, 32)}`;
  }
  return "local_user";
}

/**
 * Salva o estado completo da conta na nuvem e atualiza os vínculos de e-mail e matrícula.
 */
export async function saveFullCloudAccount(
  user: UserProfile,
  explicitExtras?: AppCloudSyncExtras
): Promise<{ canonicalUid: string; updatedAt: number } | null> {
  const canonicalUid = getEffectiveUserId(user);
  if (!canonicalUid || canonicalUid === "local_user") {
    return null;
  }

  const payload = buildCloudProfilePayload(canonicalUid, user, explicitExtras);
  const path = `${USERS_COL}/${canonicalUid}`;

  try {
    await setDoc(doc(db, USERS_COL, canonicalUid), payload, { merge: true });
    await syncAccountBindings(
      canonicalUid,
      payload.emailLower || payload.email,
      payload.matriculaNorm || payload.matricula
    );
    return { canonicalUid, updatedAt: payload.updatedAt };
  } catch (err: any) {
    if (isNetworkOrOfflineError(err)) {
      return { canonicalUid, updatedAt: payload.updatedAt };
    }
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch (wrapped) {
      console.warn("[AccountCloud] Aviso ao salvar conta na nuvem:", wrapped);
    }
    return null;
  }
}

/**
 * Escuta atualizações em tempo real da conta do usuário na nuvem (cross-device sync).
 */
export function subscribeCloudAccount(
  canonicalUid: string,
  onRemoteUpdate: (data: {
    profile: Partial<UserProfile>;
    appSync?: AppCloudSyncExtras;
    updatedAt: number;
  }) => void
): Unsubscribe {
  if (!canonicalUid || canonicalUid === "local_user") {
    return () => {};
  }

  const path = `${USERS_COL}/${canonicalUid}`;
  return onSnapshot(
    doc(db, USERS_COL, canonicalUid),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.data() as Record<string, any>;
      onRemoteUpdate({
        profile: data as Partial<UserProfile>,
        appSync: data.appSync as AppCloudSyncExtras | undefined,
        updatedAt: Number(data.updatedAt || 0),
      });
    },
    (err) => {
      if (isNetworkOrOfflineError(err)) return;
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        console.warn("[AccountCloud] Listener error:", wrapped);
      }
    }
  );
}
