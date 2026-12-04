import React, { useRef, useState } from "react";
import { CidadeTema, MonumentoDefinicao } from "../types";
import { MonumentoVisual } from "./MonumentoVisual";
import { BotaoConstruirMonumento } from "./BotaoConstruirMonumento";
import { AnimacaoFerramentasObra } from "./AnimacaoFerramentasObra";
import { PainelInspecaoMonumento } from "./PainelInspecaoMonumento";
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
  const [monumentoInspecionado, setMonumentoInspecionado] =
    useState<MonumentoDefinicao | null>(null);

  // Navegar entre monumentos dentro do modal de inspeção
  const handleNavegarMonumento = (direcao: "anterior" | "proximo") => {
    if (!monumentoInspecionado) return;
    const indiceAtual = cidade.monumentos.findIndex(
      (m) => m.id === monumentoInspecionado.id
    );
    if (indiceAtual === -1) return;

    if (direcao === "anterior") {
      const novoIndice =
        (indiceAtual - 1 + cidade.monumentos.length) % cidade.monumentos.length;
      setMonumentoInspecionado(cidade.monumentos[novoIndice]);
    } else {
      const novoIndice = (indiceAtual + 1) % cidade.monumentos.length;
      setMonumentoInspecionado(cidade.monumentos[novoIndice]);
    }
  };

  const indiceInspecionado = monumentoInspecionado
    ? cidade.monumentos.findIndex((m) => m.id === monumentoInspecionado.id)
    : -1;

  return (
    <div
      className={`relative w-full overflow-hidden select-none group ${
        isFullScreen
          ? "h-full flex-1 rounded-none border-none shadow-none bg-slate-950 flex items-center justify-center"
          : "rounded-3xl shadow-2xl border border-amber-500/30 bg-slate-950"
      }`}
    >
      {/* Viewport do Cenário da Cidade: Proporção bloqueada 16:9/16:10 respeitando o tamanho do cenário e da página */}
      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden ${
          isFullScreen
            ? "h-full min-h-[460px]"
            : "aspect-[16/10] sm:aspect-[16/9] min-h-[340px] sm:min-h-[420px] max-h-[64vh]"
        }`}
      >
        {/* 1. Imagem Panorâmica de Fundo de Alta Resolução da Ilha/Vila */}
        <img
          src={cidade.cenarioImg}
          alt={cidade.cenarioAlt}
          className="w-full h-full object-cover object-center transform scale-100 group-hover:scale-[1.01] transition-transform duration-1000 ease-out"
          draggable={false}
        />

        {/* 2. Efeitos Atmosféricos, Gradientes de Céu e Profundidade */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/30 pointer-events-none" />
        <div className="absolute inset-0 bg-amber-500/5 mix-blend-overlay pointer-events-none" />

        {/* 3. Renderização dos Monumentos Integrados Diretamente na Paisagem */}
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
                transform: `translate(-50%, -75%) scale(${monumento.escala})`,
                zIndex: isEvoluindo ? 50 : Math.round(monumento.posicao.y),
              }}
              className="absolute flex flex-col items-center transition-transform duration-200 pointer-events-auto"
            >
              {/* O Monumento: Clicável para Inspecionar ou Construir */}
              <div
                className="relative cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
                onClick={() => setMonumentoInspecionado(monumento)}
                title={`Clique para inspecionar ${monumento.nome} (Nível ${nivelAtual}/5)`}
              >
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

              {/* Pin de Construção Compacto HUD */}
              <BotaoConstruirMonumento
                monumento={monumento}
                nivelAtual={nivelAtual}
                custoProximo={custoProximo}
                saldoMoedas={saldoMoedas}
                isEvoluindo={isEvoluindo}
                onConstruir={() => onConstruir(monumento.id)}
                onInspecionar={() => setMonumentoInspecionado(monumento)}
              />
            </div>
          );
        })}
      </div>

      {/* 4. Painel de Inspeção e Detalhes do Monumento Selecionado */}
      {monumentoInspecionado && (
        <PainelInspecaoMonumento
          monumento={monumentoInspecionado}
          cidade={cidade}
          nivelAtual={Math.max(
            1,
            construcoesNiveis[monumentoInspecionado.id] || 1
          )}
          saldoMoedas={saldoMoedas}
          isEvoluindo={construcaoEmEvolucao === monumentoInspecionado.id}
          onConstruir={(id) => onConstruir(id)}
          onFechar={() => setMonumentoInspecionado(null)}
          onNavegarMonumento={handleNavegarMonumento}
          indiceAtual={indiceInspecionado}
          totalMonumentos={cidade.monumentos.length}
        />
      )}
    </div>
  );
};
