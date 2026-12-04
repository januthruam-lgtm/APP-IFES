import React, { useState, useEffect, useCallback, useRef } from "react";
import { Sidebar, TabId } from "./components/Sidebar";
import { AppShell } from "./components/ui/AppShell";
import { ScreenErrorBoundary } from "./components/ui/ScreenErrorBoundary";
import { CanonicalTabId } from "./components/ui/TabBar";
import { InicioTab } from "./components/tabs/canonical/InicioTab";
import { EstudarTab } from "./components/tabs/canonical/EstudarTab";
import { LuminaCanonicalTab } from "./components/tabs/canonical/LuminaCanonicalTab";
import { JogoTab } from "./components/tabs/canonical/JogoTab";
import { PerfilTab } from "./components/tabs/canonical/PerfilTab";
import { ColecaoCanonicalTab } from "./components/tabs/canonical/ColecaoCanonicalTab";
import { GamesHub } from "./features/games/components/GamesHub";
import { EventosCanonicalTab } from "./components/tabs/canonical/EventosCanonicalTab";
import { PetCarePage } from "./features/gamificacao/components/PetCarePage";
import { Header } from "./components/Header";
import { AuthModal } from "./components/AuthModal";
import { LessonModal } from "./components/LessonModal";
import { OfflineCacheModal } from "./components/OfflineCacheModal";
import { ProfileSettingsModal } from "./components/ProfileSettingsModal";
import { SettingsModal, SettingsTabId } from "./components/SettingsModal";
import { AccessibilityModal } from "./components/AccessibilityModal";
import PaywallModal from "./components/PaywallModal";
import { NotificationSettingsModal } from "./components/NotificationSettingsModal";
import { DashboardTab } from "./components/tabs/DashboardTab";
import { SocraticTutorTab } from "./components/tabs/SocraticTutorTab";
import { SequenceTrackTab } from "./components/tabs/SequenceTrackTab";
import { PdfGameGeneratorTab } from "./components/tabs/PdfGameGeneratorTab";
import { GuildsBattlesTab } from "./components/tabs/GuildsBattlesTab";
import { IfesAvaTab } from "./components/tabs/IfesAvaTab";
import { StoreTab } from "./components/tabs/StoreTab";
import { LibraryTab } from "./components/tabs/LibraryTab";
import { DictionaryTab } from "./components/tabs/DictionaryTab";
import { CidadeDoConhecimentoTab } from "./components/tabs/CidadeDoConhecimentoTab";
import { ColorThemeTab } from "./components/tabs/ColorThemeTab";
import { TasksTab } from "./components/tabs/TasksTab";
import { AgendaTab } from "./components/tabs/AgendaTab";
import { FlashcardsAnkiTab } from "./components/tabs/FlashcardsAnkiTab";
import { StudyMethodsCentralTab } from "./components/tabs/StudyMethodsCentralTab";
import { StudyRoomVirtualTab } from "./components/tabs/StudyRoomVirtualTab";
import { WhatsAppChatModal } from "./components/chat/WhatsAppChatModal";
import { ChatCenterModal } from "./components/chat/ChatCenterModal";
import { OnlineUsersDrawer } from "./components/users/OnlineUsersDrawer";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { NativeTitleBar } from "./components/NativeTitleBar";
import { NativeAppModal } from "./components/NativeAppModal";
import { SplashScreen } from "./components/SplashScreen";
import { FirstLaunchTutorial } from "./components/FirstLaunchTutorial";
import { AvaConnectModal } from "./components/ava/AvaConnectModal";
import { avaConnectionManager } from "./utils/avaConnectionManager";
import { initializeCapacitorApp } from "./utils/capacitorInit";
import {
  UserProfile,
  TrackModule,
  ThemeId,
  CourseTrack,
  IfesAccountInfo,
  IfesCourse,
  IfesAssignment,
  IfesClassSchedule,
  CustomThemeColors,
  UserPet,
} from "./types";
import { INITIAL_USER, INITIAL_PET, createBlankUser } from "./data/initialData";
import {
  loadSyncedCourses,
  saveSyncedCourses,
  convertIfesCoursesToTracks,
  saveSyncedAssignments,
  saveSyncedSchedules,
  clearAllSyncedAcademicData,
  purgeAnyFictitiousCourses,
} from "./utils/courseSync";
import { speakText, stopSpeaking } from "./utils/speech";
import { renameUserPet } from "./features/gamificacao/petService";
import {
  seedDefaultOfflineCache,
  cacheStudyTracks,
  saveOfflineModuleProgress,
  clearOfflineCache,
  deleteTrackFromIndexedDB,
} from "./utils/indexedDB";
import { excludeCourse } from "./utils/courseTombstones";
import { loadSavedTheme, applyThemeToDOM, aplicarTema, alternarTema, getTemaAtual, TemaTipo } from "./utils/themeManager";
import { changeAppLanguage } from "./i18n";
import { saveUserProfileToFirestore, auth } from "./lib/firebase";
import { desconectarUsuario, monitorarEstadoAutenticacao } from "./services/authService";
import { getEffectiveUserId, isRealUserIdentity } from "./utils/userUtils";
import {
  resolveCloudAccount,
  resolveOrCreateCanonicalUid,
  saveFullCloudAccount,
  subscribeCloudAccount,
  mergeProfilesPreservingProgress,
  readCurrentAppSyncExtras,
  ResolvedCloudAccount,
  AppCloudSyncExtras,
} from "./services/accountCloudService";
import { sanitizeUserStreak, getSaoPauloDateString } from "./utils/streakCalculator";
import { CardConfirmacaoIfes } from "./features/instituicao/components/CardConfirmacaoIfes";
import { precisaConfirmarInstituicao } from "./features/instituicao/services/migracaoIfes";
import { OnboardingInstituicaoFlow } from "./features/instituicao/components/OnboardingInstituicaoFlow";
import { FEATURES } from "./config/features";
import { calculateLevelFromXp } from "./features/progression/levelSystem";
import { addEventPoints } from "./features/events/services/eventService";
import { movimentarMoedas, OrigemLancamento } from "./features/economia/services/extratoService";
import { registrarGastoElegivel } from "./features/economia/services/fidelidadeService";
import { contarNaoLidas } from "./features/notificacoes/services/notificacoesService";
import { installDesktopScrollEnhancer } from "./utils/desktopScrollEnhancer";

export default function App() {
  // Theme state with Paper & Focus default
  const [currentTheme, setCurrentTheme] = useState<CustomThemeColors>(() => loadSavedTheme());
  const [themeMode, setThemeMode] = useState<TemaTipo>(() => getTemaAtual());

  const handleToggleTheme = () => {
    const next = alternarTema();
    setThemeMode(next);
    setCurrentTheme(loadSavedTheme());
  };

  useEffect(() => {
    applyThemeToDOM(currentTheme);
  }, [currentTheme]);

  // Habilita rolagem horizontal automática com roda do mouse em menus no desktop
  useEffect(() => {
    return installDesktopScrollEnhancer();
  }, []);

  // Purge any fictitious/mock courses immediately on mount so only real IFES data exists
  useEffect(() => {
    const { courses: realCourses } = purgeAnyFictitiousCourses();
    setIfesCourses(realCourses);
    const tracks = convertIfesCoursesToTracks(realCourses);
    setCourses(tracks);
    if (tracks.length > 0) {
      setCurrentCourse((prev) => (prev.id === "empty-course" ? tracks[0] : prev));
    }
  }, []);

  const [user, setUser] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem("brain_studio_user_v3");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!parsed.maxEnergy) {
          parsed.maxEnergy = 50;
        }
        // Se a conta AVA não estiver marcada como conectada mas temos dados do AVA salvos, restaura automaticamente
        if (!parsed.ifesAccount?.connected) {
          const avaStatusStr = localStorage.getItem("brain_studio_ava_status_v2");
          if (avaStatusStr) {
            try {
              const statusObj = JSON.parse(avaStatusStr);
              if (statusObj && statusObj.isConnected) {
                parsed.ifesAccount = {
                  connected: true,
                  username: statusObj.username,
                  fullname: statusObj.fullname || parsed.name,
                  campusUrl: statusObj.campusUrl,
                  campusName: statusObj.campusName,
                  matricula: statusObj.matricula || statusObj.username,
                  lastSync: statusObj.lastSync || "Sincronizado",
                  token: "restored_session_token",
                };
              }
            } catch {}
          }
        }
        return parsed;
      }

      // Se não houver perfil salvo mas existirem credenciais salvas do AVA IFES
      const savedCredsStr = localStorage.getItem("brain_studio_moodle_creds_v2");
      if (savedCredsStr) {
        try {
          const credsObj = JSON.parse(savedCredsStr);
          if (credsObj && credsObj.username) {
            const newUser = createBlankUser(credsObj.username, `${credsObj.username}@ifes.edu.br`);
            newUser.ifesAccount = {
              connected: true,
              username: credsObj.username,
              fullname: credsObj.username,
              campusUrl: credsObj.campusUrl,
              campusName: credsObj.campusName,
              matricula: credsObj.username,
              lastSync: "Sincronizado",
              token: "restored_session_token",
            };
            return newUser;
          }
        } catch {}
      }
    } catch (e) {
      console.warn(e);
    }
    return createBlankUser();
  });

  // Synced IFES Courses (from localStorage / Moodle profile)
  const [ifesCourses, setIfesCourses] = useState<IfesCourse[]>(() => {
    try {
      return loadSyncedCourses();
    } catch {
      return [];
    }
  });

  // Dynamic CourseTracks derived directly from user's synced IFES subjects
  const [courses, setCourses] = useState<CourseTrack[]>(() => {
    try {
      const synced = loadSyncedCourses();
      return convertIfesCoursesToTracks(synced);
    } catch {
      return [];
    }
  });

  const [currentCourse, setCurrentCourse] = useState<CourseTrack>(() => {
    try {
      const initialTracks = convertIfesCoursesToTracks(loadSyncedCourses());
      if (initialTracks.length > 0) {
        const found = initialTracks.find((c) => c.id === user?.selectedCourseId);
        if (found) return found;
        return initialTracks[0];
      }
    } catch (e) {
      console.warn(e);
    }
    return {
      id: "empty-course",
      name: "Nenhuma matéria",
      title: "Nenhuma matéria selecionada",
      icon: "📚",
      category: "Geral",
      description: "Conecte sua matrícula IFES para sincronizar suas matérias.",
      color: "#5D5CDE",
      accentBg: "rgba(93, 92, 222, 0.15)",
      tags: [],
      modules: [],
    };
  });

  const [modules, setModules] = useState<TrackModule[]>(() => {
    return currentCourse.modules && currentCourse.modules.length > 0
      ? currentCourse.modules
      : [];
  });

  const [currentTab, setCurrentTab] = useState<TabId>("dashboard");
  const [canonicalTab, setCanonicalTab] = useState<CanonicalTabId>("inicio");
  const [canonicalSubView, setCanonicalSubView] = useState<string | undefined>(undefined);
  const [gameInitialCourse, setGameInitialCourse] = useState<string | undefined>(undefined);
  const [gameInitialTopic, setGameInitialTopic] = useState<string | undefined>(undefined);
  const [modoFoco, setModoFoco] = useState<boolean>(() => {
    try {
      return localStorage.getItem("brain_studio_modo_foco") === "true";
    } catch {
      return false;
    }
  });

  const handlePracticeCourseInGames = useCallback((courseName: string, topic?: string) => {
    setGameInitialCourse(courseName);
    setGameInitialTopic(topic);
    setCanonicalTab("games");
    setCanonicalSubView(undefined);
  }, []);

  const handleToggleModoFoco = (ativo: boolean) => {
    setModoFoco(ativo);
    try {
      localStorage.setItem("brain_studio_modo_foco", String(ativo));
    } catch {}
    if (!isCloudHydratingRef.current && isRealUserIdentity(userRef.current)) {
      saveFullCloudAccount(userRef.current, {
        ...readCurrentAppSyncExtras(),
        modoFoco: ativo,
      })
        .then((res) => {
          if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
        })
        .catch(() => {});
    }
  };

  const handleNavigate = useCallback((target: string, subView?: string) => {
    const cleanTarget = (target || "inicio").toLowerCase();

    if (cleanTarget === "inicio" || cleanTarget === "dashboard") {
      setCanonicalTab("inicio");
      setCanonicalSubView(subView);
      setCurrentTab("dashboard");
    } else if (cleanTarget === "lumina") {
      setCanonicalTab("lumina");
      setCanonicalSubView(subView);
      setCurrentTab("lumina");
    } else if (cleanTarget === "simulados") {
      setCanonicalTab("games");
      setCanonicalSubView("quiz_battle");
      setCurrentTab("games");
    } else if (
      [
        "estudar",
        "sequence",
        "tasks",
        "tarefas",
        "agenda",
        "flashcards",
        "study_methods",
        "metodos",
        "library",
        "biblioteca",
        "dictionary",
        "dicionario",
        "study_room",
        "sala_virtual",
        "sala-virtual",
        "ifes",
        "ava",
        "materias",
        "disciplinas",
        "atividades",
        "avaliacoes",
        "desempenho",
        "excluidos",
      ].includes(cleanTarget)
    ) {
      const subMap: Record<string, string | undefined> = {
        estudar: subView,
        sequence: "materias",
        disciplinas: "materias",
        materias: "materias",
        tasks: "tarefas",
        tarefas: "tarefas",
        study_methods: "metodos",
        metodos: "metodos",
        library: "biblioteca",
        biblioteca: "biblioteca",
        dictionary: "dicionario",
        dicionario: "dicionario",
        study_room: "sala_virtual",
        "sala-virtual": "sala_virtual",
        sala_virtual: "sala_virtual",
        ava: "ifes",
        ifes: "ifes",
      };
      setCanonicalTab("estudar");
      setCanonicalSubView(subMap[cleanTarget] ?? cleanTarget);
      setCurrentTab(cleanTarget === "estudar" ? "sequence" : (cleanTarget as TabId));
    } else if (
      cleanTarget === "pet" ||
      cleanTarget === "mascote" ||
      ((cleanTarget === "games" || cleanTarget === "jogo" || cleanTarget === "minigames") &&
        (subView === "pet" || subView === "mascote"))
    ) {
      setCanonicalTab("pet");
      setCanonicalSubView(subView === "pet" || subView === "mascote" ? undefined : subView);
      setCurrentTab("games");
    } else if (cleanTarget === "teams" || cleanTarget === "equipes") {
      setCanonicalTab("games");
      setCanonicalSubView("equipes");
      setCurrentTab("games");
    } else if (cleanTarget === "games" || cleanTarget === "jogo" || cleanTarget === "minigames") {
      setCanonicalTab("games");
      setCanonicalSubView(subView);
      setCurrentTab("games");
    } else if (cleanTarget === "cidades" || cleanTarget === "cidade" || cleanTarget === "construcoes") {
      setCanonicalTab("cidades");
      setCanonicalSubView(cleanTarget === "construcoes" ? "construcoes" : subView);
      setCurrentTab("cidade");
    } else if (cleanTarget === "eventos" || cleanTarget === "live" || cleanTarget === "torneios" || cleanTarget === "temporada") {
      setCanonicalTab("eventos");
      setCanonicalSubView(cleanTarget === "eventos" ? subView : cleanTarget);
      setCurrentTab("games");
    } else if (cleanTarget === "colecao" || cleanTarget === "album" || cleanTarget === "trocas" || cleanTarget === "baus" || cleanTarget === "cartas") {
      setCanonicalTab("colecao");
      setCanonicalSubView(
        cleanTarget === "trocas" || cleanTarget === "baus" || cleanTarget === "album"
          ? cleanTarget
          : subView
      );
      setCurrentTab("store");
    } else if (
      [
        "perfil",
        "settings",
        "config",
        "configuracoes",
        "carteira",
        "extrato",
        "loja",
        "store",
        "fidelidade",
        "conta",
        "acessibilidade",
        "notificacoes",
        "instituicao",
        "planos",
        "privacidade",
        "ajuda",
        "sobre",
      ].includes(cleanTarget)
    ) {
      const perfilSubMap: Record<string, string | undefined> = {
        perfil: subView,
        carteira: "extrato",
        extrato: "extrato",
        store: "loja",
        loja: "loja",
        settings: "config",
        configuracoes: "config",
        ajuda: "sobre",
      };
      setCanonicalTab("perfil");
      setCanonicalSubView(perfilSubMap[cleanTarget] ?? cleanTarget);
      setCurrentTab("settings");
    } else {
      setCanonicalTab("inicio");
      setCanonicalSubView(undefined);
      setCurrentTab("dashboard");
    }
    stopSpeaking();
  }, []);

  const handleNavigateRoute = useCallback(
    (route: string) => {
      const parts = (route || "/inicio").replace(/^\//, "").split("/").filter(Boolean);
      const root = (parts[0] || "inicio").toLowerCase();
      const seg1 = parts[1]?.toLowerCase();
      const seg2 = parts[2]?.toLowerCase();

      if (root === "inicio") {
        handleNavigate("inicio", seg1);
      } else if (root === "lumina") {
        handleNavigate("lumina");
      } else if (root === "pet") {
        handleNavigate("pet", seg1);
      } else if (root === "cidades") {
        handleNavigate("cidades", seg1);
      } else if (root === "estudar") {
        const subMap: Record<string, string> = {
          disciplinas: "materias",
          "sala-virtual": "sala_virtual",
          ava: "ifes",
          sistemas: "ifes",
          cursos: "materias",
          "quiz-arquivo": "metodos",
        };
        handleNavigate("estudar", seg1 ? (subMap[seg1] || seg1) : undefined);
      } else if (root === "games" || root === "jogo") {
        if (seg1 === "loja") handleNavigate("perfil", "loja");
        else if (seg1 === "fidelidade") handleNavigate("perfil", "fidelidade");
        else if (seg1 === "carteira") handleNavigate("perfil", "extrato");
        else if (seg1 === "vilas") handleNavigate("cidades");
        else handleNavigate("games", seg1);
      } else if (root === "eventos") {
        handleNavigate("eventos", seg1);
      } else if (root === "colecao") {
        handleNavigate("colecao", seg1);
      } else if (root === "perfil") {
        if (seg2 === "acessibilidade" || seg1 === "acessibilidade") {
          handleNavigate("perfil", "acessibilidade");
        } else if (seg1 === "configuracoes") {
          handleNavigate("perfil", "config");
        } else if (seg1 === "ajuda") {
          handleNavigate("perfil", "sobre");
        } else {
          handleNavigate("perfil", seg1);
        }
      } else {
        handleNavigate(root, seg1);
      }
    },
    [handleNavigate]
  );
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(() => {
    try {
      const isLoggedIn = localStorage.getItem("brain_studio_is_logged_in") === "true";
      const savedUser = localStorage.getItem("brain_studio_user_v3");
      const savedCreds = localStorage.getItem("brain_studio_moodle_creds_v2");
      const avaStatus = localStorage.getItem("brain_studio_ava_status_v2");
      const tutorialCompleted = localStorage.getItem("brain_studio_tutorial_completed") === "true";

      // Se qualquer um desses dados existir, o primeiro acesso já ocorreu e o app abre pronto!
      if (isLoggedIn || savedUser || savedCreds || avaStatus || tutorialCompleted) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  });
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId>("idioma");
  const [isAccessibilityOpen, setIsAccessibilityOpen] = useState(false);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [activeLessonModule, setActiveLessonModule] = useState<TrackModule | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOfflineModalOpen, setIsOfflineModalOpen] = useState(false);
  const [isNativeAppModalOpen, setIsNativeAppModalOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [selectedDeckForGames, setSelectedDeckForGames] = useState<string | null>(null);
  const [isOnlineUsersOpen, setIsOnlineUsersOpen] = useState(false);
  const [isChatCenterOpen, setIsChatCenterOpen] = useState(false);
  const [chatCenterInitialTarget, setChatCenterInitialTarget] = useState<{
    type: "direct" | "group";
    targetId: string;
    targetName?: string;
    targetAvatar?: string;
  } | null>(null);
  const [activeChatTargetUser, setActiveChatTargetUser] = useState<{
    id: string;
    name: string;
    avatar?: string;
    campus?: string;
    isOnline?: boolean;
  } | null>(null);
  const [onlineCount, setOnlineCount] = useState(1);
  const [isAvaConnectOpen, setIsAvaConnectOpen] = useState(false);
  const userUid = getEffectiveUserId(user);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState(() => contarNaoLidas(userUid));

  const isCloudHydratingRef = useRef(false);
  const lastCloudSyncTsRef = useRef(0);
  const userRef = useRef<UserProfile>(user);
  const ifesCoursesRef = useRef<IfesCourse[]>(ifesCourses);
  const themeModeRef = useRef<TemaTipo>(themeMode);
  const modoFocoRef = useRef<boolean>(modoFoco);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    ifesCoursesRef.current = ifesCourses;
  }, [ifesCourses]);

  useEffect(() => {
    themeModeRef.current = themeMode;
  }, [themeMode]);

  useEffect(() => {
    modoFocoRef.current = modoFoco;
  }, [modoFoco]);

  useEffect(() => {
    const handleNotifs = () => {
      setUnreadNotifsCount(contarNaoLidas(userUid));
    };
    handleNotifs();
    window.addEventListener("brain_studio_notificacoes_updated", handleNotifs);
    return () => {
      window.removeEventListener("brain_studio_notificacoes_updated", handleNotifs);
    };
  }, [userUid]);

  // Poll online count periodically
  useEffect(() => {
    const fetchCount = () => {
      fetch("/api/online-status")
        .then((r) => r.json())
        .then((data) => {
          if (data && typeof data.onlineCount === "number") {
            setOnlineCount(Math.max(1, data.onlineCount));
          }
        })
        .catch(() => {});
    };
    fetchCount();
    const interval = setInterval(fetchCount, 10000);
    return () => clearInterval(interval);
  }, []);

  // Native Android Capacitor Lifecycle & Hardware Back Button Handler
  useEffect(() => {
    initializeCapacitorApp({
      onBackButtonPressed: () => {
        if (isNativeAppModalOpen) {
          setIsNativeAppModalOpen(false);
          return true;
        }
        if (isProfileSettingsOpen) {
          setIsProfileSettingsOpen(false);
          return true;
        }
        if (isNotificationModalOpen) {
          setIsNotificationModalOpen(false);
          return true;
        }
        if (isOfflineModalOpen) {
          setIsOfflineModalOpen(false);
          return true;
        }
        if (isAvaConnectOpen) {
          setIsAvaConnectOpen(false);
          return true;
        }
        if (activeLessonModule) {
          setActiveLessonModule(null);
          return true;
        }
        if (canonicalSubView) {
          setCanonicalSubView(undefined);
          return true;
        }
        if (canonicalTab !== "inicio") {
          setCanonicalTab("inicio");
          setCurrentTab("dashboard");
          return true;
        }
        return false;
      },
    });
  }, [
    isNativeAppModalOpen,
    isProfileSettingsOpen,
    isNotificationModalOpen,
    isOfflineModalOpen,
    isAvaConnectOpen,
    activeLessonModule,
    currentTab,
  ]);

  const handleOpenChatCenter = useCallback(
    (target?: { type: "direct" | "group"; targetId: string; targetName?: string; targetAvatar?: string }) => {
      setChatCenterInitialTarget(target || null);
      setIsChatCenterOpen(true);
      stopSpeaking();
    },
    [stopSpeaking]
  );

  const handleOpenPrivateChatWithMember = useCallback(
    (member: { id: string; name: string; avatar?: string; campus?: string; isOnline?: boolean }) => {
      handleOpenChatCenter({
        type: "direct",
        targetId: member.id,
        targetName: member.name,
        targetAvatar: member.avatar,
      });
    },
    [handleOpenChatCenter]
  );
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("brain_studio_splash_shown") !== "true";
    } catch {
      return true;
    }
  });
  const [showTutorial, setShowTutorial] = useState<boolean>(() => {
    try {
      return localStorage.getItem("brain_studio_tutorial_completed") !== "true";
    } catch {
      return true;
    }
  });

  const handleTutorialComplete = (chosenPet: UserPet) => {
    try {
      localStorage.setItem("brain_studio_tutorial_completed", "true");
    } catch {}
    let nextUserSnapshot: UserProfile | null = null;
    setUser((prev) => {
      const updated = {
        ...prev,
        pet: chosenPet,
      };
      nextUserSnapshot = updated;
      try {
        localStorage.setItem("brain_studio_user_v3", JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (nextUserSnapshot && isRealUserIdentity(nextUserSnapshot)) {
      saveFullCloudAccount(nextUserSnapshot, {
        ...readCurrentAppSyncExtras(),
        tutorialCompleted: true,
      })
        .then((res) => {
          if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
        })
        .catch(() => {});
    }
    setShowTutorial(false);
    setCurrentTab("dashboard");
  };

  // Initialize IndexedDB Cache on App Launch
  useEffect(() => {
    const initIndexedDB = async () => {
      try {
        if (courses.length > 0) {
          await seedDefaultOfflineCache(courses);
          await cacheStudyTracks(courses);
        }
      } catch (err) {
        console.warn("IndexedDB init error:", err);
      }
    };
    initIndexedDB();
  }, []);

  // Listen to network status online / offline events
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Sync courses whenever updated via CustomEvent or function
  const handleUpdateCourses = useCallback((newIfesCourses: IfesCourse[]) => {
    setIfesCourses(newIfesCourses);
    saveSyncedCourses(newIfesCourses);
    const newTracks = convertIfesCoursesToTracks(newIfesCourses);
    setCourses(newTracks);
    if (newTracks.length > 0) {
      cacheStudyTracks(newTracks).catch(() => {});
    }

    // Keep current course valid
    setCurrentCourse((prev) => {
      const match = newTracks.find(
        (t) => t.id === prev?.id || t.title.toLowerCase() === prev?.title.toLowerCase()
      );
      if (match) {
        setModules(match.modules);
        return match;
      }
      if (newTracks.length > 0) {
        setModules(newTracks[0].modules);
        return newTracks[0];
      }
      return {
        id: "empty-course",
        name: "Nenhuma matéria",
        title: "Nenhuma matéria selecionada",
        icon: "📚",
        category: "Geral",
        description: "Importe suas matérias do AVA IFES.",
        color: "#5D5CDE",
        accentBg: "rgba(93, 92, 222, 0.15)",
        tags: [],
        modules: [],
      };
    });
  }, []);

  // Reset/Clear courses for a clean start
  const handleResetCourses = useCallback(() => {
    saveSyncedCourses([]);
    setIfesCourses([]);
    setCourses([]);
    setCurrentCourse({
      id: "empty-course",
      name: "Nenhuma matéria",
      title: "Nenhuma matéria selecionada",
      icon: "📚",
      category: "Geral",
      description: "Importe suas matérias do AVA IFES.",
      color: "#5D5CDE",
      accentBg: "rgba(93, 92, 222, 0.15)",
      tags: [],
      modules: [],
    });
    setModules([]);
  }, []);

  // Delete a single course universally from everywhere (persistent tombstone)
  const handleDeleteSingleCourse = useCallback((courseId: string) => {
    // 1. Tombstone persistent no Firestore e LocalStorage
    const targetCourse = ifesCourses.find((c) => c.id === courseId || c.shortname === courseId);
    if (targetCourse) {
      const uid = getEffectiveUserId(user);
      excludeCourse(uid, targetCourse).catch(() => {});
    }

    // 2. Apagar do IndexedDB offline
    deleteTrackFromIndexedDB(courseId).catch(() => {});

    // 3. Atualizar estados locais e sincronizados
    setIfesCourses((prevIfes) => {
      const filtered = prevIfes.filter((c) => c.id !== courseId && c.shortname !== courseId);
      saveSyncedCourses(filtered);
      return filtered;
    });
    setCourses((prevCourses) => {
      const filtered = prevCourses.filter((c) => c.id !== courseId);
      if (filtered.length > 0) {
        cacheStudyTracks(filtered).catch(() => {});
      }
      return filtered;
    });
    setCurrentCourse((prev) => {
      if (prev?.id === courseId) {
        const remaining = courses.filter((c) => c.id !== courseId);
        if (remaining.length > 0) {
          setModules(remaining[0].modules || []);
          return remaining[0];
        }
        setModules([]);
        return {
          id: "empty-course",
          name: "Nenhuma matéria",
          title: "Nenhuma matéria selecionada",
          icon: "📚",
          category: "Geral",
          description: "Importe suas matérias do AVA IFES.",
          color: "#5D5CDE",
          accentBg: "rgba(93, 92, 222, 0.15)",
          tags: [],
          modules: [],
        };
      }
      return prev;
    });
  }, [courses, ifesCourses, user]);

  // Listen to global course update events
  useEffect(() => {
    const handleCoursesChanged = (e: any) => {
      if (e.detail && e.detail.courses) {
        handleUpdateCourses(e.detail.courses);
      }
    };
    window.addEventListener("brainstudio:courses-updated", handleCoursesChanged);
    return () => window.removeEventListener("brainstudio:courses-updated", handleCoursesChanged);
  }, [handleUpdateCourses]);

  // Synchronize and calibrate streak based on real calendar days & study activity
  useEffect(() => {
    const todayStr = getSaoPauloDateString();
    setUser((prev) => {
      const accurateStreak = sanitizeUserStreak(prev, todayStr);
      const isToday = prev.lastActiveDate && prev.lastActiveDate.slice(0, 10) === todayStr;

      if (accurateStreak !== prev.streakDays || !isToday) {
        const updated: UserProfile = {
          ...prev,
          streakDays: accurateStreak,
          lastActiveDate: new Date().toISOString(),
        };
        try {
          localStorage.setItem("brain_studio_user_v3", JSON.stringify(updated));
        } catch {}
        return updated;
      }
      return prev;
    });
  }, []);

  // Auto-Regenerate Energy: +1 energy every 5 minutes (max user.maxEnergy)
  useEffect(() => {
    const energyTimer = setInterval(() => {
      setUser((prev) => {
        const maxEnergy = prev.maxEnergy || 50;
        if (prev.energy < maxEnergy) {
          const updated = { ...prev, energy: Math.min(maxEnergy, prev.energy + 1) };
          localStorage.setItem("brain_studio_user_v3", JSON.stringify(updated));
          return updated;
        }
        return prev;
      });
    }, 300000);

    return () => clearInterval(energyTimer);
  }, []);

  // Save user profile state changes ONLY when authenticated with real identity
  useEffect(() => {
    try {
      const isLoggedIn = localStorage.getItem("brain_studio_is_logged_in") === "true";
      if ((isLoggedIn || isRealUserIdentity(user)) && user.email) {
        localStorage.setItem("brain_studio_user_v3", JSON.stringify(user));
      }
    } catch (e) {
      console.warn("Erro ao salvar perfil:", e);
    }
  }, [user]);

  // Save selected course
  const handleSelectCourse = (course: CourseTrack) => {
    setCurrentCourse(course);
    setModules(course.modules);
    setUser((prev) => ({ ...prev, selectedCourseId: course.id }));
  };

  const handleOpenDeckInGames = (deckId: string) => {
    setSelectedDeckForGames(deckId);
    setCurrentTab("games");
  };

  const handleRewardXp = (amount: number) => {
    try {
      addEventPoints(Math.max(5, Math.round(amount * 0.5)), "Atividade Acadêmica");
    } catch {}

    setUser((prev) => {
      const newXp = Math.max(0, prev.xp + amount);
      const { level: newLevel, currentMilestone } = calculateLevelFromXp(newXp);
      const leveledUp = newLevel > (prev.level || 1);
      const bonusCoins = leveledUp ? currentMilestone.coinsReward : 0;

      if (bonusCoins > 0) {
        const currentUserUid = getEffectiveUserId(prev);
        movimentarMoedas(
          currentUserUid,
          bonusCoins,
          "recompensa",
          `level_${newLevel}`,
          undefined,
          `Bônus por alcançar o Nível ${newLevel}`
        ).catch(() => {});
      }

      return {
        ...prev,
        xp: newXp,
        level: newLevel,
        coins: (prev.coins ?? 250) + bonusCoins,
      };
    });
  };

  const handleConsumeCoins = async (
    amount: number,
    origem: OrigemLancamento = "loja",
    descricao?: string,
    refId?: string,
    skipLedger: boolean = false
  ): Promise<boolean> => {
    const cost = Math.max(0, amount);
    const saldoAtual = user.coins ?? 250;

    if (saldoAtual < cost) {
      console.warn("Saldo insuficiente de moedas.");
      return false;
    }

    const novoSaldo = Math.max(0, saldoAtual - cost);

    setUser((prev) => {
      const updated = {
        ...prev,
        coins: novoSaldo,
      };
      try {
        localStorage.setItem("brain_studio_user_v3", JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent("brain_studio_user_updated", { detail: updated }));
      } catch {}
      return updated;
    });

    const effectiveUid = getEffectiveUserId(user);

    if (!skipLedger) {
      try {
        await movimentarMoedas(
          effectiveUid,
          -cost,
          origem,
          refId,
          undefined,
          descricao || `Saída: -${cost} moedas (${origem})`
        );
      } catch (err) {
        console.warn("Aviso ao registrar saída no extrato:", err);
      }
    }

    // Registra gasto elegível no Clube de Fidelidade e credita Cashback no Cofre
    if (cost > 0) {
      try {
        const resFidelidade = await registrarGastoElegivel(effectiveUid, cost, origem, refId);
        if (resFidelidade && resFidelidade.cashbackNoCofre > 0) {
          window.dispatchEvent(
            new CustomEvent("app:show-snackbar", {
              detail: {
                message: `🪙 +${resFidelidade.cashbackNoCofre} ${
                  resFidelidade.cashbackNoCofre === 1 ? "moeda acumulada" : "moedas acumuladas"
                } no Cofre de Retorno (Cashback)!`,
                type: "success",
              },
            })
          );
        }
      } catch (err) {
        console.warn("Aviso ao registrar fidelidade:", err);
      }
    }

    return true;
  };

  const handleRewardCoins = (
    amount: number,
    origem: OrigemLancamento = "ajuste",
    descricao?: string,
    skipLedger: boolean = false
  ) => {
    if (amount < 0) {
      handleConsumeCoins(Math.abs(amount), origem, descricao || `Gasto de ${Math.abs(amount)} moedas`, undefined, skipLedger);
      return;
    }

    try {
      addEventPoints(Math.max(3, Math.round(amount * 0.3)), "Economia de Moedas");
    } catch {}

    const effectiveUid = getEffectiveUserId(user);
    setUser((prev) => {
      const novoSaldo = Math.max(0, (prev.coins ?? 250) + amount);
      const updated = {
        ...prev,
        coins: novoSaldo,
      };
      try {
        localStorage.setItem("brain_studio_user_v3", JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent("brain_studio_user_updated", { detail: updated }));
      } catch {}
      return updated;
    });

    if (!skipLedger) {
      movimentarMoedas(
        effectiveUid,
        amount,
        origem,
        undefined,
        undefined,
        descricao || `Recompensa de +${amount} moedas`
      ).catch(() => {});
    }
  };

  const handleStudyOnAva = () => {
    if (user.energy < 3) {
      console.warn("⚡ Energia insuficiente! Visite a Loja para comprar uma Poção de Energia (🪙 50).");
      return;
    }
    handleRewardCoins(30, "games", "Estudo Prático no AVA IFES");
    setUser((prev) => {
      const newXp = prev.xp + 25;
      const newLevel = Math.floor(newXp / 500) + 1;
      const newEnergy = Math.max(0, prev.energy - 3);
      return {
        ...prev,
        xp: newXp,
        level: newLevel,
        energy: newEnergy,
      };
    });
  };

  const handleUnlockCard = (cardName: string) => {
    setUser((prev) => {
      const currentCards = prev.unlockedCards || ["🦊 Foxy Cientista"];
      if (currentCards.includes(cardName)) {
        return prev;
      }
      return {
        ...prev,
        unlockedCards: [...currentCards, cardName],
      };
    });
  };

  const handleConsumeEnergy = (amount: number = 1): boolean => {
    if (user.energy < amount) {
      console.warn("Você não possui energias suficientes! Recarregue na Loja ou peça doação na sua Equipe.");
      return false;
    }
    setUser((prev) => ({ ...prev, energy: Math.max(0, prev.energy - amount) }));
    return true;
  };

  const handleAddEnergy = (amount: number) => {
    setUser((prev) => ({
      ...prev,
      energy: Math.min(prev.maxEnergy || 50, prev.energy + amount),
    }));
  };

  const handlePermanentEnergyUpgrade = (amount: number, cost: number) => {
    const preco = Math.max(0, cost);
    if ((user.coins ?? 250) < preco) {
      console.warn("Moedas insuficientes para expansão permanente de bateria!");
      return;
    }
    handleConsumeCoins(preco, "loja", "Upgrade permanente de bateria (+5)", "bateria_max");
    setUser((prev) => {
      const currentMax = prev.maxEnergy || 50;
      const newMax = currentMax + amount;
      return {
        ...prev,
        maxEnergy: newMax,
        energy: newMax, // Instant full refill
      };
    });
  };

  const handleUpdatePet = (newPet: UserPet) => {
    let nextSnapshot: UserProfile | null = null;
    setUser((prev) => {
      const updated = {
        ...prev,
        pet: newPet,
      };
      nextSnapshot = updated;
      try {
        localStorage.setItem("brain_studio_user_v3", JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent("brain_studio_user_updated", { detail: updated }));
        window.dispatchEvent(new CustomEvent("pet_updated", { detail: newPet }));
      } catch {}
      return updated;
    });

    const effectiveUid = getEffectiveUserId(nextSnapshot || user);
    if (effectiveUid && effectiveUid !== "local_user" && newPet.name) {
      renameUserPet(effectiveUid, newPet.name).catch((err) => {
        console.warn("[App] Aviso ao salvar nome do pet no Firestore:", err);
      });
      saveFullCloudAccount(nextSnapshot || { ...user, pet: newPet }, readCurrentAppSyncExtras())
        .then((res) => {
          if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
        })
        .catch((err) => {
          console.warn("[App] Aviso ao salvar perfil com pet no Firestore:", err);
        });
    }
  };

  const handleCompleteLesson = (moduleId: number) => {
    setModules((prev) =>
      prev.map((mod) => (mod.id === moduleId ? { ...mod, status: "completed" } : mod))
    );

    saveOfflineModuleProgress(moduleId, 100, currentCourse.title);

    const currentIndex = modules.findIndex((m) => m.id === moduleId);
    if (currentIndex !== -1 && currentIndex + 1 < modules.length) {
      setModules((prev) =>
        prev.map((mod, idx) => (idx === currentIndex + 1 ? { ...mod, status: "active" } : mod))
      );
      saveOfflineModuleProgress(modules[currentIndex + 1].id, 50, currentCourse.title);
    }
  };

  const handleBuyBadge = (badgeId: string, price: number) => {
    const preco = Math.max(0, price);
    if ((user.coins ?? 250) < preco) {
      console.warn("Moedas insuficientes para desbloquear este distintivo!");
      return;
    }
    handleConsumeCoins(preco, "cosmetico", `Distintivo da Loja: ${badgeId}`, badgeId);
    setUser((prev) => ({
      ...prev,
      unlockedBadges: [...(prev.unlockedBadges || []), badgeId],
      equippedBadge: badgeId,
    }));
  };

  const handleEquipBadge = (badgeId: string) => {
    setUser((prev) => ({ ...prev, equippedBadge: badgeId }));
  };

  const handleUpdateUserTeam = (teamId: string | null) => {
    setUser((prev) => ({ ...prev, teamId }));
  };

  const applyCloudHydration = useCallback(
    (
      resolved: {
        canonicalUid: string;
        profile: Partial<UserProfile>;
        appSync?: AppCloudSyncExtras;
        updatedAt?: number;
      },
      localFallback?: Partial<UserProfile>
    ): UserProfile => {
      isCloudHydratingRef.current = true;

      const merged = mergeProfilesPreservingProgress(
        resolved.profile,
        localFallback || {},
        resolved.canonicalUid
      );

      // Se a nuvem apagou explicitamente o avatar (string vazia), respeita ou mantém o fallback se indefinido
      if (resolved.profile.avatar === "") {
        merged.avatar = undefined;
      }

      if (resolved.updatedAt && resolved.updatedAt > lastCloudSyncTsRef.current) {
        lastCloudSyncTsRef.current = resolved.updatedAt;
      }

      setUser(merged);
      try {
        localStorage.setItem("brain_studio_user_v3", JSON.stringify(merged));
        if (isRealUserIdentity(merged)) {
          localStorage.setItem("brain_studio_is_logged_in", "true");
        }
        if (merged.ifesAccount?.connected) {
          localStorage.setItem(
            "brain_studio_ava_status_v2",
            JSON.stringify({
              isConnected: true,
              username: merged.ifesAccount.username,
              fullname: merged.ifesAccount.fullname || merged.name,
              matricula: merged.ifesAccount.matricula || merged.ifesAccount.username,
              campusUrl: merged.ifesAccount.campusUrl,
              campusName: merged.ifesAccount.campusName,
              lastSync: merged.ifesAccount.lastSync || "Sincronizado",
            })
          );
        }
      } catch {}

      const appSync = resolved.appSync;
      if (appSync) {
        if (appSync.themeMode === "claro" || appSync.themeMode === "escuro") {
          aplicarTema(appSync.themeMode, { silent: true });
          setThemeMode(appSync.themeMode);
          setCurrentTheme(loadSavedTheme());
        }
        if (appSync.language) {
          changeAppLanguage(appSync.language, { silent: true }).catch(() => {});
        }
        if (typeof appSync.modoFoco === "boolean") {
          setModoFoco(appSync.modoFoco);
          try {
            localStorage.setItem("brain_studio_modo_foco", String(appSync.modoFoco));
          } catch {}
        }
        if (appSync.tutorialCompleted === true || Boolean(merged.pet?.name)) {
          try {
            localStorage.setItem("brain_studio_tutorial_completed", "true");
          } catch {}
          setShowTutorial(false);
        }
        if (appSync.accessibility && typeof appSync.accessibility === "object") {
          try {
            localStorage.setItem(
              "brain_studio_accessibility_v1",
              JSON.stringify(appSync.accessibility)
            );
            window.dispatchEvent(
              new CustomEvent("brainstudio:accessibility-hydrate", {
                detail: { accessibility: appSync.accessibility },
              })
            );
          } catch {}
        }
        if (Array.isArray(appSync.ifesCourses) && appSync.ifesCourses.length > 0) {
          saveSyncedCourses(appSync.ifesCourses);
          setIfesCourses(appSync.ifesCourses);
          const tracks = convertIfesCoursesToTracks(appSync.ifesCourses);
          setCourses(tracks);
          if (tracks.length > 0) {
            setCurrentCourse((prev) => {
              const match = tracks.find((t) => t.id === (merged.selectedCourseId || prev?.id));
              const chosen = match || tracks[0];
              setModules(chosen.modules || []);
              return chosen;
            });
          }
        }
        if (Array.isArray(appSync.ifesAssignments) && appSync.ifesAssignments.length > 0) {
          saveSyncedAssignments(appSync.ifesAssignments);
        }
        if (Array.isArray(appSync.ifesSchedules) && appSync.ifesSchedules.length > 0) {
          saveSyncedSchedules(appSync.ifesSchedules);
        }
        if (Array.isArray(appSync.tasks)) {
          try {
            localStorage.setItem("brain_studio_tasks_v3", JSON.stringify(appSync.tasks));
            window.dispatchEvent(
              new CustomEvent("brainstudio:tasks-hydrate", { detail: { tasks: appSync.tasks } })
            );
          } catch {}
        }
      } else if (merged.pet?.name) {
        try {
          localStorage.setItem("brain_studio_tutorial_completed", "true");
        } catch {}
        setShowTutorial(false);
      }

      setTimeout(() => {
        isCloudHydratingRef.current = false;
      }, 200);

      return merged;
    },
    []
  );

  const handleLogin = async (
    email: string,
    name?: string,
    ifesAccount?: IfesAccountInfo,
    avatar?: string,
    preResolvedCloud?: ResolvedCloudAccount | null
  ) => {
    isCloudHydratingRef.current = true;
    try {
      const cleanEmail = (email || "").trim();
      const matriculaHint = (ifesAccount?.matricula || ifesAccount?.username || "").trim();
      const authUid = auth.currentUser?.uid;

      const resolved =
        preResolvedCloud ||
        (await resolveCloudAccount({
          authUid,
          email: cleanEmail,
          matricula: matriculaHint,
        }));

      const canonicalUid =
        resolved?.canonicalUid ||
        (await resolveOrCreateCanonicalUid({
          authUid,
          email: cleanEmail,
          matricula: matriculaHint,
        }));

      const incomingCandidate: Partial<UserProfile> = {
        id: canonicalUid,
        uid: canonicalUid,
        canonicalUid,
        linkedAuthUids: Array.from(
          new Set([
            ...(resolved?.profile.linkedAuthUids || []),
            ...(authUid ? [authUid] : []),
          ])
        ),
        email: cleanEmail || resolved?.profile.email || ifesAccount?.email || "",
        name:
          name?.trim() ||
          resolved?.profile.name ||
          ifesAccount?.fullname ||
          (cleanEmail ? cleanEmail.split("@")[0] : "Estudante"),
        avatar: avatar || resolved?.profile.avatar || undefined,
        ifesAccount: ifesAccount
          ? {
              ...(resolved?.profile.ifesAccount || {}),
              ...ifesAccount,
              email: cleanEmail || ifesAccount.email || resolved?.profile.email || "",
            }
          : resolved?.profile.ifesAccount,
      };

      let finalUser: UserProfile;
      if (resolved?.foundInCloud) {
        finalUser = applyCloudHydration(resolved, incomingCandidate);
        const needsSync =
          Boolean(authUid && !resolved.profile.linkedAuthUids?.includes(authUid)) ||
          Boolean(cleanEmail && !resolved.profile.email) ||
          Boolean(ifesAccount?.matricula && !resolved.profile.ifesAccount?.matricula);
        if (needsSync) {
          saveFullCloudAccount(finalUser, resolved.appSync)
            .then((res) => {
              if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
            })
            .catch(() => {});
        }
      } else {
        const baseUser = createBlankUser(
          incomingCandidate.name || "Estudante",
          incomingCandidate.email || ""
        );
        finalUser = {
          ...baseUser,
          ...incomingCandidate,
          id: canonicalUid,
          uid: canonicalUid,
          canonicalUid,
        };
        setUser(finalUser);
        try {
          localStorage.setItem("brain_studio_is_logged_in", "true");
          localStorage.setItem("brain_studio_user_v3", JSON.stringify(finalUser));
        } catch {}
        saveFullCloudAccount(finalUser, readCurrentAppSyncExtras())
          .then((res) => {
            if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
          })
          .catch(() => {});
      }

      setIsAuthOpen(false);

      const hasCompletedTutorial =
        resolved?.appSync?.tutorialCompleted === true ||
        Boolean(finalUser.pet?.name) ||
        localStorage.getItem("brain_studio_tutorial_completed") === "true";

      setShowTutorial(!hasCompletedTutorial);

      if (!resolved?.appSync?.ifesCourses || resolved.appSync.ifesCourses.length === 0) {
        const synced = loadSyncedCourses();
        setIfesCourses(synced);
        const tracks = convertIfesCoursesToTracks(synced);
        setCourses(tracks);
        if (tracks.length > 0) {
          setCurrentCourse(tracks[0]);
          setModules(tracks[0].modules || []);
        }
      }
    } finally {
      setTimeout(() => {
        isCloudHydratingRef.current = false;
      }, 250);
    }
  };

  const handleUpdateProfile = (updatedUser: Partial<UserProfile>) => {
    const prevSnapshot = userRef.current;
    const nextMerged: UserProfile = {
      ...prevSnapshot,
      ...updatedUser,
      ifesAccount:
        updatedUser.ifesAccount !== undefined
          ? updatedUser.ifesAccount
          : prevSnapshot.ifesAccount,
    };

    setUser(nextMerged);
    try {
      localStorage.setItem("brain_studio_user_v3", JSON.stringify(nextMerged));
      if (isRealUserIdentity(nextMerged)) {
        localStorage.setItem("brain_studio_is_logged_in", "true");
      }
      window.dispatchEvent(new CustomEvent("brain_studio_user_updated", { detail: nextMerged }));
    } catch {}

    const syncUpdatedAccount = async () => {
      const targetEmail = nextMerged.email || nextMerged.ifesAccount?.email || "";
      const targetMatricula =
        nextMerged.ifesAccount?.matricula || nextMerged.ifesAccount?.username || "";

      if (!targetEmail.trim() && !targetMatricula.trim() && !auth.currentUser?.uid) {
        return;
      }

      const canonicalUid = await resolveOrCreateCanonicalUid({
        authUid: auth.currentUser?.uid,
        email: targetEmail,
        matricula: targetMatricula,
        currentCanonicalUid: nextMerged.canonicalUid || getEffectiveUserId(nextMerged),
      });

      const resolvedOther = await resolveCloudAccount({
        authUid: auth.currentUser?.uid,
        email: targetEmail,
        matricula: targetMatricula,
      });

      let accountToSave: UserProfile = {
        ...nextMerged,
        id: canonicalUid,
        uid: canonicalUid,
        canonicalUid,
      };

      // Se o usuário acabou de vincular e-mail ou matrícula que já tinha progresso salvo em outro doc
      if (
        resolvedOther?.foundInCloud &&
        resolvedOther.canonicalUid !== getEffectiveUserId(prevSnapshot)
      ) {
        accountToSave = mergeProfilesPreservingProgress(
          accountToSave,
          resolvedOther.profile,
          canonicalUid
        );
        applyCloudHydration(
          {
            canonicalUid,
            profile: accountToSave,
            appSync: resolvedOther.appSync,
            updatedAt: Date.now(),
          },
          accountToSave
        );
      } else if (canonicalUid !== getEffectiveUserId(nextMerged)) {
        setUser(accountToSave);
      }

      const res = await saveFullCloudAccount(accountToSave, readCurrentAppSyncExtras());
      if (res?.updatedAt) {
        lastCloudSyncTsRef.current = res.updatedAt;
      }
    };

    syncUpdatedAccount().catch((err) => {
      console.warn("[App] Aviso ao sincronizar edição de perfil:", err);
    });
  };

  const handleUpdateIfesAccount = (ifesAccount: IfesAccountInfo | undefined) => {
    setUser((prev) => {
      const updated: UserProfile = {
        ...prev,
        ifesAccount,
        email: prev.email || ifesAccount?.email || "",
        name: ifesAccount?.fullname ? ifesAccount.fullname : prev.name,
      };
      if (isRealUserIdentity(updated)) {
        saveFullCloudAccount(updated, readCurrentAppSyncExtras())
          .then((res) => {
            if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
          })
          .catch(() => {});
      }
      return updated;
    });
  };

  const handleAvaConnectionSuccess = (account: IfesAccountInfo, connectedCourses: IfesCourse[]) => {
    const validCourses = connectedCourses || [];
    setIfesCourses(validCourses);
    saveSyncedCourses(validCourses);
    const tracks = convertIfesCoursesToTracks(validCourses);
    setCourses(tracks);
    if (tracks.length > 0) {
      setCurrentCourse(tracks[0]);
      setModules(tracks[0].modules || []);
    }

    const prevSnapshot = userRef.current;
    const isPlaceholderName =
      !prevSnapshot.name ||
      prevSnapshot.name === "Estudante" ||
      prevSnapshot.name === "Estudante IFES";
    const nextCandidate: UserProfile = {
      ...prevSnapshot,
      ifesAccount: {
        ...account,
        email: prevSnapshot.email || account.email || "",
      },
      email: prevSnapshot.email || account.email || "",
      name: isPlaceholderName && account.fullname ? account.fullname : prevSnapshot.name,
    };

    setUser(nextCandidate);
    try {
      localStorage.setItem("brain_studio_user_v3", JSON.stringify(nextCandidate));
      localStorage.setItem("brain_studio_is_logged_in", "true");
    } catch {}

    resolveOrCreateCanonicalUid({
      authUid: auth.currentUser?.uid,
      email: nextCandidate.email,
      matricula: account.matricula || account.username,
      currentCanonicalUid: nextCandidate.canonicalUid || getEffectiveUserId(nextCandidate),
    })
      .then(async (canonicalUid) => {
        const finalized: UserProfile = {
          ...nextCandidate,
          id: canonicalUid,
          uid: canonicalUid,
          canonicalUid,
        };
        const res = await saveFullCloudAccount(finalized, {
          ...readCurrentAppSyncExtras(),
          ifesCourses: validCourses,
        });
        if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
      })
      .catch(() => {});
  };

  const handleAvaDisconnect = () => {
    setUser((prev) => {
      const updated: UserProfile = {
        ...prev,
        ifesAccount: {
          connected: false,
          username: prev.ifesAccount?.username || "",
          matricula: prev.ifesAccount?.matricula || "",
          fullname: prev.name,
          campusUrl: "",
          campusName: "",
          lastSync: "",
        },
      };
      try {
        localStorage.setItem("brain_studio_user_v3", JSON.stringify(updated));
      } catch {}
      if (isRealUserIdentity(updated)) {
        saveFullCloudAccount(updated, readCurrentAppSyncExtras())
          .then((res) => {
            if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
          })
          .catch(() => {});
      }
      return updated;
    });
  };

  // Persistência local segura + auto-save debounced na nuvem (associa e-mail e matrícula)
  useEffect(() => {
    if (!user || !isRealUserIdentity(user)) return;

    try {
      localStorage.setItem("brain_studio_user_v3", JSON.stringify(user));
      localStorage.setItem("brain_studio_is_logged_in", "true");
    } catch (err) {
      console.warn("Aviso ao persistir dados do usuário localmente:", err);
    }

    if (isCloudHydratingRef.current) return;

    const timer = setTimeout(() => {
      if (isCloudHydratingRef.current) return;
      saveFullCloudAccount(user, {
        ...readCurrentAppSyncExtras(),
        themeMode,
        modoFoco,
        ifesCourses,
      })
        .then((res) => {
          if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
        })
        .catch((err) => {
          console.warn("Aviso ao salvar conta completa na nuvem:", err);
        });
    }, 800);

    return () => clearTimeout(timer);
  }, [user, ifesCourses, themeMode, modoFoco]);

  // Escuta mudanças de idioma, tema, acessibilidade e tarefas para sincronizar imediatamente na nuvem
  useEffect(() => {
    const flushExtras = (partialExtras?: AppCloudSyncExtras) => {
      if (isCloudHydratingRef.current || !isRealUserIdentity(userRef.current)) return;
      saveFullCloudAccount(userRef.current, {
        ...readCurrentAppSyncExtras(),
        themeMode: themeModeRef.current,
        modoFoco: modoFocoRef.current,
        ifesCourses: ifesCoursesRef.current,
        ...(partialExtras || {}),
      })
        .then((res) => {
          if (res?.updatedAt) lastCloudSyncTsRef.current = res.updatedAt;
        })
        .catch(() => {});
    };

    const onThemeChanged = (ev: Event) => {
      const nextTheme = (ev as CustomEvent)?.detail?.themeMode;
      if (nextTheme === "claro" || nextTheme === "escuro") {
        setThemeMode(nextTheme);
        setCurrentTheme(loadSavedTheme());
        flushExtras({ themeMode: nextTheme });
      }
    };

    const onLanguageChanged = (ev: Event) => {
      const lang = (ev as CustomEvent)?.detail?.language;
      if (lang) flushExtras({ language: lang });
    };

    const onAccessibilityUpdated = (ev: Event) => {
      const a11y = (ev as CustomEvent)?.detail?.accessibility;
      flushExtras(a11y ? { accessibility: a11y } : undefined);
    };

    const onTasksUpdated = (ev: Event) => {
      const tasks = (ev as CustomEvent)?.detail?.tasks;
      flushExtras(Array.isArray(tasks) ? { tasks } : undefined);
    };

    window.addEventListener("brainstudio:theme-changed", onThemeChanged);
    window.addEventListener("brainstudio:language-changed", onLanguageChanged);
    window.addEventListener("brainstudio:accessibility-updated", onAccessibilityUpdated);
    window.addEventListener("brainstudio:tasks-updated", onTasksUpdated);

    return () => {
      window.removeEventListener("brainstudio:theme-changed", onThemeChanged);
      window.removeEventListener("brainstudio:language-changed", onLanguageChanged);
      window.removeEventListener("brainstudio:accessibility-updated", onAccessibilityUpdated);
      window.removeEventListener("brainstudio:tasks-updated", onTasksUpdated);
    };
  }, []);

  // Restauração transparente inicial a partir da nuvem Firestore (por authUid, e-mail ou matrícula)
  useEffect(() => {
    let cancelled = false;
    const restoreFromCloud = async () => {
      const current = userRef.current;
      let savedAvaMatricula = "";
      try {
        const rawStatus = localStorage.getItem("brain_studio_ava_status_v2");
        if (rawStatus) {
          const parsed = JSON.parse(rawStatus);
          savedAvaMatricula = parsed?.matricula || parsed?.username || "";
        }
      } catch {}

      const authUid = auth.currentUser?.uid;
      const emailHint = current.email || current.ifesAccount?.email || auth.currentUser?.email || "";
      const matHint =
        current.ifesAccount?.matricula || current.ifesAccount?.username || savedAvaMatricula;

      if (!authUid && !emailHint.trim() && !matHint.trim()) {
        return;
      }

      try {
        const resolved = await resolveCloudAccount({
          authUid,
          email: emailHint,
          matricula: matHint,
        });
        if (!cancelled && resolved?.foundInCloud) {
          applyCloudHydration(resolved, current);
        }
      } catch {}
    };
    restoreFromCloud();
    return () => {
      cancelled = true;
    };
  }, [applyCloudHydration]);

  // Monitora alterações de autenticação no Firebase Auth em tempo real
  useEffect(() => {
    const unsubscribe = monitorarEstadoAutenticacao(async (fbUser) => {
      if (fbUser) {
        try {
          const current = userRef.current;
          const resolved = await resolveCloudAccount({
            authUid: fbUser.uid,
            email: fbUser.email,
            matricula: current.ifesAccount?.matricula || current.ifesAccount?.username,
          });
          if (resolved?.foundInCloud) {
            applyCloudHydration(resolved, {
              ...current,
              email: fbUser.email || current.email,
              name: current.name !== "Estudante" ? current.name : fbUser.displayName || current.name,
              avatar: current.avatar || fbUser.photoURL || undefined,
              linkedAuthUids: Array.from(new Set([...(current.linkedAuthUids || []), fbUser.uid])),
            });
          } else {
            setUser((prev) => ({
              ...prev,
              id: prev.canonicalUid || fbUser.uid,
              uid: prev.canonicalUid || fbUser.uid,
              canonicalUid: prev.canonicalUid || fbUser.uid,
              linkedAuthUids: Array.from(new Set([...(prev.linkedAuthUids || []), fbUser.uid])),
              email: fbUser.email || prev.email,
              name: prev.name !== "Estudante" ? prev.name : fbUser.displayName || prev.name,
              avatar: prev.avatar || fbUser.photoURL || undefined,
            }));
          }
          setIsAuthOpen(false);
        } catch (e) {
          console.warn("Erro ao ler perfil do Firebase Auth:", e);
        }
      }
    });

    return () => unsubscribe();
  }, [applyCloudHydration]);

  // Escuta alterações em tempo real da conta na nuvem (sincronização instantânea entre dispositivos)
  useEffect(() => {
    const canonicalUid = getEffectiveUserId(user);
    if (!canonicalUid || canonicalUid === "local_user" || isAuthOpen) {
      return;
    }

    const unsubscribe = subscribeCloudAccount(canonicalUid, (remote) => {
      if (isCloudHydratingRef.current) return;
      if (!remote.updatedAt || remote.updatedAt <= lastCloudSyncTsRef.current) return;

      lastCloudSyncTsRef.current = remote.updatedAt;
      applyCloudHydration(
        {
          canonicalUid,
          profile: remote.profile,
          appSync: remote.appSync,
          updatedAt: remote.updatedAt,
        },
        userRef.current
      );
    });

    return () => unsubscribe();
  }, [user.canonicalUid, user.id, user.uid, isAuthOpen, applyCloudHydration]);

  // Reconexão automática transparente com o AVA IFES para manter sessão estável e permanente
  useEffect(() => {
    let isCancelled = false;
    const autoReconnect = async () => {
      try {
        const effectiveUid = getEffectiveUserId(user);
        if (!effectiveUid || effectiveUid === "local_user") return;
        const res = await avaConnectionManager.autoReconnectIfSaved(effectiveUid);
        if (!isCancelled && res.reconnected && res.account) {
          handleAvaConnectionSuccess(res.account, res.courses || []);
        }
      } catch (err) {
        console.warn("Auto-reconexão com AVA IFES:", err);
      }
    };
    autoReconnect();
    return () => {
      isCancelled = true;
    };
  }, [user.canonicalUid, user.id, user.uid, user.email]);

  // Sincronização automática contínua em segundo plano com o AVA IFES
  useEffect(() => {
    const effectiveUid = getEffectiveUserId(user);

    if (user.ifesAccount?.connected && effectiveUid !== "local_user") {
      avaConnectionManager.startAutoSync(
        effectiveUid,
        ({ courses, account }) => {
          if (courses && courses.length > 0) {
            handleUpdateCourses(courses);
          }
          if (account) {
            setUser((prev) => ({
              ...prev,
              ifesAccount: {
                ...prev.ifesAccount,
                ...account,
                lastSync: account.lastSync || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              },
            }));
          }
        },
        60000 // A cada 60s
      );
    } else {
      avaConnectionManager.stopAutoSync();
    }

    const handleAvaAutoSynced = (e: any) => {
      const { courses, account } = e.detail || {};
      if (courses && Array.isArray(courses) && courses.length > 0) {
        handleUpdateCourses(courses);
      }
      if (account) {
        setUser((prev) => ({
          ...prev,
          ifesAccount: {
            ...prev.ifesAccount,
            ...account,
          },
        }));
      }
    };
    window.addEventListener("ava:auto-synced", handleAvaAutoSynced);

    return () => {
      avaConnectionManager.stopAutoSync();
      window.removeEventListener("ava:auto-synced", handleAvaAutoSynced);
    };
  }, [user.ifesAccount?.connected, user.canonicalUid, user.id, user.uid, user.email, handleUpdateCourses]);

  const handleLogout = async () => {
    // 0. Desconecta do Firebase Auth
    try {
      await desconectarUsuario();
    } catch (e) {
      console.warn("Erro ao deslogar do Firebase Auth:", e);
    }

    // 1. Zera e apaga todos os dados do LocalStorage e SessionStorage
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (e) {
      console.warn("Erro ao limpar storage:", e);
    }

    // 2. Limpa o IndexedDB offline completamente
    try {
      await clearOfflineCache();
    } catch (e) {
      console.warn("Erro ao limpar cache offline:", e);
    }

    // 3. Limpa todas as matérias e dados acadêmicos sincronizados
    try {
      clearAllSyncedAcademicData();
    } catch (e) {
      console.warn("Erro ao limpar dados acadêmicos:", e);
    }

    // 4. Zera todos os estados da memória da aplicação
    setUser(createBlankUser());
    setIfesCourses([]);
    setCourses([]);
    setCurrentCourse({
      id: "empty-course",
      name: "Nenhuma matéria",
      title: "Nenhuma matéria selecionada",
      icon: "📚",
      category: "Geral",
      description: "Faça login com sua matrícula IFES para carregar suas matérias.",
      color: "#5D5CDE",
      accentBg: "rgba(93, 92, 222, 0.15)",
      tags: [],
      modules: [],
    });
    setModules([]);
    setCurrentTab("dashboard");
    setIsProfileSettingsOpen(false);
    setIsOfflineModalOpen(false);
    setActiveLessonModule(null);
    setSelectedDeckForGames(null);

    // 5. Exige que a pessoa faça login novamente e zera o tutorial
    setShowTutorial(true);
    setIsAuthOpen(true);
  };

  return (
    <div
      id="app-body"
      className="h-screen h-[100dvh] w-full flex flex-col font-sans overflow-hidden transition-colors duration-300 bg-[var(--app-bg)] text-[var(--app-text)]"
    >
      {/* Authentication Modal */}
      <AuthModal isOpen={isAuthOpen} onLogin={handleLogin} />

      {/* Profile & Matrícula Settings Modal (Fallback direto) */}
      <ProfileSettingsModal
        isOpen={isProfileSettingsOpen}
        onClose={() => setIsProfileSettingsOpen(false)}
        user={user}
        onSaveUser={handleUpdateProfile}
        onResetCourses={handleResetCourses}
        onReopenTutorial={() => {
          setIsProfileSettingsOpen(false);
          setShowTutorial(true);
        }}
      />

      {/* Central de Configurações Geral do App (Idioma, Acessibilidade, Perfil, Notificações, Cache, Planos) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        user={user}
        onSaveUser={handleUpdateProfile}
        onResetCourses={handleResetCourses}
        onReopenTutorial={() => {
          setIsSettingsOpen(false);
          setShowTutorial(true);
        }}
        onOpenAccessibilityDetail={() => {
          setIsSettingsOpen(false);
          setIsAccessibilityOpen(true);
        }}
        onOpenOfflineDetail={() => {
          setIsSettingsOpen(false);
          setIsOfflineModalOpen(true);
        }}
        onOpenNotificationDetail={() => {
          setIsSettingsOpen(false);
          setIsNotificationModalOpen(true);
        }}
        onOpenPaywall={() => {
          setIsSettingsOpen(false);
          setIsPaywallOpen(true);
        }}
        initialTab={settingsInitialTab}
      />

      {/* Painel Especializado de Inclusão e Acessibilidade */}
      <AccessibilityModal
        isOpen={isAccessibilityOpen}
        onClose={() => setIsAccessibilityOpen(false)}
      />

      {/* Modal de Planos e Assinatura Lumina Pro */}
      <PaywallModal
        isOpen={isPaywallOpen}
        onClose={() => setIsPaywallOpen(false)}
        onUnlocked={() => {
          setIsPaywallOpen(false);
        }}
      />

      {/* Strict Notification Settings & Dynamic Lead Time Modal */}
      <NotificationSettingsModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
      />

      {/* Official Native App Center & Standalone Window Modal */}
      <NativeAppModal
        isOpen={isNativeAppModalOpen}
        onClose={() => setIsNativeAppModalOpen(false)}
      />

      {/* Offline IndexedDB Cache Management Modal */}
      <OfflineCacheModal
        isOpen={isOfflineModalOpen}
        onClose={() => setIsOfflineModalOpen(false)}
        isOnline={isOnline}
        courses={courses}
        onSelectTrack={(track) => {
          handleSelectCourse(track);
          setIsOfflineModalOpen(false);
        }}
        onSelectDeck={(deckId) => {
          setIsOfflineModalOpen(false);
          handleOpenDeckInGames(deckId);
        }}
      />

      {/* 5-Tab Canonical Responsive AppShell */}
      <AppShell
        currentTab={canonicalTab}
        onTabChange={(tab) => {
          setCanonicalTab(tab);
          setCanonicalSubView(undefined);
          stopSpeaking();
        }}
        subTitle={canonicalSubView ? `Sub-área: ${canonicalSubView}` : undefined}
        canGoBack={Boolean(canonicalSubView)}
        onBack={() => setCanonicalSubView(undefined)}
        user={user}
        currentTheme={currentTheme}
        modoFoco={modoFoco}
        onToggleModoFoco={handleToggleModoFoco}
        onLogout={handleLogout}
        onOpenNotifications={() => {
          setCanonicalTab("perfil");
          setCanonicalSubView("notificacoes");
        }}
        unreadNotificationsCount={unreadNotifsCount}
        onOpenWallet={() => {
          setCanonicalTab("perfil");
          setCanonicalSubView("extrato");
        }}
        onOpenSettings={() => {
          setCanonicalTab("perfil");
          setCanonicalSubView("config");
        }}
        onOpenAccessibility={() => setIsAccessibilityOpen(true)}
        onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
        onOpenAvaConnect={() => setIsAvaConnectOpen(true)}
        onOpenOnlineUsers={() => setIsOnlineUsersOpen(true)}
        onOpenChatCenter={() => handleOpenChatCenter()}
        onlineCount={onlineCount}
        onOpenOfflineModal={() => setIsOfflineModalOpen(true)}
        onOpenNotificationSettings={() => setIsNotificationModalOpen(true)}
        onRechargeEnergy={() => {
          setCanonicalTab("perfil");
          setCanonicalSubView("loja");
        }}
        onToggleTheme={handleToggleTheme}
        themeMode={themeMode}
        isOnline={isOnline}
        onNavigateToItem={(item) => {
          setCanonicalTab(item.tab);
          setCanonicalSubView(item.subView);
        }}
        onNavigateRoute={handleNavigateRoute}
      >
        {/* Card de Confirmação Rápida de Instituição para Alunos do IFES (Fase 7) */}
        {FEATURES.multiInstituicao && precisaConfirmarInstituicao(user) && (
          <div className="px-4 pt-3 sm:px-6">
            <CardConfirmacaoIfes
              onConfirmado={(perfil) => {
                setUser((prev) => ({
                  ...prev,
                  perfilInstituicao: perfil,
                }));
              }}
              onTrocarInstituicao={() => {
                setCanonicalTab("perfil");
                setCanonicalSubView("instituicao");
              }}
            />
          </div>
        )}

        {canonicalTab === "inicio" && (
          <ScreenErrorBoundary
            screenName="Início"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <InicioTab
              user={user}
              courses={courses}
              currentCourse={currentCourse}
              modules={modules}
              initialSubView={canonicalSubView}
              onNavigate={handleNavigate}
              onOpenActiveLesson={() => {
                const active = modules.find((m) => m.status === "active") || modules[0];
                if (active) {
                  setActiveLessonModule(active);
                }
              }}
              onUpdatePet={handleUpdatePet}
              onRewardXp={handleRewardXp}
            />
          </ScreenErrorBoundary>
        )}

        {canonicalTab === "estudar" && (
          <ScreenErrorBoundary
            screenName="Estudar"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <EstudarTab
              user={user}
              courses={courses}
              modules={modules}
              currentCourse={currentCourse}
              ifesCourses={ifesCourses}
              initialSubView={canonicalSubView}
              onSelectCourse={handleSelectCourse}
              onOpenLesson={(mod) => setActiveLessonModule(mod)}
              onOpenDeck={handleOpenDeckInGames}
              onOpenOfflineModal={() => setIsOfflineModalOpen(true)}
              onResetCourses={handleResetCourses}
              onDeleteCourse={handleDeleteSingleCourse}
              onRewardXp={handleRewardXp}
              onRewardCoins={handleRewardCoins}
              onConsumeEnergy={handleConsumeEnergy}
              onOpenPrivateChatWithMember={handleOpenPrivateChatWithMember}
              onOpenAvaConnect={() => setIsAvaConnectOpen(true)}
              onNavigateToTab={handleNavigate}
              onUpdateIfesAccount={handleUpdateIfesAccount}
              onUpdateCourses={handleUpdateCourses}
              onPracticeCourse={handlePracticeCourseInGames}
            />
          </ScreenErrorBoundary>
        )}

        {canonicalTab === "lumina" && (
          <ScreenErrorBoundary
            screenName="Lumina IA"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <LuminaCanonicalTab
              user={user}
              voiceEnabled={voiceEnabled}
              onToggleVoice={() => setVoiceEnabled((v) => !v)}
              onRewardXp={handleRewardXp}
              courses={courses}
              onNavigateToGames={() => {
                setCanonicalTab("games");
                setCanonicalSubView("quiz_battle");
              }}
            />
          </ScreenErrorBoundary>
        )}

        {(canonicalTab === "games" || (canonicalTab as any) === "jogo") && (
          <ScreenErrorBoundary
            screenName="Games"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <GamesHub
              user={user}
              initialSubView={canonicalSubView}
              initialCourse={gameInitialCourse}
              initialTopic={gameInitialTopic}
              onRewardCoins={handleRewardCoins}
              onRewardXp={handleRewardXp}
              onConsumeEnergy={handleConsumeEnergy}
              onAddEnergy={handleAddEnergy}
              onUpdateUserTeam={handleUpdateUserTeam}
              onOpenPrivateChatWithMember={handleOpenPrivateChatWithMember}
              onNavigateToWallet={() => {
                setCanonicalTab("perfil");
                setCanonicalSubView("extrato");
              }}
              onNavigateToPet={() => {
                setCanonicalTab("pet");
                setCanonicalSubView(undefined);
              }}
            />
          </ScreenErrorBoundary>
        )}

        {canonicalTab === "pet" && (
          <ScreenErrorBoundary
            screenName="Mascote"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <PetCarePage
              user={user}
              initialSubView={canonicalSubView}
              onUpdatePet={handleUpdatePet}
              onConsumeCoins={handleConsumeCoins}
              onRewardXp={handleRewardXp}
              onNavigate={handleNavigate}
            />
          </ScreenErrorBoundary>
        )}

        {canonicalTab === "cidades" && (
          <ScreenErrorBoundary
            screenName="Cidades"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <CidadeDoConhecimentoTab
              user={user}
              subView={canonicalSubView}
              onClearSubView={() => setCanonicalSubView(undefined)}
              onRewardCoins={handleRewardCoins}
              onRewardXp={handleRewardXp}
              onConsumeCoins={handleConsumeCoins}
            />
          </ScreenErrorBoundary>
        )}

        {canonicalTab === "eventos" && (
          <ScreenErrorBoundary
            screenName="Eventos"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <EventosCanonicalTab
              user={user}
              initialSubView={canonicalSubView}
              onRewardCoins={handleRewardCoins}
              onRewardXp={handleRewardXp}
              onNavigateToGames={(sub) => {
                setCanonicalTab("games");
                setCanonicalSubView(sub);
              }}
              onNavigateToCity={() => {
                setCanonicalTab("cidades");
                setCanonicalSubView(undefined);
              }}
              onOpenAlbum={() => {
                setCanonicalTab("colecao");
                setCanonicalSubView("album");
              }}
            />
          </ScreenErrorBoundary>
        )}

        {canonicalTab === "colecao" && (
          <ScreenErrorBoundary
            screenName="Coleção"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <ColecaoCanonicalTab
              user={user}
              initialSubView={
                canonicalSubView === "trocas" || canonicalSubView === "baus"
                  ? canonicalSubView
                  : "album"
              }
              onRewardCoins={handleRewardCoins}
              onRewardXp={handleRewardXp}
              onConsumeCoins={handleConsumeCoins}
              onEquipBadge={handleEquipBadge}
            />
          </ScreenErrorBoundary>
        )}

        {canonicalTab === "perfil" && (
          <ScreenErrorBoundary
            screenName="Perfil"
            onNavigateHome={() => {
              setCanonicalTab("inicio");
              setCanonicalSubView(undefined);
            }}
          >
            <PerfilTab
              user={user}
              initialSubView={canonicalSubView}
              modoFoco={modoFoco}
              currentTheme={currentTheme}
              onToggleModoFoco={handleToggleModoFoco}
              onSaveUser={handleUpdateProfile}
              onLogout={handleLogout}
              onNavigateToTab={(tab, subView) => handleNavigate(tab, subView)}
              onResetCourses={handleResetCourses}
              onReopenTutorial={() => setShowTutorial(true)}
              onOpenPaywall={() => setIsPaywallOpen(true)}
              onOpenOfflineDetail={() => setIsOfflineModalOpen(true)}
              onOpenOnlineUsers={() => setIsOnlineUsersOpen(true)}
              onBuyBadge={handleBuyBadge}
              onEquipBadge={handleEquipBadge}
              onAddEnergy={handleAddEnergy}
              onPermanentEnergyUpgrade={handlePermanentEnergyUpgrade}
              onRewardXp={handleRewardXp}
              onRewardCoins={handleRewardCoins}
              onConsumeCoins={handleConsumeCoins}
              onUpdatePet={handleUpdatePet}
            />
          </ScreenErrorBoundary>
        )}
      </AppShell>

      {/* Interactive Lesson Modal */}
      {activeLessonModule && (
        <LessonModal
          module={activeLessonModule}
          isOpen={!!activeLessonModule}
          onClose={() => setActiveLessonModule(null)}
          onComplete={handleCompleteLesson}
          onRewardXp={handleRewardXp}
          onAskLumina={() => {
            handleNavigate("lumina");
            setActiveLessonModule(null);
          }}
        />
      )}
      {/* Offline Status Indicator */}
      <OfflineIndicator />
      {/* First Launch Mandatory Tutorial & Starter Pet Selection */}
      {!isAuthOpen && (showTutorial || !user.pet) && (
        <FirstLaunchTutorial
          isOpen={!isAuthOpen && (showTutorial || !user.pet)}
          onComplete={handleTutorialComplete}
        />
      )}
      {/* Tela de Abertura (Splash Screen) Brain Studio */}
      {showSplash && (
        <SplashScreen
          videoSrc="/splash.mp4"
          onComplete={() => {
            try {
              sessionStorage.setItem("brain_studio_splash_shown", "true");
            } catch {}
            setShowSplash(false);
          }}
        />
      )}

      {/* Central Completa de Chat & Grupos (Mensagens de Voz, Vídeo, Arquivos e Equipes) */}
      {isChatCenterOpen && (
        <ChatCenterModal
          currentUser={user}
          initialChat={chatCenterInitialTarget}
          onClose={() => {
            setIsChatCenterOpen(false);
            setChatCenterInitialTarget(null);
          }}
        />
      )}

      {/* WhatsApp-Style 1-on-1 Private Chat Modal (Fallback direto) */}
      {activeChatTargetUser && !isChatCenterOpen && (
        <WhatsAppChatModal
          currentUserId={getEffectiveUserId(user)}
          currentUserName={user.name || "Estudante"}
          targetUser={activeChatTargetUser}
          onClose={() => setActiveChatTargetUser(null)}
        />
      )}

      {/* Real Online Users Drawer (Apenas Usuários Reais Conectados) */}
      <OnlineUsersDrawer
        isOpen={isOnlineUsersOpen}
        onClose={() => setIsOnlineUsersOpen(false)}
        currentUser={user}
        onOpenPrivateChat={(target) => {
          setIsOnlineUsersOpen(false);
          handleOpenPrivateChatWithMember(target);
        }}
      />

      {/* Modal de Conexão Estável e Permanente com o AVA IFES */}
      <AvaConnectModal
        isOpen={isAvaConnectOpen}
        onClose={() => setIsAvaConnectOpen(false)}
        user={user}
        onConnectionSuccess={handleAvaConnectionSuccess}
        onDisconnect={handleAvaDisconnect}
      />
    </div>
  );
}
