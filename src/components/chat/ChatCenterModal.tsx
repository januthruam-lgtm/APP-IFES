import React, { useState, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  X,
  Send,
  Smile,
  Paperclip,
  Check,
  CheckCheck,
  Mic,
  Square,
  Play,
  Pause,
  Download,
  FileText,
  Music,
  Video as VideoIcon,
  Image as ImageIcon,
  Users,
  MessageSquare,
  Plus,
  Search,
  ArrowLeft,
  Shield,
  Radio,
  FileArchive,
  Volume2,
} from "lucide-react";
import {
  firestoreChatService,
  DirectMessageItem,
  TeamMessageItem,
  ChatAttachment,
  getDirectChatId,
} from "../../services/firestoreChatService";
import {
  subscribeEquipes,
  createRealEquipe,
  joinRealEquipe,
  leaveRealEquipe,
  RealEquipe,
} from "../../features/equipes/equipesService";
import { UserProfile } from "../../types";
import { UserAvatar } from "../ui/UserAvatar";
import { getEffectiveUserId } from "../../utils/userUtils";

export interface ChatCenterUser {
  id: string;
  name: string;
  avatar?: string;
  matricula?: string;
  campus?: string;
  courseName?: string;
  level?: number;
  isOnline?: boolean;
}

interface ChatCenterModalProps {
  currentUser: UserProfile;
  initialChat?: {
    type: "direct" | "group";
    targetId: string;
    targetName?: string;
    targetAvatar?: string;
  } | null;
  onClose: () => void;
}

const QUICK_EMOJIS = ["📚", "💡", "✍️", "👍", "🎯", "🚀", "⭐", "🔥", "🎓", "🧠", "👋", "🎉"];
const GROUP_BADGES = ["🛡️", "⚔️", "📚", "🔬", "💻", "🚀", "💡", "🧠", "⚡", "🎓", "🏆", "🎨"];

/**
 * Componente Reprodutor de Áudio Customizado para Mensagens de Voz e Músicas
 */
const ChatAudioPlayer: React.FC<{ url: string; duration?: number; isMe?: boolean }> = ({
  url,
  duration,
  isMe,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration || 0);
  const [playbackRate, setPlaybackRate] = useState(1);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch((e) => console.warn("Erro ao tocar áudio:", e));
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const cycleRate = () => {
    const rates = [1, 1.5, 2];
    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    setPlaybackRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const formatSec = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${min}:${sec < 10 ? "0" : ""}${sec}`;
  };

  return (
    <div
      className={`flex items-center gap-2.5 p-2 rounded-2xl ${
        isMe ? "bg-black/10 dark:bg-black/20" : "bg-neutral-100 dark:bg-neutral-800"
      } max-w-xs sm:max-w-sm`}
    >
      <audio
        ref={audioRef}
        src={url}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onTimeUpdate={() => {
          if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
          }
        }}
        onLoadedMetadata={() => {
          if (audioRef.current && (!duration || duration <= 0)) {
            setTotalDuration(audioRef.current.duration);
          }
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${
          isMe
            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
            : "bg-[var(--app-primary)] hover:opacity-90 text-white"
        }`}
        title={isPlaying ? "Pausar" : "Reproduzir"}
      >
        {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0">
        <input
          type="range"
          min={0}
          max={totalDuration || 1}
          step={0.1}
          value={currentTime}
          onChange={handleSeek}
          className="w-full h-1.5 bg-neutral-300 dark:bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
        />
        <div className="flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400 mt-1">
          <span>{formatSec(currentTime)}</span>
          <span>{formatSec(totalDuration || currentTime)}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={cycleRate}
        className="px-1.5 py-0.5 rounded text-[10px] font-black bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-300 transition cursor-pointer shrink-0"
        title="Velocidade de reprodução"
      >
        {playbackRate}x
      </button>
    </div>
  );
};

export const ChatCenterModal: React.FC<ChatCenterModalProps> = ({
  currentUser,
  initialChat,
  onClose,
}) => {
  const { t } = useTranslation();
  const currentUserId = getEffectiveUserId(currentUser);
  const currentUserName = currentUser.name || "Estudante";

  // Abas de filtro na barra lateral: "todos", "grupos", "direto"
  const [filterTab, setFilterTab] = useState<"todos" | "grupos" | "direto">("todos");
  const [searchTerm, setSearchTerm] = useState("");

  // Equipes / Grupos em tempo real
  const [equipes, setEquipes] = useState<RealEquipe[]>([]);
  const [isLoadingEquipes, setIsLoadingEquipes] = useState(true);

  // Estudantes autênticos da plataforma
  const [realUsers, setRealUsers] = useState<ChatCenterUser[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  // Conversa ativa selecionada
  const [activeChat, setActiveChat] = useState<{
    type: "group" | "direct";
    id: string;
    title: string;
    avatar?: string;
    badgeEmoji?: string;
    tag?: string;
    description?: string;
    isOnline?: boolean;
    memberCount?: number;
    members?: string[];
  } | null>(null);

  // Mensagens da conversa ativa
  const [directMessages, setDirectMessages] = useState<DirectMessageItem[]>([]);
  const [teamMessages, setTeamMessages] = useState<TeamMessageItem[]>([]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Anexo selecionado pendente de envio
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);

  // Gravador de voz via microfone
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordIntervalRef = useRef<any>(null);

  // Digitação
  const [isTargetTyping, setIsTargetTyping] = useState(false);
  const [groupTypers, setGroupTypers] = useState<string[]>([]);
  const typingTimerRef = useRef<any>(null);

  // Modal de Criação de Novo Grupo
  const [isCreateGroupModalOpen, setIsCreateGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupTag, setNewGroupTag] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [newGroupEmoji, setNewGroupEmoji] = useState("🛡️");

  // Visualização e UI
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [previewMediaUrl, setPreviewMediaUrl] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 1. Escuta em tempo real todas as equipes/grupos criados
  useEffect(() => {
    setIsLoadingEquipes(true);
    const unsub = subscribeEquipes((list) => {
      setEquipes(list);
      setIsLoadingEquipes(false);
    });
    return () => unsub();
  }, []);

  // 2. Busca estudantes autênticos da plataforma
  const fetchRealUsers = useCallback(async () => {
    setIsLoadingUsers(true);
    try {
      const res = await fetch("/api/chat/users");
      if (res.ok) {
        const data = await res.json();
        if (data.users && Array.isArray(data.users)) {
          setRealUsers(data.users);
        }
      }
    } catch (e) {
      console.warn("Aviso ao carregar estudantes:", e);
    } finally {
      setIsLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    fetchRealUsers();
    const interval = setInterval(fetchRealUsers, 12000);
    return () => clearInterval(interval);
  }, [fetchRealUsers]);

  // 3. Inicializa conversa com o alvo inicial caso especificado
  useEffect(() => {
    if (initialChat) {
      if (initialChat.type === "group") {
        const found = equipes.find((e) => e.id === initialChat.targetId);
        setActiveChat({
          type: "group",
          id: initialChat.targetId,
          title: found?.nome || initialChat.targetName || "Equipe",
          badgeEmoji: found?.badgeEmoji || "🛡️",
          tag: found?.tag || "IFES",
          description: found?.descricao,
          memberCount: found?.membros?.length || 1,
          members: found?.membros,
        });
      } else {
        setActiveChat({
          type: "direct",
          id: initialChat.targetId,
          title: initialChat.targetName || "Colega",
          avatar: initialChat.targetAvatar,
          isOnline: true,
        });
      }
    } else if (equipes.length > 0 && !activeChat) {
      // Abre o primeiro grupo por padrão
      const first = equipes[0];
      setActiveChat({
        type: "group",
        id: first.id,
        title: first.nome,
        badgeEmoji: first.badgeEmoji,
        tag: first.tag,
        description: first.descricao,
        memberCount: first.membros?.length || 1,
        members: first.membros,
      });
    }
  }, [initialChat, equipes]);

  // 4. Subscrição em tempo real das mensagens e digitação da conversa ativa
  useEffect(() => {
    if (!activeChat) return;

    if (activeChat.type === "direct") {
      const chatId = getDirectChatId(currentUserId, activeChat.id);
      const unsubMsgs = firestoreChatService.subscribeDirectMessages(
        currentUserId,
        activeChat.id,
        (msgs) => {
          setDirectMessages(msgs);
        }
      );

      const unsubTyping = firestoreChatService.subscribeTypingStatus(
        chatId,
        currentUserId,
        (isTyping) => {
          setIsTargetTyping(isTyping);
        }
      );

      return () => {
        unsubMsgs();
        unsubTyping();
        firestoreChatService.setTypingStatus(chatId, currentUserId, currentUserName, false);
      };
    } else {
      const unsubMsgs = firestoreChatService.subscribeTeamMessages(
        activeChat.id,
        (msgs) => {
          setTeamMessages(msgs);
        }
      );

      const unsubTyping = firestoreChatService.subscribeTeamTypingStatus(
        activeChat.id,
        currentUserId,
        (typers) => {
          setGroupTypers(typers);
        }
      );

      return () => {
        unsubMsgs();
        unsubTyping();
        firestoreChatService.setTeamTypingStatus(
          activeChat.id,
          currentUserId,
          currentUserName,
          false
        );
      };
    }
  }, [activeChat, currentUserId, currentUserName]);

  // Scroll automático
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [directMessages, teamMessages, isTargetTyping, groupTypers]);

  // Manipulador de digitação
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setInputText(text);

    if (!activeChat) return;
    if (activeChat.type === "direct") {
      const chatId = getDirectChatId(currentUserId, activeChat.id);
      firestoreChatService.setTypingStatus(chatId, currentUserId, currentUserName, true);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        firestoreChatService.setTypingStatus(chatId, currentUserId, currentUserName, false);
      }, 2500);
    } else {
      firestoreChatService.setTeamTypingStatus(activeChat.id, currentUserId, currentUserName, true);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        firestoreChatService.setTeamTypingStatus(activeChat.id, currentUserId, currentUserName, false);
      }, 2500);
    }
  };

  // Envio de mensagem (texto ou com anexo)
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeChat || isSending) return;
    if (!inputText.trim() && !pendingAttachment) return;

    setIsSending(true);
    const textToSend = inputText.trim();
    const attachmentToSend = pendingAttachment || undefined;

    setInputText("");
    setPendingAttachment(null);
    setShowEmojiPicker(false);
    setShowAttachMenu(false);

    try {
      if (activeChat.type === "direct") {
        await firestoreChatService.sendDirectMessage({
          senderId: currentUserId,
          senderName: currentUserName,
          senderAvatar: currentUser.avatar,
          receiverId: activeChat.id,
          text: textToSend,
          attachment: attachmentToSend,
        });
      } else {
        await firestoreChatService.sendTeamMessage({
          teamId: activeChat.id,
          autorId: currentUserId,
          autorName: currentUserName,
          autorAvatar: currentUser.avatar,
          conteudo: textToSend,
          attachment: attachmentToSend,
        });
      }
    } catch (err) {
      console.error("Erro ao enviar mensagem:", err);
    } finally {
      setIsSending(false);
    }
  };

  // Upload de arquivos anexos
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setShowAttachMenu(false);

    try {
      const attachment = await firestoreChatService.uploadAttachment(file);
      setPendingAttachment(attachment);
    } catch (err: any) {
      console.warn("Erro ao fazer upload de anexo:", err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Gravação de Áudio via Microfone
  const startAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        stream.getTracks().forEach((track) => track.stop());

        if (audioBlob.size > 0) {
          setIsUploading(true);
          try {
            const fileName = `audio_${Date.now()}.webm`;
            const attachment = await firestoreChatService.uploadAttachment(audioBlob, fileName);
            // Se houver conversa ativa, envia imediatamente
            if (activeChat) {
              if (activeChat.type === "direct") {
                await firestoreChatService.sendDirectMessage({
                  senderId: currentUserId,
                  senderName: currentUserName,
                  senderAvatar: currentUser.avatar,
                  receiverId: activeChat.id,
                  attachment,
                });
              } else {
                await firestoreChatService.sendTeamMessage({
                  teamId: activeChat.id,
                  autorId: currentUserId,
                  autorName: currentUserName,
                  autorAvatar: currentUser.avatar,
                  attachment,
                });
              }
            }
          } catch (err) {
            console.warn("Erro no envio do áudio gravado:", err);
          } finally {
            setIsUploading(false);
          }
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.warn("Microfone não disponível ou permissão negada:", err);
    }
  };

  const stopAudioRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
    }
  };

  const cancelAudioRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      audioChunksRef.current = [];
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
    }
  };

  // Criação de Novo Grupo (Equipe de Estudos)
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      const nova = await createRealEquipe({
        nome: newGroupName.trim(),
        tag: newGroupTag.trim().toUpperCase() || newGroupName.slice(0, 4).toUpperCase(),
        descricao: newGroupDesc.trim() || "Equipe colaborativa de estudos.",
        badgeEmoji: newGroupEmoji,
        userId: currentUserId,
        userName: currentUserName,
      });

      setIsCreateGroupModalOpen(false);
      setNewGroupName("");
      setNewGroupTag("");
      setNewGroupDesc("");

      // Seleciona imediatamente o grupo recém-criado
      setActiveChat({
        type: "group",
        id: nova.id,
        title: nova.nome,
        badgeEmoji: nova.badgeEmoji,
        tag: nova.tag,
        description: nova.descricao,
        memberCount: 1,
        members: [currentUserId],
      });
    } catch (err) {
      console.error("Erro ao criar equipe:", err);
    }
  };

  // Filtro de lista na barra lateral
  const termLower = searchTerm.trim().toLowerCase();
  const filteredEquipes = equipes.filter((e) => {
    if (filterTab === "direto") return false;
    if (!termLower) return true;
    return (
      e.nome.toLowerCase().includes(termLower) ||
      e.tag.toLowerCase().includes(termLower) ||
      (e.descricao && e.descricao.toLowerCase().includes(termLower))
    );
  });

  const filteredUsers = realUsers.filter((u) => {
    if (filterTab === "grupos") return false;
    if (u.id === currentUserId) return false;
    if (!termLower) return true;
    return (
      u.name.toLowerCase().includes(termLower) ||
      (u.campus && u.campus.toLowerCase().includes(termLower)) ||
      (u.matricula && u.matricula.toLowerCase().includes(termLower))
    );
  });

  return (
    <div className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200 select-none">
      <div className="bg-[#efeae2] dark:bg-[#0c1317] rounded-3xl overflow-hidden shadow-2xl max-w-5xl w-full h-[680px] max-h-[94vh] flex flex-col md:flex-row border border-[var(--app-border)] relative">
        {/* ======================================================== */}
        {/* PAINEL LATERAL ESQUERDO: GRUPOS & CONTATOS              */}
        {/* ======================================================== */}
        <div
          className={`w-full md:w-80 lg:w-96 flex flex-col bg-[#f0f2f5] dark:bg-[#111b21] border-r border-neutral-200/60 dark:border-neutral-800/80 shrink-0 ${
            activeChat ? "hidden md:flex" : "flex"
          }`}
        >
          {/* Header da Barra Lateral */}
          <div className="p-3.5 border-b border-neutral-200/60 dark:border-neutral-800/80 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-[#111b21] dark:text-[#e9edef] leading-tight">
                  Chat & Grupos
                </h2>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                  Comunicação em tempo real
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsCreateGroupModalOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
                title="Criar novo grupo para todos os usuários"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Criar Grupo</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 transition cursor-pointer md:hidden"
                title="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Campo de Busca & Filtros */}
          <div className="p-3 space-y-2 border-b border-neutral-200/50 dark:border-neutral-800/50 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar grupos ou colegas..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] rounded-xl outline-none border border-transparent focus:border-emerald-500 transition shadow-2xs"
              />
            </div>

            {/* Abas Rápidas de Filtro */}
            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-neutral-200/70 dark:bg-neutral-800/70 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setFilterTab("todos")}
                className={`flex-1 py-1 rounded-lg text-center transition cursor-pointer ${
                  filterTab === "todos"
                    ? "bg-white dark:bg-[#202c33] text-emerald-600 dark:text-emerald-400 shadow-2xs"
                    : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("grupos")}
                className={`flex-1 py-1 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 ${
                  filterTab === "grupos"
                    ? "bg-white dark:bg-[#202c33] text-emerald-600 dark:text-emerald-400 shadow-2xs"
                    : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                }`}
              >
                <Users className="w-3 h-3" />
                <span>Grupos ({equipes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("direto")}
                className={`flex-1 py-1 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 ${
                  filterTab === "direto"
                    ? "bg-white dark:bg-[#202c33] text-emerald-600 dark:text-emerald-400 shadow-2xs"
                    : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                }`}
              >
                <Radio className="w-3 h-3 text-emerald-500" />
                <span>Colegas ({filteredUsers.length})</span>
              </button>
            </div>
          </div>

          {/* Lista de Conversas (Grupos e Contatos) */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2 space-y-1">
            {/* Seção 1: Grupos Criados */}
            {(filterTab === "todos" || filterTab === "grupos") && (
              <div className="space-y-1 mb-3">
                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 flex items-center justify-between">
                  <span>Equipes & Grupos</span>
                  <span>{filteredEquipes.length}</span>
                </div>

                {filteredEquipes.length === 0 ? (
                  <div className="p-3 text-center text-xs text-neutral-500">
                    Nenhum grupo encontrado.
                  </div>
                ) : (
                  filteredEquipes.map((eq) => {
                    const isSelected = activeChat?.type === "group" && activeChat.id === eq.id;
                    return (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() =>
                          setActiveChat({
                            type: "group",
                            id: eq.id,
                            title: eq.nome,
                            badgeEmoji: eq.badgeEmoji,
                            tag: eq.tag,
                            description: eq.descricao,
                            memberCount: eq.membros?.length || 1,
                            members: eq.membros,
                          })
                        }
                        className={`w-full p-2.5 rounded-2xl flex items-center gap-3 transition cursor-pointer text-left ${
                          isSelected
                            ? "bg-[#25d366]/15 dark:bg-[#005c4b]/40 border border-emerald-500/40"
                            : "hover:bg-neutral-200/50 dark:hover:bg-[#202c33]/60"
                        }`}
                      >
                        <div className="w-11 h-11 rounded-2xl bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center text-xl shrink-0 shadow-2xs">
                          {eq.badgeEmoji || "🛡️"}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <h4 className="text-xs font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                              {eq.nome}
                            </h4>
                            <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                              {eq.tag}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {eq.lastMessage?.text || eq.descricao || "Grupo acadêmico"}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* Seção 2: Colegas e Estudantes Autênticos */}
            {(filterTab === "todos" || filterTab === "direto") && (
              <div className="space-y-1">
                <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 flex items-center justify-between">
                  <span>Colegas Conectados</span>
                  <span>{filteredUsers.length}</span>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-neutral-500">
                    Nenhum outro colega conectado no momento.
                  </div>
                ) : (
                  filteredUsers.map((u) => {
                    const isSelected = activeChat?.type === "direct" && activeChat.id === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() =>
                          setActiveChat({
                            type: "direct",
                            id: u.id,
                            title: u.name,
                            avatar: u.avatar,
                            isOnline: true,
                          })
                        }
                        className={`w-full p-2.5 rounded-2xl flex items-center gap-3 transition cursor-pointer text-left ${
                          isSelected
                            ? "bg-[#25d366]/15 dark:bg-[#005c4b]/40 border border-emerald-500/40"
                            : "hover:bg-neutral-200/50 dark:hover:bg-[#202c33]/60"
                        }`}
                      >
                        <UserAvatar
                          avatarUrl={u.avatar}
                          name={u.name}
                          size="md"
                          shape="rounded"
                          isOnline={true}
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 mb-0.5">
                            <h4 className="text-xs font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                              {u.name}
                            </h4>
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {u.campus || "IFES"} {u.matricula ? `• ${u.matricula}` : ""}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* ======================================================== */}
        {/* ÁREA PRINCIPAL DA CONVERSA SELECIONADA                  */}
        {/* ======================================================== */}
        <div
          className={`flex-1 flex flex-col min-w-0 h-full bg-[#efeae2] dark:bg-[#0b141a] relative ${
            !activeChat ? "hidden md:flex items-center justify-center" : "flex"
          }`}
        >
          {activeChat ? (
            <>
              {/* Header da Conversa Ativa */}
              <div className="bg-[#075e54] dark:bg-[#202c33] text-white px-4 py-3 flex items-center justify-between shadow-md z-10 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveChat(null)}
                    className="p-1 rounded-full hover:bg-white/10 transition cursor-pointer text-white md:hidden"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  <div className="relative shrink-0">
                    {activeChat.type === "group" ? (
                      <div className="w-10 h-10 rounded-2xl bg-white/20 text-white flex items-center justify-center text-xl shadow-xs">
                        {activeChat.badgeEmoji || "🛡️"}
                      </div>
                    ) : (
                      <UserAvatar
                        avatarUrl={activeChat.avatar}
                        name={activeChat.title}
                        size="md"
                        shape="rounded"
                        isOnline={activeChat.isOnline}
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-white truncate max-w-[200px] sm:max-w-xs">
                        {activeChat.title}
                      </h3>
                      {activeChat.tag && (
                        <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-white/20 text-white">
                          {activeChat.tag}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-emerald-200 dark:text-neutral-400 truncate">
                      {activeChat.type === "group" ? (
                        groupTypers.length > 0 ? (
                          <span className="text-emerald-300 font-bold animate-pulse">
                            {groupTypers.join(", ")} digitando...
                          </span>
                        ) : (
                          <span>{activeChat.memberCount || 1} membros • Equipe aberta</span>
                        )
                      ) : isTargetTyping ? (
                        <span className="text-emerald-300 font-bold animate-pulse">
                          Digitando...
                        </span>
                      ) : (
                        <span>Online</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-2 rounded-full hover:bg-white/15 transition cursor-pointer text-white"
                    title="Fechar chat"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Feed de Mensagens */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4 space-y-3">
                {activeChat.type === "group" && (
                  <div className="text-center my-2">
                    <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-neutral-200/80 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-300 shadow-2xs">
                      🔒 Fórum da Equipe {activeChat.title} • Mensagens visíveis para todos os membros
                    </span>
                  </div>
                )}

                {/* Renderização de Mensagens (Direta ou de Equipe) */}
                {activeChat.type === "direct" ? (
                  directMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2 opacity-60">
                      <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
                        💬
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400">
                        Inicie uma conversa privada com {activeChat.title}! Envie áudios, vídeos e arquivos.
                      </p>
                    </div>
                  ) : (
                    directMessages.map((msg) => {
                      const isMe = msg.senderId === currentUserId;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-[85%] sm:max-w-[72%] p-3 rounded-2xl text-xs shadow-xs relative ${
                              isMe
                                ? "bg-[#d9fdd3] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] rounded-tr-none"
                                : "bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] rounded-tl-none border border-neutral-200/40 dark:border-neutral-700/40"
                            }`}
                          >
                            {/* Conteúdo de Texto */}
                            {msg.text && (
                              <p className="break-words leading-relaxed whitespace-pre-wrap mb-1">
                                {msg.text}
                              </p>
                            )}

                            {/* Anexo Multimídia */}
                            {msg.attachment && (
                              <div className="mt-1.5 space-y-1">
                                {msg.attachment.type === "audio" && (
                                  <ChatAudioPlayer
                                    url={msg.attachment.url}
                                    duration={msg.attachment.duration}
                                    isMe={isMe}
                                  />
                                )}

                                {msg.attachment.type === "video" && (
                                  <div className="rounded-xl overflow-hidden bg-black max-w-xs shadow-xs">
                                    <video
                                      src={msg.attachment.url}
                                      controls
                                      className="w-full max-h-56 object-contain"
                                    />
                                  </div>
                                )}

                                {msg.attachment.type === "image" && (
                                  <div
                                    className="rounded-xl overflow-hidden cursor-pointer hover:opacity-95 transition max-w-xs"
                                    onClick={() => setPreviewMediaUrl(msg.attachment!.url)}
                                  >
                                    <img
                                      src={msg.attachment.url}
                                      alt={msg.attachment.name}
                                      className="w-full max-h-56 object-cover rounded-xl"
                                    />
                                  </div>
                                )}

                                {msg.attachment.type === "file" && (
                                  <a
                                    href={msg.attachment.url}
                                    download={msg.attachment.name}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2.5 p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition cursor-pointer text-[11px] font-bold"
                                  >
                                    <FileText className="w-5 h-5 text-emerald-500 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-[#111b21] dark:text-[#e9edef]">
                                        {msg.attachment.name}
                                      </p>
                                      <span className="text-[9px] text-neutral-400">
                                        {(msg.attachment.size / 1024).toFixed(1)} KB
                                      </span>
                                    </div>
                                    <Download className="w-4 h-4 text-neutral-400 hover:text-emerald-500 shrink-0" />
                                  </a>
                                )}
                              </div>
                            )}

                            {/* Timestamp e Status */}
                            <div className="flex items-center justify-end gap-1 text-[9px] text-neutral-500 dark:text-neutral-400 mt-1">
                              <span>{msg.timeFormatted || "agora"}</span>
                              {isMe && (
                                <span>
                                  {msg.status === "read" ? (
                                    <CheckCheck className="w-3.5 h-3.5 text-blue-500 inline" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5 text-neutral-400 inline" />
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )
                ) : teamMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2 opacity-60">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
                      🛡️
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                      Nenhuma mensagem enviada no grupo ainda. Seja o primeiro a colaborar!
                    </p>
                  </div>
                ) : (
                  teamMessages.map((msg) => {
                    const isMe = msg.autorId === currentUserId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[72%] p-3 rounded-2xl text-xs shadow-xs relative ${
                            isMe
                              ? "bg-[#d9fdd3] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] rounded-tr-none"
                              : "bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] rounded-tl-none border border-neutral-200/40 dark:border-neutral-700/40"
                          }`}
                        >
                          {/* Nome do Remetente no Grupo */}
                          {!isMe && (
                            <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 mb-1">
                              {msg.autorName}
                            </p>
                          )}

                          {/* Conteúdo de Texto */}
                          {msg.conteudo && (
                            <p className="break-words leading-relaxed whitespace-pre-wrap mb-1">
                              {msg.conteudo}
                            </p>
                          )}

                          {/* Anexo Multimídia */}
                          {msg.attachment && (
                            <div className="mt-1.5 space-y-1">
                              {msg.attachment.type === "audio" && (
                                <ChatAudioPlayer
                                  url={msg.attachment.url}
                                  duration={msg.attachment.duration}
                                  isMe={isMe}
                                />
                              )}

                              {msg.attachment.type === "video" && (
                                <div className="rounded-xl overflow-hidden bg-black max-w-xs shadow-xs">
                                  <video
                                    src={msg.attachment.url}
                                    controls
                                    className="w-full max-h-56 object-contain"
                                  />
                                </div>
                              )}

                              {msg.attachment.type === "image" && (
                                <div
                                  className="rounded-xl overflow-hidden cursor-pointer hover:opacity-95 transition max-w-xs"
                                  onClick={() => setPreviewMediaUrl(msg.attachment!.url)}
                                >
                                  <img
                                    src={msg.attachment.url}
                                    alt={msg.attachment.name}
                                    className="w-full max-h-56 object-cover rounded-xl"
                                  />
                                </div>
                              )}

                              {msg.attachment.type === "file" && (
                                <a
                                  href={msg.attachment.url}
                                  download={msg.attachment.name}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex items-center gap-2.5 p-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition cursor-pointer text-[11px] font-bold"
                                >
                                  <FileText className="w-5 h-5 text-emerald-500 shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[#111b21] dark:text-[#e9edef]">
                                      {msg.attachment.name}
                                    </p>
                                    <span className="text-[9px] text-neutral-400">
                                      {(msg.attachment.size / 1024).toFixed(1)} KB
                                    </span>
                                  </div>
                                  <Download className="w-4 h-4 text-neutral-400 hover:text-emerald-500 shrink-0" />
                                </a>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-end gap-1 text-[9px] text-neutral-500 dark:text-neutral-400 mt-1">
                            <span>{msg.timeFormatted || "agora"}</span>
                            {isMe && <Check className="w-3.5 h-3.5 text-neutral-400 inline" />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Barra de Emoji Rápido */}
              {showEmojiPicker && (
                <div className="bg-[#f0f2f5] dark:bg-[#202c33] p-2 border-t border-neutral-200/50 dark:border-neutral-700/50 flex items-center gap-2 overflow-x-auto custom-scrollbar shrink-0">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setInputText((prev) => prev + emoji)}
                      className="text-lg p-1 hover:scale-125 transition cursor-pointer shrink-0"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* Menu de Anexos */}
              {showAttachMenu && (
                <div className="bg-[#f0f2f5] dark:bg-[#202c33] p-2.5 border-t border-neutral-200/50 dark:border-neutral-700/50 flex items-center gap-2 sm:gap-4 overflow-x-auto shrink-0 animate-in slide-in-from-bottom-2 duration-150">
                  <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 text-xs font-bold hover:bg-purple-500/20 transition cursor-pointer">
                    <VideoIcon className="w-4 h-4" />
                    <span>Vídeo</span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-xs font-bold hover:bg-blue-500/20 transition cursor-pointer">
                    <ImageIcon className="w-4 h-4" />
                    <span>Foto / Imagem</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold hover:bg-amber-500/20 transition cursor-pointer">
                    <Music className="w-4 h-4" />
                    <span>Áudio / Música</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold hover:bg-emerald-500/20 transition cursor-pointer">
                    <FileText className="w-4 h-4" />
                    <span>Documento</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.zip"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {/* Barra de Prévia de Anexo Pendente */}
              {pendingAttachment && (
                <div className="bg-[#f0f2f5] dark:bg-[#202c33] px-4 py-2 border-t border-neutral-200/50 dark:border-neutral-700/50 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0">
                      {pendingAttachment.type === "audio" && <Music className="w-4 h-4" />}
                      {pendingAttachment.type === "video" && <VideoIcon className="w-4 h-4" />}
                      {pendingAttachment.type === "image" && <ImageIcon className="w-4 h-4" />}
                      {pendingAttachment.type === "file" && <FileText className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                        {pendingAttachment.name}
                      </p>
                      <span className="text-[10px] text-neutral-400">
                        Pronto para enviar • {(pendingAttachment.size / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    className="p-1 rounded-full hover:bg-neutral-300 dark:hover:bg-neutral-700 text-neutral-500 transition cursor-pointer"
                    title="Remover anexo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Barra Inferior de Entrada (Digitação e Envio) */}
              <div className="bg-[#f0f2f5] dark:bg-[#202c33] p-2.5 border-t border-neutral-200/50 dark:border-neutral-700/50 shrink-0">
                {isRecording ? (
                  /* Modo Gravador de Voz Ativo */
                  <div className="flex items-center justify-between gap-3 px-3 py-1.5 bg-red-500/10 dark:bg-red-500/20 rounded-full border border-red-500/30">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
                      <span className="text-xs font-bold text-red-600 dark:text-red-400">
                        Gravando áudio... {Math.floor(recordingSeconds / 60)}:
                        {recordingSeconds % 60 < 10 ? "0" : ""}
                        {recordingSeconds % 60}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={cancelAudioRecording}
                        className="p-1.5 rounded-full hover:bg-red-500/20 text-red-600 transition cursor-pointer text-xs font-bold"
                        title="Cancelar gravação"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={stopAudioRecording}
                        className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
                        title="Enviar gravação de áudio"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Enviar</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Modo Normal de Envio */
                  <form onSubmit={handleSendMessage} className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowEmojiPicker(!showEmojiPicker);
                        setShowAttachMenu(false);
                      }}
                      className="p-2 text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white transition cursor-pointer"
                      title="Emojis"
                    >
                      <Smile className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAttachMenu(!showAttachMenu);
                        setShowEmojiPicker(false);
                      }}
                      className={`p-2 transition cursor-pointer ${
                        showAttachMenu
                          ? "text-emerald-500"
                          : "text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-white"
                      }`}
                      title="Anexar áudio, vídeo, foto ou arquivo"
                    >
                      <Paperclip className="w-5 h-5" />
                    </button>

                    {/* Botão de Gravação de Áudio Instantânea */}
                    <button
                      type="button"
                      onClick={startAudioRecording}
                      className="p-2 rounded-full text-neutral-500 hover:text-red-500 dark:text-neutral-400 dark:hover:text-red-400 transition cursor-pointer shrink-0"
                      title="Gravar mensagem de voz"
                    >
                      <Mic className="w-5 h-5" />
                    </button>

                    <input
                      type="text"
                      value={inputText}
                      onChange={handleInputChange}
                      placeholder={
                        isUploading
                          ? "Enviando arquivo..."
                          : activeChat.type === "group"
                          ? `Mensagem para #${activeChat.tag}...`
                          : `Mensagem para ${activeChat.title}...`
                      }
                      disabled={isUploading}
                      className="flex-1 px-4 py-2 bg-white dark:bg-[#2a3942] text-[#111b21] dark:text-[#e9edef] rounded-full text-xs outline-none shadow-xs border border-transparent focus:border-emerald-500 transition disabled:opacity-60"
                    />

                    {inputText.trim() || pendingAttachment ? (
                      <button
                        type="submit"
                        disabled={isSending || isUploading}
                        className="w-9 h-9 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center transition shadow-md cursor-pointer shrink-0 disabled:opacity-50"
                        title="Enviar"
                      >
                        <Send className="w-4 h-4 ml-0.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setInputText("👍 Entendido!")}
                        className="w-9 h-9 rounded-full bg-neutral-300 dark:bg-neutral-700 hover:bg-neutral-400 dark:hover:bg-neutral-600 text-neutral-700 dark:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                        title="Enviar confirmação rápida"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                  </form>
                )}
              </div>
            </>
          ) : (
            /* Nenhum chat selecionado (apenas em telas grandes) */
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <MessageSquare className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-[#111b21] dark:text-[#e9edef]">
                Conecte-se com colegas e equipes
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm">
                Selecione um grupo ou colega ao lado para enviar mensagens em tempo real, notas de voz, vídeos e anexos de estudo.
              </p>
              <button
                type="button"
                onClick={() => setIsCreateGroupModalOpen(true)}
                className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Criar Novo Grupo</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL DE CRIAÇÃO DE NOVO GRUPO / EQUIPE                 */}
      {/* ======================================================== */}
      {isCreateGroupModalOpen && (
        <div className="fixed inset-0 z-[100000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--app-card)] text-[var(--app-text)] rounded-3xl p-5 sm:p-6 max-w-md w-full border border-[var(--app-border)] shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)] mb-4">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{newGroupEmoji}</span>
                <div>
                  <h3 className="text-sm font-black text-[var(--app-text)]">
                    Criar Grupo / Equipe
                  </h3>
                  <p className="text-[11px] text-[var(--app-text-muted)]">
                    Visível imediatamente para todos os estudantes
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateGroupModalOpen(false)}
                className="p-1 rounded-xl hover:bg-[var(--app-card-secondary)] text-[var(--app-text-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="space-y-3.5">
              {/* Seletor de Emoji de Ícone */}
              <div>
                <label className="text-[11px] font-bold text-[var(--app-text-muted)] block mb-1">
                  Ícone / Brasão do Grupo
                </label>
                <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar p-1.5 rounded-xl bg-[var(--app-card-secondary)]">
                  {GROUP_BADGES.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setNewGroupEmoji(b)}
                      className={`text-lg p-1.5 rounded-lg transition cursor-pointer ${
                        newGroupEmoji === b
                          ? "bg-[var(--app-primary)] text-white scale-110 shadow-xs"
                          : "hover:bg-[var(--app-card)]"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              {/* Nome do Grupo */}
              <div>
                <label className="text-[11px] font-bold text-[var(--app-text-muted)] block mb-1">
                  Nome da Equipe *
                </label>
                <input
                  type="text"
                  required
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Ex: Turma de Algoritmos & IA"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] focus:border-emerald-500 outline-none text-[var(--app-text)]"
                />
              </div>

              {/* Tag da Equipe */}
              <div>
                <label className="text-[11px] font-bold text-[var(--app-text-muted)] block mb-1">
                  Tag do Grupo (até 5 letras)
                </label>
                <input
                  type="text"
                  maxLength={5}
                  value={newGroupTag}
                  onChange={(e) => setNewGroupTag(e.target.value.toUpperCase())}
                  placeholder="Ex: ALGO"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] focus:border-emerald-500 outline-none text-[var(--app-text)] font-mono uppercase"
                />
              </div>

              {/* Descrição */}
              <div>
                <label className="text-[11px] font-bold text-[var(--app-text-muted)] block mb-1">
                  Objetivo / Descrição
                </label>
                <textarea
                  rows={2}
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                  placeholder="Compartilhamento de resumos, materiais e dúvidas."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] focus:border-emerald-500 outline-none text-[var(--app-text)] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateGroupModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-[var(--app-text-muted)] hover:bg-[var(--app-card-secondary)] transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newGroupName.trim()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-md cursor-pointer disabled:opacity-50"
                >
                  Criar e Abrir Chat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox / Visualizador de Imagem em Tela Cheia */}
      {previewMediaUrl && (
        <div
          className="fixed inset-0 z-[100001] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setPreviewMediaUrl(null)}
        >
          <img
            src={previewMediaUrl}
            alt="Mídia"
            className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};

export default ChatCenterModal;
