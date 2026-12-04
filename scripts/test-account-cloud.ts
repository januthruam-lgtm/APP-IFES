/**
 * Brain Studio - Testes Unitários da Sincronização de Conta na Nuvem & Vínculo E-mail ↔ Matrícula
 */

import {
  normalizeEmail,
  normalizeMatricula,
  isRealUserIdentity,
  getEffectiveUserId,
} from "../src/utils/userUtils";
import {
  stripUndefinedDeep,
  sha256ShortHex,
  getEmailBindingDocId,
  getMatriculaBindingDocId,
  getMatriculaCanonicalUid,
  sanitizeIfesAccountForCloud,
  buildCloudProfilePayload,
  mergeProfilesPreservingProgress,
} from "../src/services/accountCloudService";
import { createBlankUser } from "../src/data/initialData";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FALHA: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSOU: ${message}`);
}

async function run() {
  console.log("\n🧪 Testando Normalização e Identidade Canônica:");

  assert(
    normalizeEmail("  Estudante.IFES@Gmail.COM ") === "estudante.ifes@gmail.com",
    "normalizeEmail normaliza espaços e caixa"
  );
  assert(normalizeEmail("sem-arroba") === "", "normalizeEmail rejeita string sem @");

  assert(
    normalizeMatricula(" 20241IFES 0482 ") === "20241ifes0482",
    "normalizeMatricula remove espaços e normaliza para minúsculas"
  );
  assert(
    normalizeMatricula("Sem matrícula vinculada") === "",
    "normalizeMatricula ignora placeholder 'Sem matrícula vinculada'"
  );
  assert(normalizeMatricula("   ") === "", "normalizeMatricula retorna vazio para string vazia");

  const guest = createBlankUser("Estudante", "");
  assert(!isRealUserIdentity(guest), "Conta local anônima não é tratada como identidade real");
  assert(
    getEffectiveUserId(guest) === "local_user",
    "getEffectiveUserId retorna local_user para perfil local sem email/matrícula"
  );

  const emailUser = createBlankUser("Ana Silva", "ana@ifes.edu.br");
  assert(isRealUserIdentity(emailUser), "Usuário com email é identidade real");
  assert(
    getEffectiveUserId(emailUser) === "ana@ifes.edu.br",
    "getEffectiveUserId usa email normalizado quando não há uid/canonicalUid"
  );

  const canonicalUser = {
    ...emailUser,
    canonicalUid: "fb_uid_123",
    id: "other_id",
  };
  assert(
    getEffectiveUserId(canonicalUser) === "fb_uid_123",
    "getEffectiveUserId prioriza canonicalUid sobre id e email"
  );

  console.log("\n🧪 Testando Hashes de Vínculo Determinísticos (Zero PII):");

  const h1 = await sha256ShortHex("Estudante@Ifes.Edu.Br");
  const h2 = await sha256ShortHex("estudante@ifes.edu.br");
  assert(h1 === h2 && /^[a-f0-9]{16,64}$/.test(h1), "sha256ShortHex é determinístico e hexadecimal");

  const emailDocId = await getEmailBindingDocId("ANA@IFES.EDU.BR");
  const matDocId = await getMatriculaBindingDocId("20241ifes0482");
  const matUid = await getMatriculaCanonicalUid("20241ifes0482");

  assert(
    Boolean(emailDocId && /^email_[a-f0-9]{16,64}$/.test(emailDocId)),
    "getEmailBindingDocId gera ID compatível com regra Firestore ^(email|mat)_[a-f0-9]{16,64}$"
  );
  assert(
    Boolean(matDocId && /^mat_[a-f0-9]{16,64}$/.test(matDocId)),
    "getMatriculaBindingDocId gera ID compatível com regra Firestore"
  );
  assert(
    Boolean(matUid && matUid.startsWith("ifes_")),
    "getMatriculaCanonicalUid gera UID prefixado por ifes_"
  );
  assert(
    !emailDocId!.includes("ana") && !matDocId!.includes("20241"),
    "IDs de binding não expõem PII (email/matrícula) em texto claro"
  );

  console.log("\n🧪 Testando Sanitização de Credenciais e Strip Undefined:");

  const dirtyIfes: any = {
    connected: true,
    username: "20241IFES0482",
    matricula: "20241IFES0482",
    fullname: "Aluno Teste",
    campusUrl: "https://ava.ifes.edu.br",
    campusName: "Campus Vitória",
    email: "ALUNO@IFES.EDU.BR",
    password: "super-secret-password",
    senha: "123",
    token: "moodle-secret-token",
    lastSync: "2026-12-03T00:00:00Z",
    userPictureUrl: undefined,
  };

  const cleanIfes: any = sanitizeIfesAccountForCloud(dirtyIfes);
  assert(cleanIfes !== undefined, "sanitizeIfesAccountForCloud preserva dados públicos do campus");
  assert(
    !("password" in cleanIfes) && !("senha" in cleanIfes) && !("token" in cleanIfes),
    "sanitizeIfesAccountForCloud remove password, senha e token antes de gravar na nuvem"
  );
  assert(cleanIfes.email === "aluno@ifes.edu.br", "sanitizeIfesAccountForCloud normaliza email");

  const stripped: any = stripUndefinedDeep({
    a: 1,
    b: undefined,
    nested: { ok: "yes", drop: undefined },
    arr: [1, undefined, { x: undefined, y: 2 }],
  });
  assert(
    !("b" in stripped) &&
      !("drop" in stripped.nested) &&
      stripped.arr.length === 2 &&
      !("x" in stripped.arr[1]),
    "stripUndefinedDeep remove campos undefined recursivamente"
  );

  console.log("\n🧪 Testando Payload na Nuvem e Mesclagem Multi-Dispositivo:");

  const cloudProfileInput = {
    ...createBlankUser("Maria Clara", "Maria@IFES.edu.br"),
    canonicalUid: "uid_maria_99",
    nickname: "Mari",
    xp: 450,
    coins: 210,
    level: 5,
    unlockedBadges: ["b1"],
    unlockedCards: ["c1", "c2"],
    ifesAccount: dirtyIfes,
  };

  const payload = buildCloudProfilePayload("uid_maria_99", cloudProfileInput, {
    themeMode: "escuro",
    language: "en",
  });
  assert(payload.canonicalUid === "uid_maria_99", "Payload define canonicalUid corretamente");
  assert(payload.emailLower === "maria@ifes.edu.br", "Payload indexa emailLower corretamente");
  assert(payload.matriculaNorm === "20241ifes0482", "Payload indexa matriculaNorm corretamente");
  assert(payload.nickname === "Mari", "Payload preserva apelido");
  assert(payload.appSync?.themeMode === "escuro", "Payload inclui preferências em appSync");
  assert(
    !("password" in (payload.ifesAccount || {})) && !("token" in (payload.ifesAccount || {})),
    "Payload nunca inclui segredos do Moodle/AVA"
  );

  // Cenário multi-dispositivo: usuário entra em novo dispositivo (perfil secundário em branco) vs nuvem rica
  const deviceFresh = createBlankUser("Estudante", "maria@ifes.edu.br");
  const merged = mergeProfilesPreservingProgress(
    deviceFresh,
    cloudProfileInput,
    "uid_maria_99"
  );
  assert(merged.name === "Maria Clara", "Mesclagem nunca sobrescreve nome real com 'Estudante'");
  assert(merged.xp === 450 && merged.coins === 210 && merged.level === 5, "Mesclagem preserva XP, moedas e nível");
  assert(merged.nickname === "Mari", "Mesclagem preserva apelido salvo");
  assert(
    Boolean(merged.unlockedCards?.includes("c1") && merged.unlockedCards?.includes("c2")),
    "Mesclagem preserva cartas desbloqueadas"
  );
  assert(
    merged.ifesAccount?.matricula === "20241IFES0482",
    "Mesclagem preserva matrícula vinculada ao e-mail"
  );

  console.log("\n🎉 TODOS OS TESTES DE CONTA NA NUVEM E VÍNCULO E-MAIL ↔ MATRÍCULA PASSARAM!\n");
}

run().catch((err) => {
  console.error("❌ Erro inesperado nos testes:", err);
  process.exit(1);
});
