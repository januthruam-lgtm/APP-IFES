import React, { useState } from "react";
import {
  X,
  Castle,
  Star,
  Coins,
  Award,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Lock,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  Info,
} from "lucide-react";
import { CidadeTema } from "../types";
import { CIDADES_DATA, obterCidadePorId } from "../data/cidadesData";
import { EstadoCidadeUsuario } from "../services/cidadeService";
import { HorizontalScrollMenu } from "../../../components/ui/HorizontalScrollMenu";

interface MenuExclusivoVilaModalProps {
  isOpen: boolean;
  onClose: () => void;
  cidadeAtual: CidadeTema;
  estado: EstadoCidadeUsuario;
  saldoMoedas: number;
  somHabilitado: boolean;
  onAlternarSom: () => void;
  isFullScreen: boolean;
  onToggleFullScreen: () => void;
  onSelecionarCidade: (id: number) => void;
}

export const MenuExclusivoVilaModal: React.FC<MenuExclusivoVilaModalProps> = ({
  isOpen,
  onClose,
  cidadeAtual,
  estado,
  saldoMoedas,
  somHabilitado,
  onAlternarSom,
  isFullScreen,
  onToggleFullScreen,
  onSelecionarCidade,
}) => {
  const [abaAtiva, setAbaAtiva] = useState<"vilas" | "monumentos" | "recompensas">("vilas");

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-60 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92dvh] bg-slate-950 border-2 border-amber-500/50 rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho Dourado do Menu Exclusivo da Vila */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-950/80 via-slate-900 to-amber-950/80 border-b border-amber-500/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 flex items-center justify-center shadow-lg font-black">
              <Castle className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-lg text-white leading-tight">
                  Menu Exclusivo da Vila
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  Vila {cidadeAtual.id} de {CIDADES_DATA.length}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {cidadeAtual.nome} • {cidadeAtual.bioma}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Alternar Tela Cheia */}
            <button
              type="button"
              onClick={onToggleFullScreen}
              className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title={isFullScreen ? "Sair da Tela Cheia" : "Modo Tela Cheia"}
            >
              {isFullScreen ? (
                <Minimize2 className="w-4 h-4 text-amber-400" />
              ) : (
                <Maximize2 className="w-4 h-4 text-amber-400" />
              )}
            </button>

            {/* Alternar Som */}
            <button
              type="button"
              onClick={onAlternarSom}
              className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title={somHabilitado ? "Desativar Sons" : "Ativar Sons"}
            >
              {somHabilitado ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {/* Fechar Menu */}
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Abas do Menu da Vila */}
        <div className="px-5 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <HorizontalScrollMenu
            className="flex-1 min-w-0"
            innerClassName="flex items-center gap-1.5"
            buttonClassName="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border border-slate-700 transition cursor-pointer disabled:opacity-25 disabled:pointer-events-none"
            ariaLabel="Abas do menu da vila"
          >
            <button
              type="button"
              onClick={() => setAbaAtiva("vilas")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                abaAtiva === "vilas"
                  ? "bg-amber-500 text-slate-950 font-black shadow-md"
                  : "bg-slate-800 text-slate-300 hover:text-white"
              }`}
            >
              <Castle className="w-3.5 h-3.5" />
              <span>Mapa de Vilas ({CIDADES_DATA.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva("monumentos")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                abaAtiva === "monumentos"
                  ? "bg-amber-500 text-slate-950 font-black shadow-md"
                  : "bg-slate-800 text-slate-300 hover:text-white"
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              <span>Obras & Monumentos</span>
            </button>

            <button
              type="button"
              onClick={() => setAbaAtiva("recompensas")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                abaAtiva === "recompensas"
                  ? "bg-amber-500 text-slate-950 font-black shadow-md"
                  : "bg-slate-800 text-slate-300 hover:text-white"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Prêmios de Conclusão</span>
            </button>
          </HorizontalScrollMenu>

          <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-950 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold shrink-0">
            <span>🪙 {saldoMoedas}</span>
          </div>
        </div>

        {/* Conteúdo da Aba */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 min-h-0 custom-scrollbar overscroll-contain">
          {/* Aba 1: Mapa e Álbum de Vilas */}
          {abaAtiva === "vilas" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Complete todas as 5 construções no nível máximo (5/5★) para desbloquear a próxima vila e resgatar o baú de recompensas.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CIDADES_DATA.map((cidade) => {
                  const isAtual = cidade.id === cidadeAtual.id;
                  const isCompletada = estado.cidadesCompletadas.includes(cidade.id);
                  const isDesbloqueada =
                    cidade.id === 1 || estado.cidadesCompletadas.includes(cidade.id - 1);

                  // Calcula quantas estrelas foram obtidas nessa cidade
                  let estrelasCidade = 0;
                  cidade.monumentos.forEach((mon) => {
                    const niv = estado.construcoes[mon.id] || 1;
                    estrelasCidade += Math.min(5, niv);
                  });

                  return (
                    <div
                      key={cidade.id}
                      onClick={() => {
                        if (isDesbloqueada) {
                          onSelecionarCidade(cidade.id);
                          onClose();
                        }
                      }}
                      className={`p-3.5 rounded-2xl border transition flex flex-col justify-between ${
                        isAtual
                          ? "border-amber-400 bg-amber-500/10 shadow-lg ring-1 ring-amber-400/40"
                          : isDesbloqueada
                          ? "border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900 cursor-pointer"
                          : "border-slate-900 bg-slate-950/40 opacity-60 cursor-not-allowed"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-black text-sm text-white">
                              Vila {cidade.id}: {cidade.nome}
                            </h4>
                            {isCompletada ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : !isDesbloqueada ? (
                              <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            ) : null}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{cidade.subtitulo}</p>
                        </div>

                        <span className="text-[10px] font-mono font-bold text-amber-400 px-2 py-0.5 rounded-full bg-slate-950 border border-amber-500/30 shrink-0">
                          {estrelasCidade}/25★
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px]">
                        <span className="text-slate-400">
                          Prêmio: +{cidade.recompensaConclusao.moedas}🪙 / +{cidade.recompensaConclusao.xp} XP
                        </span>

                        {isAtual ? (
                          <span className="text-amber-400 font-bold">Vila Ativa</span>
                        ) : isDesbloqueada ? (
                          <span className="text-emerald-400 font-bold flex items-center gap-1">
                            <span>Ir para a Vila</span>
                            <ChevronRight className="w-3 h-3" />
                          </span>
                        ) : (
                          <span className="text-slate-500">Bloqueada</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Aba 2: Obras & Monumentos da Vila Ativa */}
          {abaAtiva === "monumentos" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Monumentos da <strong className="text-amber-300">{cidadeAtual.nome}</strong>. Cada obra pode ser evoluída até 5 estrelas conquistando materiais e avançando na disciplina.
              </p>

              <div className="space-y-2.5">
                {cidadeAtual.monumentos.map((monumento) => {
                  const nivelAtual = Math.max(1, estado.construcoes[monumento.id] || 1);
                  const isConcluido = nivelAtual >= 5;

                  return (
                    <div
                      key={monumento.id}
                      className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-black text-sm text-white">
                            {monumento.nome}
                          </h4>
                          {isConcluido && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/40">
                              Obra Completa
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{monumento.subtitulo}</p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Materiais: {monumento.materiaisPrincipais.join(", ")}
                        </p>
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((starIdx) => (
                            <span
                              key={starIdx}
                              className={`text-xs ${
                                starIdx <= nivelAtual ? "text-amber-400" : "text-slate-700"
                              }`}
                            >
                              ★
                            </span>
                          ))}
                        </div>
                        <span className="text-[11px] font-mono text-slate-400 mt-1">
                          {nivelAtual}/5 Estrelas
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Aba 3: Prêmios & Lore */}
          {abaAtiva === "recompensas" && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-transparent border border-amber-500/40">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-black text-base text-white">
                      Recompensa de Conclusão da Vila {cidadeAtual.id}
                    </h4>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Ao completar todas as 25 estrelas de todas as obras da {cidadeAtual.nome}:
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-center">
                    <Coins className="w-5 h-5 text-amber-400 mx-auto mb-1" />
                    <span className="text-xs text-slate-400 block">Moedas Recompensa</span>
                    <span className="text-base font-black font-mono text-amber-300">
                      +{cidadeAtual.recompensaConclusao.moedas}🪙
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-center">
                    <Award className="w-5 h-5 text-indigo-400 mx-auto mb-1" />
                    <span className="text-xs text-slate-400 block">XP Acadêmico</span>
                    <span className="text-base font-black font-mono text-indigo-300">
                      +{cidadeAtual.recompensaConclusao.xp} XP
                    </span>
                  </div>
                </div>

                <div className="mt-3 p-2.5 rounded-xl bg-slate-950/60 text-center">
                  <span className="text-[11px] text-slate-400 block">Título Honorário Desbloqueado:</span>
                  <span className="text-xs font-black text-amber-300">
                    "{cidadeAtual.recompensaConclusao.titulo}"
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-amber-400" />
                  <h5 className="font-bold text-xs text-white">Inspiração & Geografia</h5>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {cidadeAtual.inspiracao}. Cada vila representa um ecossistema e patrimônio cultural e científico integrado ao aprendizado no IFES.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé com Botão de Ação */}
        <div className="px-5 py-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Pressione ESC para fechar</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black transition cursor-pointer"
          >
            Voltar à Construção
          </button>
        </div>
      </div>
    </div>
  );
};
