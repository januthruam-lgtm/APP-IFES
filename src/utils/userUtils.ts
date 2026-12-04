/**
 * Brain Studio - Utilitários de Identidade e Sessão Canônica do Usuário
 * Garante compatibilidade e integridade entre instâncias locais (offline)
 * e o banco de dados remoto (Firebase Firestore), associando e-mail e matrícula.
 */

import { UserProfile } from "../types";

const PLACEHOLDER_EMAILS = new Set([
  "estudante@ifes.edu.br",
  "local@local.user",
]);

const LEGACY_LOCAL_IDS = new Set([
  "local-user",
  "local-student",
  "local_student",
  "local_user",
]);

export function normalizeEmail(email?: string | null): string {
  if (!email || typeof email !== "string") return "";
  const clean = email.trim().toLowerCase();
  if (!clean || !clean.includes("@") || PLACEHOLDER_EMAILS.has(clean)) {
    return "";
  }
  return clean;
}

export function normalizeMatricula(matricula?: string | null): string {
  if (!matricula || typeof matricula !== "string") return "";
  const trimmedLower = matricula.trim().toLowerCase();
  const clean = trimmedLower.replace(/\s+/g, "");
  if (
    !clean ||
    LEGACY_LOCAL_IDS.has(clean) ||
    trimmedLower === "sem matrícula vinculada" ||
    trimmedLower === "sem matricula vinculada" ||
    clean === "semmatrículavinculada" ||
    clean === "semmatriculavinculada"
  ) {
    return "";
  }
  return clean;
}

export function isRealUserIdentity(user?: Partial<UserProfile> | null): boolean {
  if (!user) return false;
  const id = (user.canonicalUid || user.id || user.uid || "").trim();
  const hasRealId = Boolean(id && !LEGACY_LOCAL_IDS.has(id) && !PLACEHOLDER_EMAILS.has(id.toLowerCase()));
  const hasRealEmail = Boolean(normalizeEmail(user.email));
  const hasRealMatricula = Boolean(normalizeMatricula(user.ifesAccount?.matricula || user.ifesAccount?.username));
  return hasRealId || hasRealEmail || hasRealMatricula;
}

/**
 * Retorna o identificador de usuário canônico para persistência local e no Firestore.
 * Prioriza canonicalUid -> id -> uid -> email -> matrícula -> "local_user".
 */
export function getEffectiveUserId(user?: Partial<UserProfile> | string | null): string {
  if (typeof user === "string") {
    const trimmed = user.trim();
    if (!trimmed || LEGACY_LOCAL_IDS.has(trimmed) || PLACEHOLDER_EMAILS.has(trimmed.toLowerCase())) {
      return "local_user";
    }
    return trimmed;
  }

  if (!user) return "local_user";

  const candidates = [
    user.canonicalUid,
    user.id,
    user.uid,
    normalizeEmail(user.email),
    normalizeMatricula(user.ifesAccount?.matricula),
    normalizeMatricula(user.ifesAccount?.username),
  ];

  for (const cand of candidates) {
    if (cand && typeof cand === "string") {
      const trimmed = cand.trim();
      if (trimmed && !LEGACY_LOCAL_IDS.has(trimmed) && !PLACEHOLDER_EMAILS.has(trimmed.toLowerCase())) {
        return trimmed;
      }
    }
  }

  return "local_user";
}
