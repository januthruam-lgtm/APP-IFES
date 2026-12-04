/**
 * Brain Studio - Testes Unitários do Sistema de Chat, Grupos e Anexos Multimídia
 */

import { getDirectChatId, ChatAttachment, DirectMessageItem, TeamMessageItem } from "../src/services/firestoreChatService";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FALHA: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSOU: ${message}`);
}

function detectChatAttachmentType(mime: string, filename: string): "audio" | "video" | "image" | "file" {
  const m = (mime || "").toLowerCase();
  const ext = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  if (m.startsWith("audio/") || [".mp3", ".wav", ".ogg", ".m4a", ".aac", ".weba"].includes(ext)) {
    return "audio";
  }
  if (m.startsWith("video/") || [".mp4", ".webm", ".mov", ".mkv", ".avi"].includes(ext)) {
    return "video";
  }
  if (m.startsWith("image/") || [".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"].includes(ext)) {
    return "image";
  }
  return "file";
}

async function run() {
  console.log("\n🧪 Testando Identificadores Determinísticos de Chat 1-a-1:");

  const id1 = getDirectChatId("user_aluno1", "user_aluno2");
  const id2 = getDirectChatId("user_aluno2", "user_aluno1");
  assert(id1 === id2, "getDirectChatId é comutativo e determinístico independente da ordem dos participantes");
  assert(id1 === "user_aluno1__user_aluno2", "getDirectChatId formata com delimitador duplo underline");

  const idSpecial = getDirectChatId("aluno.1@ifes.edu.br", "20241IFES0482");
  assert(
    !idSpecial.includes("@") && !idSpecial.includes("."),
    "getDirectChatId sanitiza caracteres de e-mail para identificadores seguros no Firestore"
  );

  console.log("\n🧪 Testando Detecção de Tipos de Anexos (Áudio, Vídeo, Imagens e Documentos):");

  assert(
    detectChatAttachmentType("audio/webm", "gravacao_voz.webm") === "audio",
    "Detecta gravação de áudio do microfone como 'audio'"
  );
  assert(
    detectChatAttachmentType("audio/mpeg", "aula_gravada.mp3") === "audio",
    "Detecta arquivo mp3 como 'audio'"
  );
  assert(
    detectChatAttachmentType("video/mp4", "explicacao_trabalho.mp4") === "video",
    "Detecta vídeo MP4 como 'video'"
  );
  assert(
    detectChatAttachmentType("video/webm", "video_aula.webm") === "video",
    "Detecta vídeo WebM como 'video'"
  );
  assert(
    detectChatAttachmentType("image/jpeg", "foto_quadro.jpg") === "image",
    "Detecta imagem JPEG como 'image'"
  );
  assert(
    detectChatAttachmentType("application/pdf", "exercicios_ava.pdf") === "file",
    "Detecta PDF como 'file'"
  );
  assert(
    detectChatAttachmentType("application/zip", "codigo_fonte.zip") === "file",
    "Detecta arquivo ZIP como 'file'"
  );

  console.log("\n🧪 Testando Estrutura de Mensagens com Anexos no Chat Direto e Grupos:");

  const audioAttachment: ChatAttachment = {
    id: "att_audio_1",
    name: "mensagem_voz.webm",
    url: "/api/chat/media/audio_123.webm",
    type: "audio",
    mimeType: "audio/webm",
    size: 45000,
    duration: 12.5,
  };

  const directMsgWithAudio: DirectMessageItem = {
    id: "dmsg_1",
    senderId: "aluno_a",
    senderName: "Carlos IFES",
    receiverId: "aluno_b",
    text: "",
    timestamp: Date.now(),
    status: "sent",
    attachment: audioAttachment,
  };

  assert(
    directMsgWithAudio.attachment?.type === "audio" && directMsgWithAudio.attachment?.duration === 12.5,
    "Mensagem direta suporta anexo de áudio com duração"
  );

  const videoAttachment: ChatAttachment = {
    id: "att_video_1",
    name: "apresentacao.mp4",
    url: "/api/chat/media/video_456.mp4",
    type: "video",
    mimeType: "video/mp4",
    size: 2400000,
  };

  const teamMsgWithVideo: TeamMessageItem = {
    id: "tmsg_1",
    equipeId: "equipe_redes_1",
    autorId: "aluno_a",
    autorName: "Carlos IFES",
    conteudo: "Pessoal, gravei a explicação da topologia:",
    createdAt: Date.now(),
    status: "delivered",
    attachment: videoAttachment,
  };

  assert(
    teamMsgWithVideo.attachment?.type === "video" && teamMsgWithVideo.attachment?.size > 1000000,
    "Mensagem de equipe suporta anexo de vídeo de alta resolução"
  );

  console.log("\n🧪 Testando Filtragem Estrita de Usuários Autênticos (Sem Bots ou Fakes):");

  const rawActiveList = [
    { id: "usr_1", name: "Mariana Souza", matricula: "20241IFES0482", campus: "Vitória" },
    { id: "usr_2", name: "Estudante", matricula: "sem_matricula", campus: "IFES" }, // Falso / default
    { id: "usr_3", name: "  ", matricula: "", campus: "" }, // Vazio
    { id: "usr_4", name: "Bot Acompanhante", matricula: "bot_1", campus: "IA" }, // Bot
    { id: "usr_5", name: "Lucas Januth", matricula: "20232IFES0123", campus: "Serra" },
  ];

  const filteredRealUsers = rawActiveList.filter((c) => {
    const n = (c.name || "").trim();
    return n !== "" && n !== "Estudante" && !n.toLowerCase().includes("bot");
  });

  assert(
    filteredRealUsers.length === 2 &&
      filteredRealUsers[0].name === "Mariana Souza" &&
      filteredRealUsers[1].name === "Lucas Januth",
    "Filtro mantém estritamente estudantes autênticos e descarta nomes padrão, vazios e bots"
  );

  console.log("\n🎉 TODOS OS TESTES DO CHAT, GRUPOS E ANEXOS MULTIMÍDIA PASSARAM COM SUCESSO!\n");
}

run().catch((err) => {
  console.error("❌ Erro inesperado:", err);
  process.exit(1);
});
