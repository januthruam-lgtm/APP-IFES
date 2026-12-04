import React from "react";
import { Lock, Star, Hammer } from "lucide-react";
import { MonumentoDefinicao } from "../types";

export const IconeMarteloESerrote: React.FC<{ className?: string }> = ({
  className = "w-4 h-4",
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <g filter="drop-shadow(0px 1px 2px rgba(0,0,0,0.5))">
      {/* Lâmina do serrote */}
      <path
        d="M9 22 L22 9 L25 12 L12 25 Z"
        fill="#e2e8f0"
        stroke="#1e293b"
        strokeWidth="0.8"
      />
      {/* Dentes */}
      <path
        d="M12 25 L13 23 L15 23 L16 21 L18 21 L19 19 L21 19 L22 17 L24 17 L25 12"
        stroke="#0f172a"
        strokeWidth="0.9"
        fill="#cbd5e1"
      />
      {/* Cabo do serrote */}
      <path
        d="M6 25 C4.5 23.5 4.5 20.5 6.5 18.5 C8.5 16.5 11 17.5 12 19 L10 21 C9 20 8 20.5 7.5 21 C7 21.5 7.5 22.5 8.5 23.5 Z"
        fill="#d97706"
        stroke="#78350f"
        strokeWidth="0.8"
      />
      {/* Cabo do martelo */}
      <path
        d="M21 21 L11 11"
        stroke="#b45309"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Cabeça de ferro do martelo */}
      <path
        d="M8 7 L14 13 L12 15 L9.5 12.5 L7.5 14.5 L6 13 L8 11 L6 9 Z"
        fill="#f8fafc"
        stroke="#0f172a"
        strokeWidth="0.9"
      />
    </g>
  </svg>
);

interface BotaoConstruirMonumentoProps {
  monumento: MonumentoDefinicao;
  nivelAtual: number;
  custoProximo: number;
  saldoMoedas: number;
  isEvoluindo: boolean;
  onConstruir: () => void;
  onInspecionar?: () => void;
}

export const BotaoConstruirMonumento: React.FC<BotaoConstruirMonumentoProps> = ({
  monumento,
  nivelAtual,
  custoProximo,
  saldoMoedas,
  isEvoluindo,
  onConstruir,
  onInspecionar,
}) => {
  const estagio = Math.min(5, Math.max(1, nivelAtual));
  const isFinalizado = estagio >= 5;
  const podeConstruir = saldoMoedas >= custoProximo && !isEvoluindo;
  const moedasFaltantes = Math.max(0, custoProximo - saldoMoedas);

  return (
    <div
      className="flex flex-col items-center mt-1 pointer-events-auto select-none z-20"
      onClick={(e) => e.stopPropagation()}
    >
      {isFinalizado ? (
        /* Badge Discreto de Obra-Prima Concluída */
        <button
          type="button"
          onClick={onInspecionar}
          title={`${monumento.nome} - Obra Concluída (5/5 Estrelas) • Clique para ver detalhes`}
          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/85 backdrop-blur-md border border-amber-400/50 shadow-md cursor-pointer transition-all hover:scale-105 active:scale-95"
        >
          <Star className="w-3 h-3 fill-amber-400 text-amber-400 drop-shadow-[0_0_4px_rgba(251,191,36,0.8)]" />
          <span className="text-[9px] font-mono font-bold text-amber-300 leading-none">
            5/5★
          </span>
        </button>
      ) : (
        /* Pin de Jogo HUD Compacto: Não obstrui a paisagem, expande ao passar o mouse */
        <div className="relative flex items-center group">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onInspecionar) {
                onInspecionar();
              } else if (podeConstruir) {
                onConstruir();
              }
            }}
            title={`${monumento.nome} (Nível ${estagio}/5) • Custo: ${custoProximo} IF Coins • Clique para inspecionar ou evoluir`}
            aria-label={`${monumento.nome} Nível ${estagio} de 5`}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full backdrop-blur-md shadow-lg border transition-all duration-150 cursor-pointer ${
              isEvoluindo
                ? "bg-amber-500/90 text-slate-950 border-amber-300 animate-pulse cursor-wait"
                : podeConstruir
                ? "bg-slate-950/85 hover:bg-slate-900 border-emerald-500/60 text-white hover:border-emerald-400 group-hover:scale-105"
                : "bg-slate-950/85 border-slate-700/70 text-slate-400 hover:text-slate-300"
            }`}
          >
            {/* Indicador de Estágio com Mini-Estrelas */}
            <div className="flex items-center gap-0.5">
              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
              <span className="text-[10px] font-mono font-bold text-amber-300 leading-none">
                {estagio}/5
              </span>
            </div>

            {/* Separador sutil */}
            <span className="text-slate-600 text-[9px]" aria-hidden="true">
              •
            </span>

            {/* Botão de Evolução / Custo Rápido */}
            <span
              onClick={(e) => {
                if (podeConstruir) {
                  e.stopPropagation();
                  onConstruir();
                }
              }}
              className={`flex items-center gap-0.5 text-[9px] font-mono font-bold ${
                podeConstruir
                  ? "text-emerald-400 hover:text-emerald-300 hover:underline"
                  : "text-slate-400"
              }`}
            >
              {isEvoluindo ? (
                <span className="flex items-center gap-1 text-slate-950">
                  <Hammer className="w-2.5 h-2.5 animate-spin" />
                  Obra...
                </span>
              ) : podeConstruir ? (
                <span className="flex items-center gap-0.5">
                  <span className="text-[10px]">🪙</span>
                  <span>{custoProximo}</span>
                </span>
              ) : (
                <span className="flex items-center gap-0.5 text-rose-400">
                  <Lock className="w-2.5 h-2.5" />
                  <span>-{moedasFaltantes}</span>
                </span>
              )}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
