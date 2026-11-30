import React from "react";
import {
  LayoutDashboard,
  BookOpen,
  Gamepad2,
  Castle,
  Users,
} from "lucide-react";
import { useTranslation } from "react-i18next";

export type CanonicalTabId =
  | "inicio"
  | "estudar"
  | "lumina"
  | "games"
  | "cidades"
  | "pet"
  | "eventos"
  | "colecao"
  | "perfil";

export interface TabBarProps {
  currentTab: CanonicalTabId;
  onTabChange: (tab: CanonicalTabId) => void;
  userAvatar?: string;
  userName?: string;
  className?: string;
}

export const TabBar: React.FC<TabBarProps> = ({
  currentTab,
  onTabChange,
  userAvatar,
  userName,
  className = "",
}) => {
  const { t } = useTranslation();

  const isInicioActive = currentTab === "inicio";
  const isEstudarActive = currentTab === "estudar" || currentTab === "lumina";
  const isVilasActive = currentTab === "cidades";
  const isGamesActive = ["games", "pet", "eventos", "colecao"].includes(currentTab);
  const isPerfilActive = currentTab === "perfil";

  return (
    <nav
      role="navigation"
      aria-label="Barra de Navegação Principal"
      className={`fixed bottom-0 left-0 right-0 z-40 bg-[var(--app-card)]/92 dark:bg-slate-950/92 backdrop-blur-xl border-t border-[var(--app-border)]/80 px-2 pt-1 pb-[max(0.65rem,env(safe-area-inset-bottom,12px))] flex items-end justify-around select-none shadow-[0_-4px_25px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_30px_rgba(0,0,0,0.35)] md:hidden ${className}`}
    >
      {/* 1. Início (Dashboard & Prazos) */}
      <button
        type="button"
        onClick={() => onTabChange("inicio")}
        aria-label={t("nav.inicio", "Início")}
        aria-current={isInicioActive ? "page" : undefined}
        className={`flex-1 flex flex-col items-center justify-center min-h-[48px] py-1 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)] relative group ${
          isInicioActive
            ? "text-[var(--app-primary)] font-black"
            : "text-[var(--app-text-muted)] hover:text-[var(--app-text)] font-semibold"
        }`}
      >
        <div className="relative">
          <LayoutDashboard
            className={`w-5 h-5 transition-transform duration-150 ${
              isInicioActive ? "scale-110 -translate-y-0.5" : "group-hover:scale-105"
            }`}
          />
        </div>
        <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap leading-none text-center">
          {t("nav.inicio", "Início")}
        </span>
        {isInicioActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--app-primary)] mt-1 shadow-[0_0_8px_var(--app-primary)] transition-all animate-in zoom-in duration-150" />
        )}
      </button>

      {/* 2. Estudar (Disciplinas, AVA Moodle & Notas) */}
      <button
        type="button"
        onClick={() => onTabChange("estudar")}
        aria-label={t("nav.estudar", "Estudar")}
        aria-current={isEstudarActive ? "page" : undefined}
        className={`flex-1 flex flex-col items-center justify-center min-h-[48px] py-1 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)] relative group ${
          isEstudarActive
            ? "text-[var(--app-primary)] font-black"
            : "text-[var(--app-text-muted)] hover:text-[var(--app-text)] font-semibold"
        }`}
      >
        <div className="relative">
          <BookOpen
            className={`w-5 h-5 transition-transform duration-150 ${
              isEstudarActive ? "scale-110 -translate-y-0.5" : "group-hover:scale-105"
            }`}
          />
        </div>
        <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap leading-none text-center">
          {t("nav.estudar", "Estudar")}
        </span>
        {isEstudarActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--app-primary)] mt-1 shadow-[0_0_8px_var(--app-primary)] transition-all animate-in zoom-in duration-150" />
        )}
      </button>

      {/* 3. Vilas do Conhecimento (HERO CENTER TOKEN ELEVADO) */}
      <button
        type="button"
        onClick={() => onTabChange("cidades")}
        aria-label="Vilas do Conhecimento"
        aria-current={isVilasActive ? "page" : undefined}
        className="flex-1 flex flex-col items-center justify-center relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 -mt-3.5 group"
      >
        <div
          className={`w-12 h-12 rounded-2xl sm:rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-600 border-2 border-white dark:border-slate-900 shadow-[0_4px_16px_rgba(245,158,11,0.5)] flex items-center justify-center text-slate-950 transition-all duration-200 active:scale-90 group-hover:scale-105 ${
            isVilasActive
              ? "ring-4 ring-amber-400/40 scale-105 shadow-[0_0_24px_rgba(251,191,36,0.65)]"
              : "opacity-95"
          }`}
        >
          <Castle className="w-6 h-6 stroke-[2.2] fill-slate-950/20 drop-shadow-xs" />
        </div>
        <span
          className={`text-[10px] tracking-tight mt-1 whitespace-nowrap leading-none font-black ${
            isVilasActive
              ? "text-amber-500 dark:text-amber-400"
              : "text-[var(--app-text-muted)] group-hover:text-amber-500"
          }`}
        >
          Vilas
        </span>
      </button>

      {/* 4. Games (Arena, Quizzes, Mascote, Eventos & Coleção) */}
      <button
        type="button"
        onClick={() => onTabChange("games")}
        aria-label={t("nav.games", "Games")}
        aria-current={isGamesActive ? "page" : undefined}
        className={`flex-1 flex flex-col items-center justify-center min-h-[48px] py-1 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)] relative group ${
          isGamesActive
            ? "text-[var(--app-primary)] font-black"
            : "text-[var(--app-text-muted)] hover:text-[var(--app-text)] font-semibold"
        }`}
      >
        <div className="relative">
          <Gamepad2
            className={`w-5 h-5 transition-transform duration-150 ${
              isGamesActive ? "scale-110 -translate-y-0.5" : "group-hover:scale-105"
            }`}
          />
        </div>
        <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap leading-none text-center">
          {t("nav.games", "Games")}
        </span>
        {isGamesActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--app-primary)] mt-1 shadow-[0_0_8px_var(--app-primary)] transition-all animate-in zoom-in duration-150" />
        )}
      </button>

      {/* 5. Perfil (Carteira, Cashback, Campus & Ajustes) */}
      <button
        type="button"
        onClick={() => onTabChange("perfil")}
        aria-label={t("nav.perfil", "Perfil")}
        aria-current={isPerfilActive ? "page" : undefined}
        className={`flex-1 flex flex-col items-center justify-center min-h-[48px] py-1 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)] relative group ${
          isPerfilActive
            ? "text-[var(--app-primary)] font-black"
            : "text-[var(--app-text-muted)] hover:text-[var(--app-text)] font-semibold"
        }`}
      >
        <div className="relative">
          {userAvatar ? (
            <img
              src={userAvatar}
              alt={userName || "Perfil"}
              referrerPolicy="no-referrer"
              className={`w-5 h-5 rounded-full object-cover transition-transform duration-150 ${
                isPerfilActive
                  ? "scale-110 -translate-y-0.5 ring-2 ring-[var(--app-primary)]"
                  : "group-hover:scale-105 ring-1 ring-[var(--app-border)]"
              }`}
            />
          ) : (
            <Users
              className={`w-5 h-5 transition-transform duration-150 ${
                isPerfilActive ? "scale-110 -translate-y-0.5" : "group-hover:scale-105"
              }`}
            />
          )}
        </div>
        <span className="text-[10px] tracking-tight mt-1 whitespace-nowrap leading-none text-center">
          {t("nav.perfil", "Perfil")}
        </span>
        {isPerfilActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--app-primary)] mt-1 shadow-[0_0_8px_var(--app-primary)] transition-all animate-in zoom-in duration-150" />
        )}
      </button>
    </nav>
  );
};
