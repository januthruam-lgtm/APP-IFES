import React from "react";
import {
  LayoutDashboard,
  BookOpen,
  Brain,
  Gamepad2,
  Building2,
  Castle,
  Heart,
  Trophy,
  Layers,
  Users,
  Sun,
  Moon,
  Settings,
  LogOut,
  Menu,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { CanonicalTabId } from "./TabBar";

export interface NavigationRailProps {
  currentTab: CanonicalTabId;
  onTabChange: (tab: CanonicalTabId) => void;
  onOpenAllMenus?: () => void;
  onToggleTheme?: () => void;
  themeMode?: "claro" | "escuro";
  onOpenSettings?: () => void;
  onLogout?: () => void;
  className?: string;
}

export const NavigationRail: React.FC<NavigationRailProps> = ({
  currentTab,
  onTabChange,
  onOpenAllMenus,
  onToggleTheme,
  themeMode = "claro",
  onOpenSettings,
  onLogout,
  className = "",
}) => {
  const { t } = useTranslation();

  const tabs: Array<{
    id: CanonicalTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "inicio", label: t("nav.inicio", "Início"), icon: LayoutDashboard },
    { id: "estudar", label: t("nav.estudar", "Estudar"), icon: BookOpen },
    { id: "lumina", label: t("nav.lumina", "Lumina IA"), icon: Brain },
    { id: "cidades", label: "Vilas", icon: Castle },
    { id: "games", label: t("nav.games", "Games"), icon: Gamepad2 },
    { id: "pet", label: t("nav.pet", "Mascote"), icon: Heart },
    { id: "eventos", label: t("nav.eventos", "Eventos"), icon: Trophy },
    { id: "colecao", label: t("nav.colecao", "Coleção"), icon: Layers },
    { id: "perfil", label: t("nav.perfil", "Perfil"), icon: Users },
  ];

  return (
    <aside
      role="navigation"
      aria-label="Trilho de Navegação Lateral"
      className={`hidden md:flex lg:hidden flex-col items-center py-4 px-2 w-20 h-full min-h-0 overflow-y-auto custom-scrollbar border-r border-[var(--app-border)] bg-[var(--app-card)] shrink-0 select-none gap-4 ${className}`}
    >
      <div className="flex flex-col items-center gap-4 w-full">
        {/* Logo Icon */}
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[var(--app-primary)] to-amber-500 flex items-center justify-center text-white font-black text-lg shadow-sm shrink-0">
          IF
        </div>

        {/* Tab Items */}
        <div className="flex flex-col items-center gap-1.5 w-full">
          {tabs.map((tab) => {
            const isActive = currentTab === tab.id;
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                aria-label={tab.label}
                aria-current={isActive ? "page" : undefined}
                className={`w-14 min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 py-1 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)] shrink-0 ${
                  isActive
                    ? "bg-[var(--app-primary)]/10 text-[var(--app-primary)] font-black"
                    : "text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-card-secondary)]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] tracking-tight truncate max-w-[54px]">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controles de Utilidade no Rodapé do Trilho */}
      <div className="mt-auto flex flex-col items-center gap-2 pt-2 border-t border-[var(--app-border)]/50 w-full shrink-0">
        {onOpenAllMenus && (
          <button
            type="button"
            onClick={onOpenAllMenus}
            className="w-12 h-12 rounded-2xl bg-[var(--app-primary)]/10 hover:bg-[var(--app-primary)]/20 text-[var(--app-primary)] flex items-center justify-center transition cursor-pointer shrink-0 border border-[var(--app-primary)]/20 shadow-xs"
            title="Todos os Menus"
            aria-label="Abrir central de todos os menus"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] border border-[var(--app-border)] transition cursor-pointer"
            title={themeMode === "escuro" ? "Tema Claro" : "Tema Escuro"}
            aria-label="Alternar tema"
          >
            {themeMode === "escuro" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-500" />
            )}
          </button>
        )}

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--app-text)] hover:bg-[var(--app-card-secondary)] border border-[var(--app-border)] transition cursor-pointer"
            title="Ajustes & Configurações"
            aria-label="Configurações"
          >
            <Settings className="w-4 h-4" />
          </button>
        )}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-rose-500 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition cursor-pointer"
            title="Sair da Conta"
            aria-label="Sair da conta"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
};
