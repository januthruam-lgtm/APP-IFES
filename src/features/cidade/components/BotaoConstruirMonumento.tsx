import React from "react";
import { Lock, Star } from "lucide-react";
import { MonumentoDefinicao } from "../types";

export const IconeMarteloESerrote: React.FC<{ className?: string }> = ({
  className = "w-5 h-5",
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <g filter="drop-shadow(0px 1px 2px rgba(0,0,0,0.5))">
      {/* 1. SERROTE DE CARPINTEIRO COM DENTES DE CORTE */}
      <path
        d="M9 22 L22 9 L25 12 L12 25 Z"
        fill="#e2e8f0"
        stroke="#1e293b"
        strokeWidth="0.8"
      />
      <path
        d="M12 25 L13 23 L15 23 L16 21 L18 21 L19 19 L21 19 L22 17 L24 17 L25 12"
        stroke="#0f172a"
        strokeWidth="0.9"
        fill="#cbd5e1"
      />
      <path
        d="M6 25 C4.5 23.5 4.5 20.5 6.5 18.5 C8.5 16.5 11 17.5 12 19 L10 21 C9 20 8 20.5 7.5 21 C7 21.5 7.5 22.5 8.5 23.5 Z"
        fill="#d97706"
        stroke="#78350f"
        strokeWidth="0.8"
      />
      <circle cx="8" cy="20.5" r="0.9" fill="#78350f" />

      {/* 2. MARTELO DE CONSTRUÇÃO COM CABEÇA DE FERRO */}
      <path
        d="M21 21 L11 11"
        stroke="#b45309"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M20 20 L12 12"
        stroke="#f59e0b"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M8 7 L14 13 L12 15 L9.5 12.5 L7.5 14.5 L6 13 L8 11 L6 9 Z"
        fill="#f8fafc"
        stroke="#0f172a"
        strokeWidth="0.9"
      />
      <rect
        x="6"
        y="5"
        width="3"
        height="5"
        rx="0.5"
        transform="rotate(-45 6 5)"
        fill="#94a3b8"
        stroke="#334155"
        strokeWidth="0.7"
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
}

export const BotaoConstruirMonumento: React.FC<BotaoConstruirMonumentoProps> = ({
  monumento,
  nivelAtual,
  custoProximo,
  saldoMoedas,
  isEvoluindo,
  onConstruir,
}) => {
  const estagio = Math.min(5, Math.max(1, nivelAtual));
  const isFinalizado = estagio >= 5;
  const podeConstruir = saldoMoedas >= custoProximo && !isEvoluindo;
  const moedasFaltantes = Math.max(0, custoProximo - saldoMoedas);

  return (
    <div className="flex flex-col items-center -mt-2 sm:-mt-3 pointer-events-auto select-none z-20">
      {isFinalizado ? (
        /* Badge Discreto de Obra Concluída: Não bloqueia a visão do monumento na paisagem */
        <div
          title={`${monumento.nome} - Obra Concluída (5/5 Estrelas)`}
          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-xs border border-amber-400/50 shadow-md group cursor-default transition-all hover:scale-105"
        >
          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
          <span className="text-[9px] font-mono font-black text-amber-300 leading-none">
            5/5★
          </span>
        </div>
      ) : (
        /* Pin de Construção Unificado: Círculo com Martelo e Serrote + Fita de Custo Sobreposta */
        <div className="flex flex-col items-center group">
          {/* Micro Pips de Progresso de Estrelas Acima do Botão */}
          <div className="flex items-center gap-0.5 -mb-1.5 z-10 bg-slate-950/85 backdrop-blur-xs px-1.5 py-0.2 rounded-full border border-slate-700/60 shadow-xs">
            {[1, 2, 3, 4, 5].map((starIdx) => (
              <span
                key={starIdx}
                className={`text-[7px] leading-none ${
                  starIdx <= estagio ? "text-amber-400 font-bold" : "text-slate-600"
                }`}
              >
                ★
              </span>
            ))}
          </div>

          {/* Botão Circular Principal */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (podeConstruir) {
                onConstruir();
              }
            }}
            disabled={!podeConstruir || isEvoluindo}
            title={`${monumento.nome} (${estagio}/5★) - Custo: ${custoProximo} IF Coins`}
            aria-label={`Evoluir ${monumento.nome} por ${custoProximo} IF Coins`}
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full relative flex items-center justify-center shadow-lg active:scale-90 transition-all duration-150 cursor-pointer ${
              isEvoluindo
                ? "bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 border-2 border-white ring-2 ring-amber-400/60 animate-pulse cursor-wait"
                : podeConstruir
                ? "bg-gradient-to-b from-emerald-500 via-teal-600 to-emerald-700 text-white border-2 border-emerald-300 ring-2 ring-emerald-400/50 hover:scale-105 shadow-[0_0_14px_rgba(16,185,129,0.7)]"
                : "bg-slate-900/90 text-slate-400 border-2 border-slate-700/70 opacity-80 cursor-not-allowed"
            }`}
          >
            <div className={`transition-transform duration-200 ${isEvoluindo ? "rotate-12 scale-110" : "group-hover:scale-105"}`}>
              <IconeMarteloESerrote className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
            </div>

            {/* Micro Indicador de Cadeado se faltar moedas */}
            {!podeConstruir && !isEvoluindo && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-600 border border-white flex items-center justify-center shadow-xs">
                <Lock className="w-2 h-2 text-white" />
              </span>
            )}
          </button>

          {/* Fita de Custo Sobreposta Diretamente na Base do Círculo */}
          <div
            className={`-mt-2 z-10 px-2 py-0.5 rounded-full text-[9px] font-mono font-black shadow-md border ${
              podeConstruir
                ? "bg-slate-950/95 text-emerald-300 border-emerald-500/50"
                : "bg-slate-950/95 text-slate-400 border-slate-800"
            }`}
          >
            {podeConstruir ? (
              <span>{custoProximo}🪙</span>
            ) : (
              <span>-{moedasFaltantes}🪙</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
