import React, { useState, useMemo, useEffect } from "react";
import {
  LayoutDashboard,
  BookOpen,
  Gamepad2,
  Building2,
  Trophy,
  Layers,
  Users,
  X,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ListTodo,
  Calendar,
  Timer,
  BookA,
  Library,
  Video,
  Coins,
  Settings,
  Shield,
  Eye,
  Sliders,
  Award,
  Zap,
  Flame,
  Brain,
  History,
  Heart,
  Search,
  Maximize2,
  LogOut,
  GraduationCap,
  Store,
  Wallet,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { CanonicalTabId } from "./TabBar";

export interface AllMenusModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTab: CanonicalTabId;
  onNavigate: (tab: CanonicalTabId, subView?: string) => void;
  userLevel?: number;
  userCoins?: number;
  userEnergy?: number;
  modoFoco: boolean;
  onToggleModoFoco: (ativo: boolean) => void;
  onLogout?: () => void;
}

interface MenuItem {
  id: CanonicalTabId;
  label: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
  subItems?: Array<{
    label: string;
    subView?: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

export const AllMenusModal: React.FC<AllMenusModalProps> = ({
  isOpen,
  onClose,
  currentTab,
  onNavigate,
  userLevel = 1,
  userCoins = 0,
  userEnergy = 50,
  modoFoco,
  onToggleModoFoco,
  onLogout,
}) => {
  const { t } = useTranslation();
  const [termoBusca, setTermoBusca] = useState<string>("");
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    estudar: true,
    cidades: true,
    games: false,
    perfil: false,
  });

  // Fecha no ESC
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleSelect = (tab: CanonicalTabId, subView?: string) => {
    onNavigate(tab, subView);
    onClose();
  };

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const menuGroups: MenuGroup[] = [
    {
      title: "Acadêmico & Aprendizado",
      items: [
        {
          id: "inicio",
          label: "Início",
          badge: "Painel Geral",
          icon: LayoutDashboard,
          description: "Visão geral, streak diário e próximas atividades",
          subItems: [
            { label: "Visão Geral", subView: undefined, icon: LayoutDashboard },
            { label: "Missões Diárias", subView: "missoes", icon: Zap },
            { label: "Próximos Prazos", subView: "atividades", icon: ListTodo },
          ],
        },
        {
          id: "estudar",
          label: "Central Acadêmica IFES",
          badge: "AVA IFES",
          icon: BookOpen,
          description: "Matérias, tarefas, avaliações, Anki e biblioteca",
          subItems: [
            { label: "Minhas Disciplinas", subView: "materias", icon: BookOpen },
            { label: "Atividades & Prazos AVA", subView: "atividades", icon: ListTodo },
            { label: "Avaliações & Notas", subView: "avaliacoes", icon: GraduationCap },
            { label: "Flashcards Anki", subView: "flashcards", icon: Layers },
            { label: "Métodos de Estudo (Pomodoro/Feynman)", subView: "metodos", icon: Timer },
            { label: "Biblioteca Digital", subView: "biblioteca", icon: Library },
            { label: "Dicionário Científico", subView: "dicionario", icon: BookA },
            { label: "Sala de Estudos Virtual", subView: "sala_virtual", icon: Video },
            { label: "Conexão AVA IFES", subView: "ifes", icon: Shield },
          ],
        },
        {
          id: "lumina",
          label: "Lumina Tutora IA",
          badge: "IA Socrática",
          icon: Brain,
          description: "Tire dúvidas conceituais com tutoria personalizada",
          subItems: [
            { label: "Conversar com Lumina", subView: undefined, icon: Brain },
            { label: "Dúvidas Conceituais", subView: "socratico", icon: Sparkles },
          ],
        },
      ],
    },
    {
      title: "Vilas, Games & Comunidade",
      items: [
        {
          id: "cidades",
          label: "Vilas do Conhecimento",
          badge: "Tela Cheia",
          icon: Building2,
          description: "Construa ilhas temáticas com monumentos interativos",
          subItems: [
            { label: "Jogar em Tela Cheia", subView: "fullscreen", icon: Maximize2 },
            { label: "Construções da Vila", subView: "construcoes", icon: Sparkles },
            { label: "Monumentos & Estrelas", subView: "monumentos", icon: Trophy },
          ],
        },
        {
          id: "games",
          label: "Arena de Games",
          badge: "Quizzes",
          icon: Gamepad2,
          description: "Quiz Battles, Desafios Mentais e Competições",
          subItems: [
            { label: "Quiz Battle com IA", subView: "quiz_battle", icon: Brain },
            { label: "Jogo da Memória", subView: "memory_cards", icon: Layers },
            { label: "Mestre das Palavras", subView: "word_master", icon: BookA },
            { label: "Corrida Matemática", subView: "math_rush", icon: Timer },
            { label: "Desafio Mental & Lógica", subView: "brain_challenge", icon: Sparkles },
            { label: "Equipes & Batalhas", subView: "equipes", icon: Users },
            { label: "Jornada 100 Níveis", subView: "jornada", icon: Flame },
            { label: "Rankings da Instituição", subView: "rankings", icon: Trophy },
          ],
        },
        {
          id: "pet",
          label: "Mascote 3D",
          badge: "Cuidados",
          icon: Heart,
          description: "Alimente, brinque e evolua seu companheiro de estudos",
          subItems: [
            { label: "Cuidar & Alimentar", subView: "cuidar", icon: Heart },
            { label: "Trocar ou Adotar Mascote", subView: "mascotes", icon: Sparkles },
            { label: "Evolução & Bônus de XP", subView: "evolucao", icon: Award },
          ],
        },
        {
          id: "eventos",
          label: "Eventos ao Vivo & Torneios",
          badge: "Live",
          icon: Trophy,
          description: "Competições relâmpago e temporadas competitivas",
          subItems: [
            { label: "Eventos ao Vivo", subView: "live", icon: Sparkles },
            { label: "Torneios em Destaque", subView: "torneios", icon: Trophy },
            { label: "Temporada IFES", subView: "temporada", icon: Flame },
          ],
        },
        {
          id: "colecao",
          label: "Coleção de Cartas & Baús",
          badge: "Colecionáveis",
          icon: Layers,
          description: "Álbuns de figurinhas, baús de recompensas e trocas",
          subItems: [
            { label: "Álbum de Cartas", subView: "album", icon: Layers },
            { label: "Abrir Baús de Recompensas", subView: "baus", icon: Sparkles },
            { label: "Mercado de Trocas", subView: "trocas", icon: Award },
          ],
        },
      ],
    },
    {
      title: "Conta & Ajustes do Sistema",
      items: [
        {
          id: "perfil",
          label: "Meu Perfil & Configurações",
          badge: "Conta",
          icon: Users,
          description: "Cadastro de aluno, matrícula IFES e preferências",
          subItems: [
            { label: "Extrato de Moedas & Cashback", subView: "extrato", icon: Wallet },
            { label: "Clube de Fidelidade", subView: "fidelidade", icon: Award },
            { label: "Loja do Campus & Energia", subView: "loja", icon: Store },
            { label: "Minha Instituição IFES", subView: "instituicao", icon: Building2 },
            { label: "Ajustes de Tema & Sistema", subView: "config", icon: Settings },
            { label: "Acessibilidade & Inclusão", subView: "acessibilidade", icon: Eye },
            { label: "Notificações", subView: "notificacoes", icon: Zap },
          ],
        },
      ],
    },
  ];

  // Filtro de busca instantâneo
  const filteredGroups = useMemo(() => {
    if (!termoBusca.trim()) return menuGroups;
    const q = termoBusca.toLowerCase();

    return menuGroups
      .map((group) => {
        const matchingItems = group.items.filter((item) => {
          const matchLabel = item.label.toLowerCase().includes(q);
          const matchDesc = item.description?.toLowerCase().includes(q);
          const matchSub = item.subItems?.some((sub) => sub.label.toLowerCase().includes(q));
          return matchLabel || matchDesc || matchSub;
        });

        return {
          ...group,
          items: matchingItems,
        };
      })
      .filter((group) => group.items.length > 0);
  }, [termoBusca]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden select-none animate-in fade-in duration-200">
      {/* 1. Backdrop com efeito de vidro fosco suave */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity cursor-pointer"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 2. Side Drawer Executivo (Estilo Linear / Apple / Notion) */}
      <aside
        role="dialog"
        aria-label="Menu de Navegação Geral"
        aria-modal="true"
        className="fixed inset-y-0 left-0 w-full sm:w-[400px] max-w-[88vw] bg-[var(--app-card)] border-r border-[var(--app-border)] shadow-2xl flex flex-col z-50 overflow-hidden animate-in slide-in-from-left duration-200"
      >
        {/* Topo do Drawer: Logo e Botão de Fechar */}
        <div className="px-5 py-4 border-b border-[var(--app-border)] bg-[var(--app-card-secondary)]/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[var(--app-primary)] to-amber-500 text-white font-black text-sm flex items-center justify-center shadow-xs">
              IF
            </div>
            <div>
              <span className="font-black text-sm text-[var(--app-text)] block leading-tight">
                APP IFES
              </span>
              <span className="text-[11px] text-[var(--app-text-muted)] font-medium">
                Menu de Navegação
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] transition cursor-pointer"
              aria-label="Fechar menu"
              title="Fechar (ESC)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mini-Card do Estudante: Nível, Moedas e Energia */}
        <div className="px-5 py-3 border-b border-[var(--app-border)] bg-[var(--app-bg)]/60 flex items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--app-text)]">
            <Award className="w-4 h-4 text-indigo-500 shrink-0" />
            <span>Nível {userLevel}</span>
          </div>

          <div className="flex items-center gap-3 font-mono font-bold">
            <span className="flex items-center gap-1 text-amber-500">
              <Coins className="w-3.5 h-3.5" />
              {userCoins}🪙
            </span>
            <span className="flex items-center gap-1 text-blue-500">
              <Zap className="w-3.5 h-3.5 fill-blue-500" />
              {userEnergy}⚡
            </span>
          </div>
        </div>

        {/* Campo de Busca Rápida */}
        <div className="p-3 border-b border-[var(--app-border)] shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--app-text-muted)] pointer-events-none" />
            <input
              type="text"
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              placeholder="Buscar páginas, matérias, tarefas..."
              className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-[var(--app-text)] placeholder-[var(--app-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary)] transition"
            />
            {termoBusca && (
              <button
                type="button"
                onClick={() => setTermoBusca("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[var(--app-text-muted)] hover:text-[var(--app-text)] cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Lista de Navegação Principal */}
        <nav
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-4 custom-scrollbar"
          aria-label="Lista de Menus"
        >
          {filteredGroups.length === 0 ? (
            <div className="py-12 text-center space-y-1">
              <p className="text-xs font-bold text-[var(--app-text)]">
                Nenhum menu encontrado para "{termoBusca}"
              </p>
              <p className="text-[11px] text-[var(--app-text-muted)]">
                Tente buscar por "matérias", "vilas", "games" ou "carteira".
              </p>
            </div>
          ) : (
            filteredGroups.map((group, gIdx) => (
              <div key={gIdx} className="space-y-1">
                {/* Título de Categoria em Tipografia Limpa Sem Pílulas */}
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-muted)] px-2.5 block mb-1">
                  {group.title}
                </span>

                <div className="space-y-1">
                  {group.items.map((item) => {
                    const isActive = currentTab === item.id;
                    const Icon = item.icon;
                    const hasSubItems = item.subItems && item.subItems.length > 0;
                    const isExpanded = expandedSections[item.id] || Boolean(termoBusca.trim());

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl overflow-hidden transition-colors"
                      >
                        {/* Linha Principal do Item */}
                        <div
                          className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition ${
                            isActive
                              ? "bg-[var(--app-primary)] text-white shadow-xs font-black"
                              : "text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] font-semibold"
                          }`}
                          onClick={() => handleSelect(item.id)}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon className={`w-4.5 h-4.5 shrink-0 ${isActive ? "text-white" : "text-[var(--app-primary)]"}`} />
                            <div className="min-w-0">
                              <span className="text-xs block truncate leading-tight">
                                {item.label}
                              </span>
                              {item.description && !isActive && (
                                <span className="text-[10px] text-[var(--app-text-muted)] block truncate leading-none mt-0.5">
                                  {item.description}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.badge && !isActive && (
                              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-[var(--app-card-secondary)] text-[var(--app-text-muted)] border border-[var(--app-border)]">
                                {item.badge}
                              </span>
                            )}

                            {hasSubItems && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSection(item.id);
                                }}
                                className={`w-6 h-6 rounded-md flex items-center justify-center transition cursor-pointer ${
                                  isActive
                                    ? "hover:bg-white/20 text-white"
                                    : "hover:bg-[var(--app-border)]/50 text-[var(--app-text-muted)]"
                                }`}
                                aria-label="Expandir sub-menus"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Sub-itens em Linhas Limpas (Accordion) */}
                        {hasSubItems && isExpanded && (
                          <div className="pl-9 pr-2 py-1 space-y-0.5 border-l-2 border-[var(--app-border)] ml-5 mt-1 mb-1 animate-in fade-in duration-150">
                            {item.subItems!.map((sub, sIdx) => {
                              const SubIcon = sub.icon;
                              return (
                                <button
                                  key={sIdx}
                                  type="button"
                                  onClick={() => handleSelect(item.id, sub.subView)}
                                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--app-text-muted)] hover:text-[var(--app-primary)] hover:bg-[var(--app-primary)]/10 transition cursor-pointer flex items-center gap-2"
                                >
                                  <SubIcon className="w-3 h-3 text-[var(--app-text-muted)] shrink-0" />
                                  <span className="truncate">{sub.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </nav>

        {/* Rodapé do Menu: Modo Foco e Logout */}
        <div className="p-3 border-t border-[var(--app-border)] bg-[var(--app-card-secondary)]/30 space-y-2 shrink-0">
          {/* Toggle Modo Foco */}
          <button
            type="button"
            onClick={() => onToggleModoFoco(!modoFoco)}
            className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between border transition cursor-pointer ${
              modoFoco
                ? "bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400"
                : "bg-[var(--app-card)] border-[var(--app-border)] text-[var(--app-text-muted)] hover:text-[var(--app-text)]"
            }`}
          >
            <div className="flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5" />
              <span>Modo Foco</span>
            </div>
            <span className="text-[10px] uppercase font-bold">
              {modoFoco ? "Ativo" : "Inativo"}
            </span>
          </button>

          {/* Sair da Conta (se handler fornecido) */}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair da Conta</span>
            </button>
          )}

          <div className="text-center pt-1">
            <span className="text-[10px] text-[var(--app-text-muted)] font-mono">
              APP IFES • Brain Studio
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
};
