import React, { useRef } from "react";
import { CidadeTema } from "../types";
import { MonumentoVisual } from "./MonumentoVisual";
import { BotaoConstruirMonumento } from "./BotaoConstruirMonumento";
import { AnimacaoFerramentasObra } from "./AnimacaoFerramentasObra";
import { obterCustoEstagio } from "../data/cidadesData";

interface CenarioMundoCidadeProps {
  cidade: CidadeTema;
  construcoesNiveis: Record<string, number>;
  construcaoEmEvolucao: string | null;
  saldoMoedas: number;
  onConstruir: (monumentoId: string) => void;
  isFullScreen?: boolean;
}

export const CenarioMundoCidade: React.FC<CenarioMundoCidadeProps> = ({
  cidade,
  construcoesNiveis,
  construcaoEmEvolucao,
  saldoMoedas,
  onConstruir,
  isFullScreen = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div
      className={`relative w-full overflow-hidden select-none group ${
        isFullScreen
          ? "h-full flex-1 rounded-none border-none shadow-none bg-slate-950 flex items-center justify-center"
          : "rounded-3xl shadow-2xl border-2 sm:border-3 border-amber-500/40 bg-slate-950"
      }`}
    >
      {/* Viewport do Cenário da Cidade: Em tela cheia expande 100%, em modo padrão mantém proporção 16:9 */}
      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden ${
          isFullScreen
            ? "h-full min-h-[500px]"
            : "aspect-[16/10] sm:aspect-[16/9] min-h-[380px] sm:min-h-[480px] lg:min-h-[540px] max-h-[720px]"
        }`}
      >
        {/* 1. Imagem Panorâmica de Fundo de Alta Resolução da Ilha/Vila */}
        <img
          src={cidade.cenarioImg}
          alt={cidade.cenarioAlt}
          className="w-full h-full object-cover object-center transform scale-101 group-hover:scale-102 transition-transform duration-1000 ease-out"
          draggable={false}
        />

        {/* 2. Efeitos Atmosféricos, Gradientes de Céu e Profundidade */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-slate-950/40 pointer-events-none" />
        <div className="absolute inset-0 bg-amber-500/5 mix-blend-overlay pointer-events-none" />

        {/* Nuvens Animadas Flutuando Suavemente no Céu */}
        <div className="absolute top-2 left-0 right-0 h-16 pointer-events-none opacity-45 overflow-hidden">
          <div className="w-[200%] h-full flex items-center justify-around animate-pulse">
            <span className="text-3xl filter blur-xs">☁️</span>
            <span className="text-2xl filter blur-xs">☁️</span>
            <span className="text-4xl filter blur-xs">☁️</span>
          </div>
        </div>

        {/* 3. Renderização dos Monumentos Integrados Diretamente na Paisagem */}
        {/* Cada monumento tem o Botão Circular com Ícone de Martelo e Serrote */}
        {cidade.monumentos.map((monumento) => {
          const nivelAtual = Math.max(1, construcoesNiveis[monumento.id] || 1);
          const proximoEstagio = nivelAtual + 1;
          const custoProximo = obterCustoEstagio(cidade.id, proximoEstagio);
          const isEvoluindo = construcaoEmEvolucao === monumento.id;

          return (
            <div
              key={monumento.id}
              style={{
                left: `${monumento.posicao.x}%`,
                top: `${monumento.posicao.y}%`,
                transform: `translate(-50%, -85%) scale(${monumento.escala})`,
                zIndex: isEvoluindo ? 50 : Math.round(monumento.posicao.y),
              }}
              className="absolute flex flex-col items-center transition-transform duration-200 pointer-events-auto"
            >
              {/* O Monumento: Visão Limpa e Desobstruída */}
              <div className="relative">
                <MonumentoVisual
                  monumento={monumento}
                  nivel={nivelAtual}
                  emConstrucao={isEvoluindo}
                />

                {/* Animação de Ferramentas Ativa Durante a Obra */}
                {isEvoluindo && (
                  <AnimacaoFerramentasObra custoMoedas={custoProximo} />
                )}
              </div>

              {/* Botão de Construção Circular Exclusivo com Martelo e Serrote */}
              <BotaoConstruirMonumento
                monumento={monumento}
                nivelAtual={nivelAtual}
                custoProximo={custoProximo}
                saldoMoedas={saldoMoedas}
                isEvoluindo={isEvoluindo}
                onConstruir={() => onConstruir(monumento.id)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
