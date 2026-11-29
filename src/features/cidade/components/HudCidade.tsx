import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Star,
  Info,
  Maximize2,
  Minimize2,
  Castle,
} from "lucide-react";
import { CidadeTema } from "../types";

interface HudCidadeProps {
  cidade: CidadeTema;
  totalCidades: number;
  cidadesCompletadas: number[];
  saldoMoedas: number;
  totalEstrelas: number;
  maxEstrelas: number;
  somHabilitado: boolean;
  onAlternarSom: () => void;
  onMudarCidade: (id: number) => void;
  onAbrirInfo: () => void;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
  onAbrirMenuExclusivo?: () => void;
}

export const HudCidade: React.FC<HudCidadeProps> = ({
  cidade,
  totalCidades,
  cidadesCompletadas,
  saldoMoedas,
  totalEstrelas,
  maxEstrelas,
  somHabilitado,
  onAlternarSom,
  onMudarCidade,
  onAbrirInfo,
  isFullScreen = false,
  onToggleFullScreen,
  onAbrirMenuExclusivo,
}) => {
  const porcentagem = Math.min(100, Math.round((totalEstrelas / maxEstrelas) * 100));
  const temAnterior = cidade.id > 1;
  const temProxima = cidade.id < totalCidades;
  const proximaDesbloqueada = cidadesCompletadas.includes(cidade.id);

  return (
    <header className="absolute top-2.5 left-2.5 right-2.5 z-30 pointer-events-none select-none">
      <div className="flex items-center justify-between gap-2 max-w-7xl mx-auto">
        {/* Lado Esquerdo: Menu Exclusivo da Vila & Seletor de Cidades */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {/* Botão de Menu Exclusivo da Vila */}
          {onAbrirMenuExclusivo && (
            <button
              type="button"
              onClick={onAbrirMenuExclusivo}
              className="h-9 px-2.5 sm:px-3 rounded-xl bg-slate-950/85 backdrop-blur-md border border-amber-500/40 text-amber-300 hover:text-white hover:bg-slate-900 font-bold text-xs shadow-xl transition active:scale-95 cursor-pointer flex items-center gap-1.5"
              title="Abrir Menu da Vila (Mapa, Obras e Prêmios)"
              aria-label="Menu da Vila"
            >
              <Castle className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden sm:inline">Vilas</span>
            </button>
          )}

          {/* Navegador de Vilas com Estrelas */}
          <div className="h-9 flex items-center gap-1 px-1 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 text-white shadow-xl">
            <button
              type="button"
              onClick={() => temAnterior && onMudarCidade(cidade.id - 1)}
              disabled={!temAnterior}
              aria-label="Vila Anterior"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-amber-300 hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition active:scale-90"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="px-1.5 text-center min-w-0">
              <div className="flex items-center justify-center gap-1 leading-none">
                <span className="text-[10px] font-bold text-amber-400">
                  {cidade.id}/{totalCidades}
                </span>
                <span className="text-[10px] text-slate-300 font-mono font-bold">
                  • {totalEstrelas}/{maxEstrelas}★
                </span>
              </div>
              <span className="text-[11px] sm:text-xs font-black text-white truncate block max-w-[90px] sm:max-w-[140px] leading-tight">
                {cidade.nome}
              </span>
            </div>

            <button
              type="button"
              onClick={() => temProxima && onMudarCidade(cidade.id + 1)}
              disabled={!temProxima}
              aria-label="Próxima Vila"
              className={`w-7 h-7 rounded-lg flex items-center justify-center text-amber-300 hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition active:scale-90 ${
                proximaDesbloqueada ? "text-emerald-400" : ""
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Centro: Barra de Progresso Dourada (Desktop/Tablet) */}
        <div className="hidden md:flex items-center gap-2 px-3 h-9 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 shadow-xl pointer-events-auto">
          <div className="flex items-center gap-1 text-amber-400 text-xs font-black font-mono">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span>{porcentagem}%</span>
          </div>
          <div className="w-24 h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 rounded-full transition-all duration-500"
              style={{ width: `${porcentagem}%` }}
            />
          </div>
        </div>

        {/* Lado Direito: IF Coins, Áudio, Informações e Tela Cheia */}
        <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
          {/* Contador de Moedas */}
          <div className="h-9 px-2.5 sm:px-3 rounded-xl bg-slate-950/85 backdrop-blur-md border border-amber-500/40 text-amber-300 font-bold flex items-center gap-1 shadow-xl">
            <span className="text-xs sm:text-sm">🪙</span>
            <span className="text-xs sm:text-sm font-black font-mono text-white">
              {saldoMoedas}
            </span>
          </div>

          {/* Botão de Som */}
          <button
            type="button"
            onClick={onAlternarSom}
            aria-label={somHabilitado ? "Desativar sons" : "Ativar sons"}
            className="w-9 h-9 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-900 shadow-lg cursor-pointer transition active:scale-90 flex items-center justify-center"
            title={somHabilitado ? "Sons ativados" : "Sons desativados"}
          >
            {somHabilitado ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {/* Botão de Informações */}
          <button
            type="button"
            onClick={onAbrirInfo}
            aria-label="Informações sobre a cidade"
            className="w-9 h-9 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-900 shadow-lg cursor-pointer transition active:scale-90 flex items-center justify-center"
            title="Informações sobre a Vila"
          >
            <Info className="w-4 h-4 text-amber-400" />
          </button>

          {/* Alternância de Modo Tela Cheia */}
          {onToggleFullScreen && (
            <button
              type="button"
              onClick={onToggleFullScreen}
              aria-label={isFullScreen ? "Minimizar tela cheia" : "Entrar em tela cheia"}
              className={`w-9 h-9 rounded-xl backdrop-blur-md border transition cursor-pointer active:scale-90 shadow-lg flex items-center justify-center ${
                isFullScreen
                  ? "bg-amber-500/20 border-amber-400 text-amber-300 hover:bg-amber-500/30"
                  : "bg-slate-950/85 border-slate-800 text-slate-300 hover:text-white hover:bg-slate-900"
              }`}
              title={isFullScreen ? "Minimizar Tela Cheia (ESC)" : "Modo Tela Cheia"}
            >
              {isFullScreen ? (
                <Minimize2 className="w-4 h-4 text-amber-400" />
              ) : (
                <Maximize2 className="w-4 h-4 text-amber-400" />
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
