import React, { useState, useEffect } from "react";
import { Sparkles, Trophy, Flame } from "lucide-react";
import { UserProfile } from "../../../types";
import { IfesLiveEventsHub } from "../../../features/events/components/IfesLiveEventsHub";
import { TournamentView } from "../../../features/tournaments/components/TournamentView";
import { SeasonPassView } from "../../../features/seasons/components/SeasonPassView";
import { HorizontalScrollMenu } from "../../ui/HorizontalScrollMenu";

export type EventosSubView = "live" | "torneios" | "temporada";

export interface EventosCanonicalTabProps {
  user: UserProfile;
  initialSubView?: string;
  onRewardCoins: (amount: number) => void;
  onRewardXp: (amount: number) => void;
  onNavigateToGames: (subView?: string) => void;
  onNavigateToCity: () => void;
  onOpenAlbum: () => void;
}

export const EventosCanonicalTab: React.FC<EventosCanonicalTabProps> = ({
  user,
  initialSubView,
  onRewardCoins,
  onRewardXp,
  onNavigateToGames,
  onNavigateToCity,
  onOpenAlbum,
}) => {
  const resolveSubTab = (sub?: string): EventosSubView => {
    if (sub === "torneios" || sub === "tournaments") return "torneios";
    if (sub === "temporada" || sub === "season") return "temporada";
    return "live";
  };

  const [activeSubTab, setActiveSubTab] = useState<EventosSubView>(() =>
    resolveSubTab(initialSubView)
  );

  useEffect(() => {
    if (initialSubView) {
      setActiveSubTab(resolveSubTab(initialSubView));
    }
  }, [initialSubView]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Navegação entre Live Events, Torneios e Temporada */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--app-border)] pb-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--app-text)] tracking-tight">
            Central de Eventos IFES
          </h2>
          <p className="text-xs text-[var(--app-text-muted)]">
            Eventos ao vivo, ligas competitivas e recompensas da temporada atual
          </p>
        </div>

        <HorizontalScrollMenu
          className="w-full sm:w-auto min-w-0"
          innerClassName="flex items-center gap-2"
          ariaLabel="Seções de Eventos"
        >
          <button
            type="button"
            onClick={() => setActiveSubTab("live")}
            className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer shrink-0 border ${
              activeSubTab === "live"
                ? "bg-[var(--app-primary)] text-white border-[var(--app-primary)] shadow-sm"
                : "bg-[var(--app-card)] text-[var(--app-text-muted)] hover:text-[var(--app-text)] border-[var(--app-border)]"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Eventos ao Vivo</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("torneios")}
            className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer shrink-0 border ${
              activeSubTab === "torneios"
                ? "bg-[var(--app-primary)] text-white border-[var(--app-primary)] shadow-sm"
                : "bg-[var(--app-card)] text-[var(--app-text-muted)] hover:text-[var(--app-text)] border-[var(--app-border)]"
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>Torneios & Ligas</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab("temporada")}
            className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer shrink-0 border ${
              activeSubTab === "temporada"
                ? "bg-[var(--app-primary)] text-white border-[var(--app-primary)] shadow-sm"
                : "bg-[var(--app-card)] text-[var(--app-text-muted)] hover:text-[var(--app-text)] border-[var(--app-border)]"
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Passe de Temporada</span>
          </button>
        </HorizontalScrollMenu>
      </div>

      {activeSubTab === "live" && (
        <IfesLiveEventsHub
          onRewardCoins={onRewardCoins}
          onRewardXp={onRewardXp}
          onNavigateToGames={() => onNavigateToGames()}
          onNavigateToCity={onNavigateToCity}
          onOpenAlbum={onOpenAlbum}
        />
      )}

      {activeSubTab === "torneios" && (
        <TournamentView
          userCoins={user.coins ?? 250}
          userPoints={user.xp ?? 0}
          onNavigateToActivity={(type) => {
            if (type === "city") onNavigateToCity();
            else onNavigateToGames();
          }}
        />
      )}

      {activeSubTab === "temporada" && (
        <SeasonPassView
          onRewardCoins={onRewardCoins}
          onRewardXp={onRewardXp}
        />
      )}
    </div>
  );
};
