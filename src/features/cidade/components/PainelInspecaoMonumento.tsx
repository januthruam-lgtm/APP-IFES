import React from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Star,
  Coins,
  Hammer,
  CheckCircle2,
  Sparkles,
  Lock,
  Layers,
  Award,
} from "lucide-react";
import { MonumentoDefinicao, CidadeTema } from "../types";
import { MonumentoVisual } from "./MonumentoVisual";
import { obterCustoEstagio } from "../data/cidadesData";

interface PainelInspecaoMonumentoProps {
  monumento: MonumentoDefinicao;
  cidade: CidadeTema;
  nivelAtual: number; // 1 a 5
  saldoMoedas: number;
  isEvoluindo: boolean;
  onConstruir: (monumentoId: string) => void;
  onFechar: () => void;
  onNavegarMonumento: (direcao: "anterior" | "proximo") => void;
  indiceAtual: number;
  totalMonumentos: number;
}

export const PainelInspecaoMonumento: React.FC<PainelInspecaoMonumentoProps> = ({
  monumento,
  cidade,
  nivelAtual,
  saldoMoedas,
  isEvoluindo,
  onConstruir,
  onFechar,
  onNavegarMonumento,
  indiceAtual,
  totalMonumentos,
}) => {
  const estagio = Math.min(5, Math.max(1, nivelAtual));
  const isFinalizado = estagio >= 5;
  const proximoEstagio = estagio + 1;
  const custoProximo = obterCustoEstagio(cidade.id, proximoEstagio);
  const podeConstruir = saldoMoedas >= custoProximo && !isEvoluindo && !isFinalizado;
  const moedasFaltantes = Math.max(0, custoProximo - saldoMoedas);

  const dadosEstagioAtual = monumento.estagios[estagio];
  const dadosProximoEstagio = !isFinalizado ? monumento.estagios[proximoEstagio] : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-inspecao"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onFechar}
    >
      <div
        className="relative w-full max-w-xl bg-slate-900 border border-amber-500/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header do Painel */}
        <div className="relative px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400 block truncate">
                {cidade.nome} • Monumento {indiceAtual + 1} de {totalMonumentos}
              </span>
              <h2
                id="titulo-inspecao"
                className="text-base sm:text-lg font-black text-white truncate"
              >
                {monumento.nome}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Saldo no HUD do Modal */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-amber-300 text-xs font-mono font-bold">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{saldoMoedas}</span>
            </div>

            <button
              type="button"
              onClick={onFechar}
              aria-label="Fechar painel de inspeção"
              className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition active:scale-90 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corpo com Rolagem Segura */}
        <div className="p-5 flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain space-y-4">
          {/* Vitrine do Monumento com Efeitos Isométricos */}
          <div className="relative rounded-2xl bg-gradient-to-b from-slate-950 to-slate-900/80 border border-slate-800 p-4 flex flex-col items-center justify-center min-h-[170px] overflow-hidden">
            {/* Glow de fundo */}
            <div className="absolute inset-0 bg-radial from-amber-500/10 via-transparent to-transparent pointer-events-none" />

            {/* Visual Isométrico do Monumento */}
            <div className="relative z-10 my-2">
              <MonumentoVisual
                monumento={monumento}
                nivel={estagio}
                emConstrucao={isEvoluindo}
              />
            </div>

            {/* Medidor de Estrelas / Nível */}
            <div className="relative z-10 mt-2 flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/80 border border-slate-700 shadow-md">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((starIdx) => (
                  <Star
                    key={starIdx}
                    className={`w-3.5 h-3.5 ${
                      starIdx <= estagio
                        ? "fill-amber-400 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.8)]"
                        : "text-slate-700"
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-mono font-bold text-amber-300 ml-1">
                {isFinalizado ? "Obra-Prima (5/5)" : `Nível ${estagio}/5`}
              </span>
            </div>
          </div>

          {/* Lore e Descrição do Estágio Atual */}
          <div className="rounded-2xl bg-slate-950/40 border border-slate-800/80 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                Estágio Atual:{" "}
                <span className="text-amber-300 font-semibold">
                  {dadosEstagioAtual?.nome || `Nível ${estagio}`}
                </span>
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                {monumento.categoria.toUpperCase()}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {dadosEstagioAtual?.descricao || monumento.subtitulo}
            </p>

            {/* Materiais Principais */}
            {monumento.materiaisPrincipais && (
              <div className="pt-2 border-t border-slate-800/60 flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-400 font-medium">Materiais:</span>
                {monumento.materiaisPrincipais.map((mat, i) => (
                  <span
                    key={i}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-700 text-slate-300"
                  >
                    {mat}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Próximo Aprimoramento de Cores & Forma */}
          {!isFinalizado && dadosProximoEstagio && (
            <div className="rounded-2xl bg-amber-500/5 border border-amber-500/20 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-amber-400">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Próximo Aprimoramento no Cenário (Nível {proximoEstagio}):
                </span>
                <span className="text-[10px] text-amber-300/80">+{50} XP</span>
              </div>
              <p className="text-xs text-amber-200/90 leading-relaxed">
                <strong className="text-white">{dadosProximoEstagio.nome}:</strong>{" "}
                {dadosProximoEstagio.descricao}
              </p>
            </div>
          )}

          {/* Feedback de Obra Concluída */}
          {isFinalizado && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-emerald-300">
                  Monumento em Pleno Esplendor!
                </h4>
                <p className="text-xs text-emerald-200/80">
                  Esta construção atingiu a perfeição máxima de design no cenário da vila.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé com Navegação e Botão de Ação */}
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between gap-3 shrink-0">
          {/* Navegação Entre os 5 Monumentos */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onNavegarMonumento("anterior")}
              aria-label="Monumento anterior"
              className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 flex items-center justify-center transition active:scale-90 cursor-pointer"
              title="Monumento anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavegarMonumento("proximo")}
              aria-label="Próximo monumento"
              className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 flex items-center justify-center transition active:scale-90 cursor-pointer"
              title="Próximo monumento"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Botão de Construção / Evolução */}
          {isFinalizado ? (
            <div className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 text-amber-300 font-bold text-xs border border-amber-400/30">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Concluído 5/5★</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (podeConstruir) {
                  onConstruir(monumento.id);
                }
              }}
              disabled={!podeConstruir || isEvoluindo}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition active:scale-95 shadow-lg cursor-pointer ${
                isEvoluindo
                  ? "bg-amber-500 text-slate-950 animate-pulse cursor-wait"
                  : podeConstruir
                  ? "bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-emerald-500/25 ring-1 ring-emerald-300"
                  : "bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-75"
              }`}
            >
              <Hammer className={`w-4 h-4 ${isEvoluindo ? "animate-spin" : ""}`} />
              {isEvoluindo ? (
                <span>Construindo...</span>
              ) : podeConstruir ? (
                <span>
                  Evoluir para Nível {proximoEstagio} ({custoProximo}🪙)
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-rose-400" />
                  <span>Faltam {moedasFaltantes}🪙</span>
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
