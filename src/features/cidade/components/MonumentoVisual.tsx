import React from "react";
import { MonumentoDefinicao } from "../types";

interface MonumentoVisualProps {
  monumento: MonumentoDefinicao;
  nivel: number; // 1 a 5
  emConstrucao: boolean;
}

export const MonumentoVisual: React.FC<MonumentoVisualProps> = ({
  monumento,
  nivel,
  emConstrucao,
}) => {
  const estagio = Math.min(5, Math.max(1, nivel));
  const isConcluido = estagio >= 5;

  return (
    <div
      className={`relative flex items-center justify-center select-none w-32 h-32 sm:w-40 sm:h-40 md:w-44 md:h-44 transition-all duration-300 ${
        emConstrucao ? "scale-105 filter brightness-110" : "hover:scale-103"
      }`}
    >
      {/* 1. Sombra de Contato com o Terreno (Ambient Occlusion & Cast Shadow) */}
      {/* Dá a sensação de que o monumento está firmemente cravado na ilha, e não flutuando */}
      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4/5 h-6 sm:h-7 bg-slate-950/60 rounded-[100%] blur-[5px] pointer-events-none transform scale-y-60 -rotate-2" />
      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-3/5 h-3.5 bg-slate-950/75 rounded-[100%] blur-[2px] pointer-events-none" />

      {/* 2. Iluminação Atmosférica de Conclusão */}
      {isConcluido && (
        <div className="absolute inset-0 rounded-full bg-amber-400/15 blur-xl pointer-events-none animate-pulse" />
      )}

      {/* 3. Renderização Isométrica com Perspectiva e Iluminação Integrada */}
      <div className="relative z-10 w-full h-full flex items-center justify-center filter drop-shadow-[0_8px_10px_rgba(0,0,0,0.45)]">
        {renderizarMonumentoIsométrico(monumento.id, estagio)}
      </div>

      {/* 4. Partículas Douradas Discretas no Nível Máximo */}
      {isConcluido && !emConstrucao && (
        <div className="absolute -top-1 -right-1 pointer-events-none animate-bounce">
          <span className="text-sm drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]">✨</span>
        </div>
      )}
    </div>
  );
};

/* =========================================================================
   ROTEADOR DE RENDERIZAÇÃO ISOMÉTRICA DE MONUMENTOS
   ========================================================================= */
function renderizarMonumentoIsométrico(id: string, estagio: number): React.ReactElement {
  // Farol Náutico do Saber (Vila Litorânea)
  if (id.includes("farol")) {
    return <FarolNauticoIsométrico estagio={estagio} />;
  }

  // Centro de Biologia Marinha / Aquário (Vila Litorânea)
  if (id.includes("aquario")) {
    return <InstitutoMarinhoIsométrico estagio={estagio} />;
  }

  // Atracadouro das Caravelas / Píer (Vila Litorânea)
  if (id.includes("pier")) {
    return <AtracadouroNauticoIsométrico estagio={estagio} />;
  }

  // Mirante das Palmeiras / Gazebo (Vila Litorânea)
  if (id.includes("gazebo")) {
    return <MiranteTropicalIsométrico estagio={estagio} />;
  }

  // Capela da Enseada / Igreja (Vila Litorânea)
  if (id.includes("igreja")) {
    return <CapelaEnseadaIsométrico estagio={estagio} />;
  }

  // Convento & Biblioteca Histórica
  if (id.includes("convento") || id.includes("biblioteca")) {
    return <EdificioColonialIsométrico estagio={estagio} />;
  }

  // Chafariz / Praça Histórica
  if (id.includes("chafariz") || id.includes("praca")) {
    return <ChafarizImperialIsométrico estagio={estagio} />;
  }

  // Moinho da Montanha
  if (id.includes("moinho")) {
    return <MoinhoMontanhaIsométrico estagio={estagio} />;
  }

  // Domicílios Tecnológicos / Cidadela Futurista
  if (id.includes("domo") || id.includes("torres")) {
    return <DomoCientificoIsométrico estagio={estagio} />;
  }

  // Padrão Geral Isométrico com Estágios Ricos
  return <EdificioGenericoIsométrico estagio={estagio} />;
}

/* =========================================================================
   1. FAROL NÁUTICO ISOMÉTRICO (Imerso na Rocha e no Mar)
   ========================================================================= */
const FarolNauticoIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => {
  return (
    <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="farolLuzFeixe" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rochaGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="50%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient id="farolParede" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="45%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
        <linearGradient id="farolVermelho" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="50%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
      </defs>

      {/* Base de Rocha Natural Integrada ao Cenário */}
      <path
        d="M 35 132 Q 45 120 70 120 Q 95 118 125 128 Q 135 138 120 148 Q 80 152 40 144 Z"
        fill="url(#rochaGrad)"
      />
      {/* Detalhes de musgo e espuma do mar na base */}
      <ellipse cx="60" cy="140" rx="14" ry="4" fill="#0d9488" opacity="0.4" />
      <ellipse cx="105" cy="138" rx="16" ry="5" fill="#f8fafc" opacity="0.3" />

      {/* ESTÁGIO 1: Demarcação do Terreno e Estacas */}
      {estagio === 1 && (
        <g>
          {/* Estacas de madeira cravadas na rocha */}
          <line x1="56" y1="130" x2="56" y2="110" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="104" y1="130" x2="104" y2="110" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="80" y1="124" x2="80" y2="104" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          {/* Cordas náuticas amarradas */}
          <path d="M 56 114 Q 80 118 104 114" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="3 2" />
          {/* Caixa de ferramentas e planta na base */}
          <rect x="70" y="128" width="16" height="10" rx="1" fill="#b45309" stroke="#451a03" strokeWidth="1" />
        </g>
      )}

      {/* ESTÁGIO 2: Alicerces e Fundação de Pedra */}
      {estagio === 2 && (
        <g>
          <path d="M 52 130 L 60 102 L 100 102 L 108 130 Z" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
          <path d="M 60 102 L 80 94 L 100 102 Z" fill="#94a3b8" />
          {/* Andaimes de madeira laterais */}
          <line x1="48" y1="134" x2="48" y2="92" stroke="#b45309" strokeWidth="2" />
          <line x1="112" y1="134" x2="112" y2="92" stroke="#b45309" strokeWidth="2" />
          <line x1="46" y1="106" x2="114" y2="106" stroke="#b45309" strokeWidth="1.5" />
          {/* Barril de argamassa */}
          <rect x="74" y="126" width="12" height="14" rx="2" fill="#78350f" />
        </g>
      )}

      {/* ESTÁGIO 3: Fuste do Farol em Construção */}
      {estagio === 3 && (
        <g>
          {/* Corpo do Farol subindo */}
          <polygon points="56,130 64,68 96,68 104,130" fill="url(#farolParede)" stroke="#334155" strokeWidth="1.5" />
          <polygon points="59,108 61,88 99,88 101,108" fill="url(#farolVermelho)" />
          {/* Andaime de bambu e roldana no topo */}
          <line x1="60" y1="68" x2="60" y2="52" stroke="#b45309" strokeWidth="2" />
          <line x1="100" y1="68" x2="100" y2="52" stroke="#b45309" strokeWidth="2" />
          <line x1="58" y1="56" x2="102" y2="56" stroke="#b45309" strokeWidth="1.8" />
          <circle cx="80" cy="56" r="3" fill="#64748b" />
          <line x1="80" y1="56" x2="80" y2="76" stroke="#ca8a04" strokeWidth="1" strokeDasharray="2" />
        </g>
      )}

      {/* ESTÁGIO 4: Farol Quase Pronto com Mirante */}
      {estagio === 4 && (
        <g>
          <polygon points="56,130 66,46 94,46 104,130" fill="url(#farolParede)" stroke="#334155" strokeWidth="1.5" />
          <polygon points="58,112 61,90 99,90 102,112" fill="url(#farolVermelho)" />
          <polygon points="63,68 65,50 95,50 97,68" fill="url(#farolVermelho)" />
          {/* Mirante e cúpula básica */}
          <rect x="62" y="38" width="36" height="8" rx="2" fill="#334155" />
          <rect x="68" y="24" width="24" height="14" rx="2" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
          <path d="M 68 24 Q 80 14 92 24 Z" fill="#1e293b" />
        </g>
      )}

      {/* ESTÁGIO 5: Farol Resplandecente Completo (Masterpiece) */}
      {estagio >= 5 && (
        <g>
          {/* Corpo Cônico com Faixas Vermelhas e Brancas Isométricas */}
          <polygon points="56,130 67,42 93,42 104,130" fill="url(#farolParede)" stroke="#334155" strokeWidth="1.2" />
          <polygon points="58,112 61,88 99,88 102,112" fill="url(#farolVermelho)" />
          <polygon points="63,66 66,48 94,48 97,66" fill="url(#farolVermelho)" />

          {/* Porta de Carvalho na Base */}
          <path d="M 74 130 L 74 116 Q 80 112 86 116 L 86 130 Z" fill="#451a03" stroke="#270f03" strokeWidth="1" />

          {/* Janelas Vigia de Bronze */}
          <circle cx="80" cy="78" r="3.5" fill="#0284c7" stroke="#ca8a04" strokeWidth="1.2" />
          <circle cx="80" cy="100" r="3" fill="#0284c7" stroke="#ca8a04" strokeWidth="1" />

          {/* Varanda com Guarda-Corpo de Ferro Forjado */}
          <rect x="61" y="38" width="38" height="4" rx="1" fill="#1e293b" />
          <line x1="63" y1="38" x2="63" y2="34" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="72" y1="38" x2="72" y2="34" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="80" y1="38" x2="80" y2="34" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="88" y1="38" x2="88" y2="34" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="97" y1="38" x2="97" y2="34" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="62" y1="34" x2="98" y2="34" stroke="#0f172a" strokeWidth="1.5" />

          {/* Lanterna de Vidro com Fresnel Iluminada */}
          <rect x="67" y="20" width="26" height="14" rx="2" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
          <line x1="80" y1="20" x2="80" y2="34" stroke="#ca8a04" strokeWidth="1.5" />

          {/* Cúpula de Cobre com Catavento Dourado */}
          <path d="M 66 20 Q 80 8 94 20 Z" fill="#047857" stroke="#065f46" strokeWidth="1.2" />
          <line x1="80" y1="8" x2="80" y2="0" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
          <polygon points="80,1 90,4 80,7" fill="#f59e0b" />

          {/* Feixe de Luz Dourado Giratório */}
          <polygon points="80,27 158,10 155,50" fill="url(#farolLuzFeixe)" />
        </g>
      )}
    </svg>
  );
};

/* =========================================================================
   2. INSTITUTO MARINHO / DOMO AQUÁTICO (Integrado à Praia)
   ========================================================================= */
const InstitutoMarinhoIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => {
  return (
    <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="vidroDomo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.85" />
          <stop offset="40%" stopColor="#38bdf8" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#0284c7" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="areiaBase" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>

      {/* Base de Fundação e Areia da Praia */}
      <ellipse cx="80" cy="130" rx="55" ry="18" fill="#ca8a04" opacity="0.4" />
      <ellipse cx="80" cy="126" rx="50" ry="14" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />

      {estagio === 1 && (
        <g>
          {/* Terreno demarcado com estacas e fitas */}
          <polygon points="40,126 80,114 120,126 80,136" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 2" />
          <circle cx="40" cy="126" r="3" fill="#ef4444" />
          <circle cx="80" cy="114" r="3" fill="#ef4444" />
          <circle cx="120" cy="126" r="3" fill="#ef4444" />
          <circle cx="80" cy="136" r="3" fill="#ef4444" />
          <rect x="74" y="118" width="12" height="12" fill="#78350f" rx="1" />
        </g>
      )}

      {estagio === 2 && (
        <g>
          {/* Tanques escavados e concreto */}
          <ellipse cx="80" cy="118" rx="42" ry="16" fill="#0284c7" opacity="0.6" stroke="#0369a1" strokeWidth="2" />
          <rect x="70" y="100" width="20" height="20" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
          <line x1="38" y1="120" x2="38" y2="90" stroke="#b45309" strokeWidth="2" />
          <line x1="122" y1="120" x2="122" y2="90" stroke="#b45309" strokeWidth="2" />
        </g>
      )}

      {estagio === 3 && (
        <g>
          {/* Estrutura de arcos de madeira/aço do domo */}
          <path d="M 42 122 Q 80 48 118 122 Z" fill="none" stroke="#0284c7" strokeWidth="3" />
          <path d="M 54 122 Q 80 62 106 122 Z" fill="none" stroke="#38bdf8" strokeWidth="2" />
          <line x1="80" y1="52" x2="80" y2="124" stroke="#0284c7" strokeWidth="2" />
          <rect x="72" y="110" width="16" height="18" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
        </g>
      )}

      {estagio === 4 && (
        <g>
          {/* Domo semi-envidraçado */}
          <path d="M 40 122 Q 80 44 120 122 Z" fill="url(#vidroDomo)" stroke="#0369a1" strokeWidth="2" />
          <path d="M 50 100 Q 80 60 110 100" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.6" />
          <rect x="70" y="110" width="20" height="18" rx="2" fill="#ffffff" stroke="#0284c7" strokeWidth="2" />
        </g>
      )}

      {estagio >= 5 && (
        <g>
          {/* Domo Envidraçado Completo com Vida Marinha */}
          <path d="M 38 122 Q 80 38 122 122 Z" fill="url(#vidroDomo)" stroke="#0284c7" strokeWidth="2" />

          {/* Arcos Estruturais Dourados */}
          <path d="M 38 122 Q 80 38 122 122" fill="none" stroke="#ca8a04" strokeWidth="2.5" />
          <path d="M 50 122 Q 80 50 110 122" fill="none" stroke="#facc15" strokeWidth="1.5" opacity="0.8" />
          <line x1="80" y1="40" x2="80" y2="126" stroke="#ca8a04" strokeWidth="2" />

          {/* Brilhos de Luz no Vidro */}
          <path d="M 54 68 Q 66 52 76 56" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />

          {/* Silhueta de Peixes e Tartaruga no Aquário */}
          <ellipse cx="68" cy="85" rx="5" ry="2.5" fill="#f59e0b" />
          <polygon points="63,85 59,82 59,88" fill="#f59e0b" />
          <ellipse cx="94" cy="78" rx="6" ry="3" fill="#10b981" />

          {/* Entrada de Mármore Branco com Bandeira */}
          <rect x="68" y="110" width="24" height="20" rx="2" fill="#f8fafc" stroke="#0284c7" strokeWidth="2" />
          <path d="M 74 130 L 74 118 Q 80 114 86 118 L 86 130 Z" fill="#0369a1" />
          <line x1="80" y1="40" x2="80" y2="28" stroke="#0284c7" strokeWidth="2" />
          <polygon points="80,29 92,34 80,39" fill="#38bdf8" />
        </g>
      )}
    </svg>
  );
};

/* =========================================================================
   3. ATRACADOURO / PÍER DAS CARAVELAS (Cravado na Água)
   ========================================================================= */
const AtracadouroNauticoIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => {
  return (
    <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="madeiraPier" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>

      {/* Ondas e Reflexos na Água */}
      <ellipse cx="80" cy="138" rx="55" ry="12" fill="#0284c7" opacity="0.3" />
      <path d="M 30 140 Q 55 136 80 140 Q 105 144 130 140" fill="none" stroke="#bae6fd" strokeWidth="1.5" opacity="0.6" />

      {estagio === 1 && (
        <g>
          {/* Troncos de eucalipto cravados */}
          <line x1="45" y1="120" x2="45" y2="145" stroke="#451a03" strokeWidth="4" strokeLinecap="round" />
          <line x1="80" y1="120" x2="80" y2="148" stroke="#451a03" strokeWidth="4" strokeLinecap="round" />
          <line x1="115" y1="120" x2="115" y2="145" stroke="#451a03" strokeWidth="4" strokeLinecap="round" />
          <line x1="45" y1="124" x2="115" y2="124" stroke="#d97706" strokeWidth="2" strokeDasharray="3" />
        </g>
      )}

      {estagio === 2 && (
        <g>
          {/* Pilares com vigas longitudinais */}
          <line x1="45" y1="118" x2="45" y2="146" stroke="#451a03" strokeWidth="4" />
          <line x1="80" y1="118" x2="80" y2="148" stroke="#451a03" strokeWidth="4" />
          <line x1="115" y1="118" x2="115" y2="146" stroke="#451a03" strokeWidth="4" />
          <polygon points="35,124 125,124 115,114 45,114" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
        </g>
      )}

      {estagio >= 3 && estagio <= 4 && (
        <g>
          <line x1="42" y1="120" x2="42" y2="146" stroke="#451a03" strokeWidth="4" />
          <line x1="78" y1="120" x2="78" y2="148" stroke="#451a03" strokeWidth="4" />
          <line x1="118" y1="120" x2="118" y2="146" stroke="#451a03" strokeWidth="4" />
          {/* Tablado de madeira completo com cabeços */}
          <polygon points="30,126 130,126 120,108 40,108" fill="url(#madeiraPier)" stroke="#78350f" strokeWidth="2" />
          {/* Lampião no píer */}
          <line x1="40" y1="108" x2="40" y2="84" stroke="#1e293b" strokeWidth="2" />
          <circle cx="40" cy="84" r="3" fill="#facc15" />
        </g>
      )}

      {estagio >= 5 && (
        <g>
          {/* Pilares cravados na água com espuma marítima */}
          <line x1="38" y1="122" x2="38" y2="148" stroke="#451a03" strokeWidth="4.5" />
          <line x1="78" y1="122" x2="78" y2="150" stroke="#451a03" strokeWidth="4.5" />
          <line x1="122" y1="122" x2="122" y2="148" stroke="#451a03" strokeWidth="4.5" />
          <ellipse cx="38" cy="148" rx="6" ry="2" fill="#f8fafc" opacity="0.6" />
          <ellipse cx="78" cy="150" rx="6" ry="2" fill="#f8fafc" opacity="0.6" />
          <ellipse cx="122" cy="148" rx="6" ry="2" fill="#f8fafc" opacity="0.6" />

          {/* Tablado de Madeira Nobre com Pranchas */}
          <polygon points="26,126 134,126 122,104 38,104" fill="url(#madeiraPier)" stroke="#78350f" strokeWidth="2" />
          {/* Linhas de tábuas de madeira */}
          <line x1="48" y1="126" x2="56" y2="104" stroke="#78350f" strokeWidth="1" />
          <line x1="72" y1="126" x2="78" y2="104" stroke="#78350f" strokeWidth="1" />
          <line x1="96" y1="126" x2="100" y2="104" stroke="#78350f" strokeWidth="1" />
          <line x1="116" y1="126" x2="118" y2="104" stroke="#78350f" strokeWidth="1" />

          {/* Cabeços de amarração de bronze */}
          <rect x="34" y="118" width="6" height="8" rx="1" fill="#f59e0b" stroke="#78350f" strokeWidth="1" />
          <rect x="120" y="118" width="6" height="8" rx="1" fill="#f59e0b" stroke="#78350f" strokeWidth="1" />

          {/* Caravela Científica / Veleiro Ancorado */}
          <path d="M 68 114 Q 90 128 116 114 L 112 102 L 72 102 Z" fill="#9a3412" stroke="#431407" strokeWidth="1.5" />
          {/* Mastro e Vela Branca Aberta */}
          <line x1="92" y1="102" x2="92" y2="54" stroke="#451a03" strokeWidth="2.5" />
          <polygon points="93,58 122,78 93,86" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          <polygon points="92,54 104,50 92,46" fill="#ef4444" />

          {/* Lampiões Dourados Iluminados */}
          <line x1="32" y1="112" x2="32" y2="88" stroke="#1e293b" strokeWidth="2" />
          <circle cx="32" cy="88" r="3.5" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
          <circle cx="32" cy="88" r="8" fill="#facc15" opacity="0.3" />
        </g>
      )}
    </svg>
  );
};

/* =========================================================================
   4. MIRANTE TROPICAL / GAZEBO (Integrado à Vegetação e Areia)
   ========================================================================= */
const MiranteTropicalIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => {
  return (
    <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="palhaTeto" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
      </defs>

      {/* Sombra e folhagens tropicais na base */}
      <ellipse cx="80" cy="132" rx="46" ry="14" fill="#15803d" opacity="0.35" />
      <circle cx="48" cy="130" r="10" fill="#16a34a" opacity="0.6" />
      <circle cx="112" cy="130" r="10" fill="#16a34a" opacity="0.6" />

      {estagio <= 2 && (
        <g>
          {/* Deque inicial e estacas */}
          <polygon points="45,126 115,126 105,114 55,114" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
          <line x1="56" y1="126" x2="56" y2="98" stroke="#78350f" strokeWidth="3" />
          <line x1="104" y1="126" x2="104" y2="98" stroke="#78350f" strokeWidth="3" />
        </g>
      )}

      {estagio >= 3 && estagio <= 4 && (
        <g>
          {/* Plataforma e pilares de madeira com cobertura inicial */}
          <polygon points="40,126 120,126 110,110 50,110" fill="#d97706" stroke="#78350f" strokeWidth="2" />
          <line x1="52" y1="120" x2="52" y2="82" stroke="#78350f" strokeWidth="3.5" />
          <line x1="108" y1="120" x2="108" y2="82" stroke="#78350f" strokeWidth="3.5" />
          <polygon points="36,82 80,48 124,82" fill="url(#palhaTeto)" stroke="#78350f" strokeWidth="2" />
        </g>
      )}

      {estagio >= 5 && (
        <g>
          {/* Deque Octogonal Polido */}
          <polygon points="36,128 124,128 114,106 46,106" fill="#d97706" stroke="#78350f" strokeWidth="2" />
          {/* Degrau de entrada */}
          <polygon points="65,134 95,134 92,128 68,128" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />

          {/* Pilares de Eucalipto Tratado */}
          <line x1="50" y1="120" x2="50" y2="76" stroke="#5a2e0e" strokeWidth="4" strokeLinecap="round" />
          <line x1="72" y1="114" x2="72" y2="72" stroke="#5a2e0e" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="88" y1="114" x2="88" y2="72" stroke="#5a2e0e" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="110" y1="120" x2="110" y2="76" stroke="#5a2e0e" strokeWidth="4" strokeLinecap="round" />

          {/* Guarda-corpo com floreiras de orquídeas */}
          <line x1="50" y1="102" x2="110" y2="102" stroke="#78350f" strokeWidth="2" />
          <rect x="52" y="98" width="14" height="6" rx="1" fill="#15803d" />
          <rect x="94" y="98" width="14" height="6" rx="1" fill="#15803d" />
          <circle cx="56" cy="98" r="2.5" fill="#f43f5e" />
          <circle cx="62" cy="98" r="2.5" fill="#fbbf24" />
          <circle cx="98" cy="98" r="2.5" fill="#f43f5e" />

          {/* Rede de Descanso Confortável Suspensa */}
          <path d="M 52 108 Q 80 120 108 108" fill="none" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />

          {/* Teto Cônico de Piaçava com Trançado e Beiral Rústico */}
          <polygon points="30,80 80,34 130,80" fill="url(#palhaTeto)" stroke="#78350f" strokeWidth="2" />
          <polygon points="34,80 80,42 126,80" fill="#f59e0b" opacity="0.6" />
          {/* Franjas do telhado de palha */}
          <path d="M 30 80 L 34 86 L 42 80 L 50 86 L 58 80 L 66 86 L 74 80 L 82 86 L 90 80 L 98 86 L 106 80 L 114 86 L 122 80 L 128 86 L 130 80" fill="#d97706" stroke="#78350f" strokeWidth="1" />

          {/* Pináculo Dourado no Topo */}
          <line x1="80" y1="34" x2="80" y2="24" stroke="#ca8a04" strokeWidth="2.5" />
          <circle cx="80" cy="24" r="3" fill="#facc15" />
        </g>
      )}
    </svg>
  );
};

/* =========================================================================
   5. CAPELA HISTÓRICA DA ENSEADA (Colina Colonial)
   ========================================================================= */
const CapelaEnseadaIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => {
  return (
    <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="telhaBarro" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ea580c" />
          <stop offset="50%" stopColor="#c2410c" />
          <stop offset="100%" stopColor="#7c2d12" />
        </linearGradient>
        <linearGradient id="paredeCal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>

      {/* Platô na colina e pedras históricas */}
      <ellipse cx="80" cy="132" rx="52" ry="16" fill="#334155" opacity="0.45" />

      {estagio <= 2 && (
        <g>
          <path d="M 44 126 L 50 94 L 110 94 L 116 126 Z" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
          <line x1="40" y1="128" x2="40" y2="80" stroke="#b45309" strokeWidth="2" />
          <line x1="120" y1="128" x2="120" y2="80" stroke="#b45309" strokeWidth="2" />
        </g>
      )}

      {estagio >= 3 && estagio <= 4 && (
        <g>
          {/* Nave da igreja e telhado colonial inicial */}
          <polygon points="46,128 50,78 110,78 114,128" fill="url(#paredeCal)" stroke="#334155" strokeWidth="1.8" />
          <polygon points="40,78 80,48 120,78" fill="url(#telhaBarro)" stroke="#7c2d12" strokeWidth="2" />
          <path d="M 72 128 L 72 106 Q 80 100 88 106 L 88 128 Z" fill="#14532d" />
        </g>
      )}

      {estagio >= 5 && (
        <g>
          {/* Nave Principal Caiada de Branco Colonial */}
          <polygon points="42,128 46,72 114,72 118,128" fill="url(#paredeCal)" stroke="#334155" strokeWidth="1.8" />

          {/* Frontão Barroco com Volutas e Cornija */}
          <polygon points="36,74 80,42 124,74" fill="url(#telhaBarro)" stroke="#7c2d12" strokeWidth="2" />
          <polygon points="42,72 80,44 118,72" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" />

          {/* Torre Sineira com Sino de Bronze */}
          <rect x="68" y="24" width="24" height="22" rx="2" fill="url(#paredeCal)" stroke="#334155" strokeWidth="1.5" />
          {/* Abertura em Arco do Sino */}
          <path d="M 75 42 L 75 32 Q 80 28 85 32 L 85 42 Z" fill="#0f172a" />
          <circle cx="80" cy="34" r="3.5" fill="#f59e0b" stroke="#78350f" strokeWidth="0.8" />
          {/* Cúpula Piramidal da Torre com Cruz de Ferro */}
          <polygon points="66,24 80,10 94,24" fill="url(#telhaBarro)" stroke="#7c2d12" strokeWidth="1.5" />
          <line x1="80" y1="10" x2="80" y2="0" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          <line x1="76" y1="4" x2="84" y2="4" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />

          {/* Porta Principal em Madeira Nobre Verde Colonial */}
          <path d="M 70 128 L 70 100 Q 80 92 90 100 L 90 128 Z" fill="#166534" stroke="#14532d" strokeWidth="1.5" />
          <circle cx="78" cy="112" r="1.5" fill="#f59e0b" />
          <circle cx="82" cy="112" r="1.5" fill="#f59e0b" />

          {/* Janelas em Arco Laterais */}
          <path d="M 52 104 L 52 86 Q 57 80 62 86 L 62 104 Z" fill="#166534" stroke="#14532d" strokeWidth="1.2" />
          <path d="M 98 104 L 98 86 Q 103 80 108 86 L 108 104 Z" fill="#166534" stroke="#14532d" strokeWidth="1.2" />

          {/* Óculo Central com Vidro Azul e Cruz */}
          <circle cx="80" cy="60" r="6" fill="#0284c7" stroke="#ca8a04" strokeWidth="1.5" />
          <line x1="80" y1="54" x2="80" y2="66" stroke="#ca8a04" strokeWidth="1" />
          <line x1="74" y1="60" x2="86" y2="60" stroke="#ca8a04" strokeWidth="1" />

          {/* Escadaria de Pedra e Lanternas de Parede */}
          <polygon points="62,134 98,134 94,128 66,128" fill="#64748b" stroke="#334155" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
};

/* =========================================================================
   6. EDIFÍCIO COLONIAL HISTÓRICO
   ========================================================================= */
const EdificioColonialIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="80" cy="132" rx="50" ry="16" fill="#334155" opacity="0.4" />
    <polygon points="36,126 42,66 118,66 124,126" fill="#f8fafc" stroke="#334155" strokeWidth="2" />
    <polygon points="32,68 80,36 128,68" fill="#c2410c" stroke="#7c2d12" strokeWidth="2" />
    <path d="M 70 126 L 70 98 Q 80 92 90 98 L 90 126 Z" fill="#15803d" stroke="#14532d" strokeWidth="1.5" />
    <circle cx="80" cy="54" r="5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
  </svg>
);

/* =========================================================================
   7. CHAFARIZ IMPERIAL
   ========================================================================= */
const ChafarizImperialIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="80" cy="130" rx="48" ry="16" fill="#0284c7" opacity="0.4" />
    <ellipse cx="80" cy="124" rx="42" ry="12" fill="#94a3b8" stroke="#475569" strokeWidth="2" />
    <ellipse cx="80" cy="120" rx="36" ry="9" fill="#38bdf8" />
    <rect x="74" y="80" width="12" height="42" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.8" />
    <ellipse cx="80" cy="80" rx="22" ry="7" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
    <ellipse cx="80" cy="78" rx="18" ry="5" fill="#38bdf8" />
    <path d="M 80 50 Q 80 62 80 78" fill="none" stroke="#bae6fd" strokeWidth="2.5" />
  </svg>
);

/* =========================================================================
   8. MOINHO DE ÁGUA DA MONTANHA
   ========================================================================= */
const MoinhoMontanhaIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="80" cy="132" rx="50" ry="15" fill="#1e293b" opacity="0.45" />
    <polygon points="36,128 42,70 102,70 108,128" fill="#78350f" stroke="#451a03" strokeWidth="2" />
    <polygon points="32,72 72,40 112,72" fill="#9a3412" stroke="#431407" strokeWidth="2" />
    <circle cx="120" cy="110" r="24" fill="none" stroke="#b45309" strokeWidth="4" />
    <circle cx="120" cy="110" r="6" fill="#451a03" />
    <line x1="96" y1="110" x2="144" y2="110" stroke="#78350f" strokeWidth="2.5" />
    <line x1="120" y1="86" x2="120" y2="134" stroke="#78350f" strokeWidth="2.5" />
  </svg>
);

/* =========================================================================
   9. DOMO CIENTÍFICO FUTURISTA
   ========================================================================= */
const DomoCientificoIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="80" cy="130" rx="52" ry="16" fill="#047857" opacity="0.35" />
    <path d="M 36,126 Q 80,36 124,126 Z" fill="#064e3b" opacity="0.8" stroke="#10b981" strokeWidth="2.5" />
    <line x1="80" y1="40" x2="80" y2="126" stroke="#34d399" strokeWidth="1.8" />
    <ellipse cx="80" cy="118" rx="14" ry="14" fill="#059669" stroke="#6ee7b7" strokeWidth="2" />
  </svg>
);

/* =========================================================================
   10. EDIFÍCIO GENÉRICO ISOMÉTRICO COM PERSPECTIVA
   ========================================================================= */
const EdificioGenericoIsométrico: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 160 160" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="80" cy="130" rx="48" ry="15" fill="#0f172a" opacity="0.4" />
    <polygon points="40,126 46,74 114,74 120,126" fill="#f8fafc" stroke="#334155" strokeWidth="2" />
    <polygon points="36,76 80,44 124,76" fill="#ea580c" stroke="#9a3412" strokeWidth="2" />
    <rect x="72" y="104" width="16" height="22" rx="2" fill="#78350f" />
    <line x1="80" y1="44" x2="80" y2="28" stroke="#ca8a04" strokeWidth="2" />
    <circle cx="80" cy="28" r="3" fill="#facc15" />
  </svg>
);
