import React from "react";
import { ArrowLeft, Search, Bell, Zap, Coins, Menu, Compass, Sun, Moon, Settings, Building2, MessageSquare } from "lucide-react";
import { UserProfile } from "../../types";
import { UserAvatar } from "./UserAvatar";

export interface TopBarProps {
  title: string;
  subtitle?: string;
  canGoBack?: boolean;
  onBack?: () => void;
  energy?: number;
  maxEnergy?: number;
  coins?: number;
  onOpenWallet?: () => void;
  onOpenSearch?: () => void;
  onOpenNotifications?: () => void;
  onOpenChatCenter?: () => void;
  onOpenAllMenus?: () => void;
  onToggleTheme?: () => void;
  themeMode?: "claro" | "escuro";
  onOpenSettings?: () => void;
  onOpenAvaConnect?: () => void;
  isAvaConnected?: boolean;
  unreadNotificationsCount?: number;
  user?: Partial<UserProfile>;
  onOpenProfile?: () => void;
  className?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  subtitle,
  canGoBack = false,
  onBack,
  energy = 50,
  maxEnergy = 50,
  coins = 100,
  onOpenWallet,
  onOpenSearch,
  onOpenNotifications,
  onOpenChatCenter,
  onOpenAllMenus,
  onToggleTheme,
  themeMode = "claro",
  onOpenSettings,
  onOpenAvaConnect,
  isAvaConnected = false,
  unreadNotificationsCount = 0,
  user,
  onOpenProfile,
  className = "",
}) => {
  return (
    <header
      className={`sticky top-0 z-30 w-full min-h-[56px] px-3.5 sm:px-6 bg-[var(--app-bg)]/90 backdrop-blur-md border-b border-[var(--app-border)] flex items-center justify-between gap-3 select-none ${className}`}
    >
      {/* Lado Esquerdo: Menu Geral, Botão Voltar Contextual e Título */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        {onOpenAllMenus && (
          <button
            type="button"
            onClick={onOpenAllMenus}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-[var(--app-text)] bg-[var(--app-card)] hover:bg-[var(--app-card-secondary)] border border-[var(--app-border)] shadow-xs transition active:scale-95 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
            aria-label="Menu Principal"
            title="Abrir Menu"
          >
            <Menu className="w-5 h-5 text-[var(--app-text)]" />
          </button>
        )}

        {canGoBack && onBack && (
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
            aria-label="Voltar para a tela anterior"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="text-base sm:text-lg font-black text-[var(--app-text)] tracking-tight truncate leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] text-[var(--app-text-muted)] truncate hidden sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Lado Direito: Energia, Moedas (Atalho Carteira/Extrato), Notificações e Busca */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Indicador de Energia */}
        <div
          className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--app-card)] border border-[var(--app-border)] text-[var(--app-text)] text-xs font-bold shadow-xs select-none"
          title={`Energia: ${energy}/${maxEnergy}`}
        >
          <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
          <span className="font-mono text-[11px] sm:text-xs">{energy}</span>
        </div>

        {/* Atalho de Moedas -> Abre Carteira & Extrato */}
        <button
          type="button"
          onClick={onOpenWallet}
          className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--app-card)] hover:bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-amber-600 dark:text-amber-400 text-xs font-black shadow-xs cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)] select-none"
          title="Ver saldo e Extrato de Moedas"
          aria-label={`Saldo: ${coins} moedas. Tocar para abrir extrato`}
        >
          <Coins className="w-3.5 h-3.5 text-amber-500" />
          <span className="font-mono text-[11px] sm:text-xs">{coins}</span>
        </button>

        {/* Status & Conexão Rápida AVA IFES */}
        {onOpenAvaConnect && (
          <button
            type="button"
            onClick={onOpenAvaConnect}
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border transition cursor-pointer select-none ${
              isAvaConnected
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20"
                : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20 animate-pulse"
            }`}
            title={isAvaConnected ? "AVA IFES Conectado" : "Conectar AVA IFES"}
            aria-label="Conexão AVA IFES"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isAvaConnected ? "AVA IFES" : "Conectar AVA"}</span>
            <span className={`w-2 h-2 rounded-full ${isAvaConnected ? "bg-emerald-500" : "bg-amber-500"}`} />
          </button>
        )}

        {/* Alternância de Tema Instantânea (Claro / Escuro) - Visível a partir de sm */}
        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            className="hidden sm:flex w-9 h-9 rounded-xl items-center justify-center text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] border border-transparent hover:border-[var(--app-border)] transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
            title={themeMode === "escuro" ? "Alternar para Tema Claro" : "Alternar para Tema Escuro"}
            aria-label="Alternar tema claro e escuro"
          >
            {themeMode === "escuro" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-500" />
            )}
          </button>
        )}

        {/* Busca Global Instantânea */}
        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] border border-transparent hover:border-[var(--app-border)] transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
            title="Buscar matérias, tarefas, flashcards e configurações"
            aria-label="Abrir busca global"
          >
            <Search className="w-4 h-4" />
          </button>
        )}

        {/* Chat & Grupos em Tempo Real */}
        {onOpenChatCenter && (
          <button
            type="button"
            onClick={onOpenChatCenter}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] border border-transparent hover:border-[var(--app-border)] transition cursor-pointer shrink-0 relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
            title="Chat & Grupos de Estudo"
            aria-label="Abrir Chat e Grupos de Estudo"
          >
            <MessageSquare className="w-4 h-4 text-emerald-500" />
            <span className="w-2 h-2 rounded-full bg-emerald-500 absolute top-1.5 right-1.5 animate-pulse" />
          </button>
        )}

        {/* Notificações */}
        {onOpenNotifications && (
          <button
            type="button"
            onClick={onOpenNotifications}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] border border-transparent hover:border-[var(--app-border)] transition cursor-pointer shrink-0 relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
            title="Notificações"
            aria-label="Notificações"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] rounded-full bg-[var(--app-primary)] text-white text-[10px] font-black flex items-center justify-center leading-none shadow-xs">
                {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
              </span>
            )}
          </button>
        )}

        {/* Atalho de Ajustes & Configurações - Visível a partir de sm */}
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="hidden sm:flex w-9 h-9 rounded-xl items-center justify-center text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] border border-transparent hover:border-[var(--app-border)] transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
            title="Ajustes & Configurações"
            aria-label="Abrir configurações"
          >
            <Settings className="w-4 h-4" />
          </button>
        )}

        {/* Foto de Perfil do Estudante */}
        {user && onOpenProfile && (
          <UserAvatar
            user={user}
            size="xs"
            onClick={onOpenProfile}
            title="Abrir meu perfil e alterar foto"
            className="ml-0.5"
          />
        )}
      </div>
    </header>
  );
};
