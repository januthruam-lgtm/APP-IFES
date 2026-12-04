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
      title={`${monumento.nome} - Nível ${nivel}/5`}
      className={`relative flex items-center justify-center select-none w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 lg:w-22 lg:h-22 transition-all duration-200 ${
        emConstrucao
          ? "scale-105 filter brightness-120 drop-shadow-[0_0_12px_rgba(251,191,36,0.9)]"
          : "hover:scale-105 cursor-pointer hover:drop-shadow-[0_0_10px_rgba(251,191,36,0.6)]"
      }`}
    >
      {/* 1. Sombra Suave de Contato com o Terreno no Cenário */}
      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-3/4 h-3 bg-slate-950/60 rounded-[100%] blur-[3px] pointer-events-none" />

      {/* 2. Halo Atmosférico de Conclusão / Obra-Prima (Nível 5) */}
      {isConcluido && (
        <div className="absolute inset-0 rounded-full bg-amber-400/20 blur-md pointer-events-none animate-pulse" />
      )}

      {/* 3. Aprimoramento Arquitetônico Isométrico: Altera Cores e Forma Conforme o Nível */}
      <div className="relative z-10 w-full h-full flex items-center justify-center filter drop-shadow-[0_4px_6px_rgba(0,0,0,0.4)]">
        {renderizarAprimoramentoArquitetonico(monumento.id, estagio)}
      </div>

      {/* 4. Partículas Douradas no Nível Máximo */}
      {isConcluido && !emConstrucao && (
        <div className="absolute -top-1 -right-1 pointer-events-none animate-bounce">
          <span className="text-xs drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]">✨</span>
        </div>
      )}
    </div>
  );
};

/* =========================================================================
   ROTEADOR DE APRIMORAMENTOS ARQUITETÔNICOS
   Cada monumento adapta seu design, forma e cores conforme o estágio 1 a 5.
   ========================================================================= */
export function renderizarAprimoramentoArquitetonico(
  id: string,
  estagio: number
): React.ReactElement {
  const chave = (id || "").toLowerCase();

  // Vila Litorânea
  if (chave.includes("farol")) return <FarolAprimoramento estagio={estagio} />;
  if (chave.includes("aquario")) return <AquarioAprimoramento estagio={estagio} />;
  if (chave.includes("pier")) return <PierAprimoramento estagio={estagio} />;
  if (chave.includes("gazebo")) return <GazeboAprimoramento estagio={estagio} />;
  if (chave.includes("igreja") || chave.includes("capela"))
    return <CapelaAprimoramento estagio={estagio} />;

  // Vila Histórica
  if (chave.includes("convento")) return <ConventoAprimoramento estagio={estagio} />;
  if (chave.includes("chafariz")) return <ChafarizAprimoramento estagio={estagio} />;
  if (chave.includes("biblioteca") || chave.includes("manuscritos"))
    return <ManuscritosAprimoramento estagio={estagio} />;
  if (chave.includes("ponte")) return <PonteAprimoramento estagio={estagio} />;
  if (chave.includes("torre")) return <TorreAprimoramento estagio={estagio} />;

  // Metrópole Tech
  if (chave.includes("domo") || chave.includes("biocupula"))
    return <BiocupulaAprimoramento estagio={estagio} />;
  if (chave.includes("torres")) return <TorresAprimoramento estagio={estagio} />;
  if (chave.includes("monotrilho") || chave.includes("maglev"))
    return <MaglevAprimoramento estagio={estagio} />;
  if (chave.includes("drones")) return <DronesAprimoramento estagio={estagio} />;
  if (chave.includes("praca") || chave.includes("agora"))
    return <AgoraAprimoramento estagio={estagio} />;

  // Vila da Montanha
  if (chave.includes("moinho")) return <MoinhoAprimoramento estagio={estagio} />;
  if (chave.includes("pedra_azul") || chave.includes("mirante"))
    return <MirantePedraAzulAprimoramento estagio={estagio} />;
  if (chave.includes("cachoeira")) return <CachoeiraAprimoramento estagio={estagio} />;
  if (chave.includes("agroecologia")) return <AgroecologiaAprimoramento estagio={estagio} />;
  if (chave.includes("chale")) return <ChaleAprimoramento estagio={estagio} />;

  // Fallback
  return <FarolAprimoramento estagio={estagio} />;
}

// Aliases para compatibilidade com componentes legado
export const renderizarMonumentoIsométrico = renderizarAprimoramentoArquitetonico;
export const renderizarMonumentoIsométrico = renderizarAprimoramentoArquitetonico;
export const renderizarMonumentoIsometrico = renderizarAprimoramentoArquitetonico;

/* =========================================================================
   1. FAROL NÁUTICO DO SABER
   Cores e Forma: Estacas -> Alvenaria cinza -> Faixas Náuticas Vermelha/Branca -> Cúpula de Latão -> Feixe de Luz Giratório
   ========================================================================= */
export const FarolAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="farolLuz" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#fef08a" stopOpacity="0.85" />
        <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
      </linearGradient>
    </defs>

    {/* Nível 1: Demarcação e Andaimes de Base */}
    {estagio === 1 && (
      <g>
        <ellipse cx="50" cy="85" rx="25" ry="8" fill="#475569" opacity="0.6" />
        <line x1="38" y1="84" x2="38" y2="60" stroke="#b45309" strokeWidth="2.5" />
        <line x1="62" y1="84" x2="62" y2="60" stroke="#b45309" strokeWidth="2.5" />
        <line x1="36" y1="65" x2="64" y2="65" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3 2" />
        <circle cx="50" cy="74" r="3" fill="#ef4444" />
      </g>
    )}

    {/* Nível 2: Estrutura Cilíndrica e Alicerces de Granito */}
    {estagio === 2 && (
      <g>
        <polygon points="38,85 42,55 58,55 62,85" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
        <line x1="34" y1="85" x2="34" y2="50" stroke="#b45309" strokeWidth="2" />
        <line x1="66" y1="85" x2="66" y2="50" stroke="#b45309" strokeWidth="2" />
        <line x1="33" y1="60" x2="67" y2="60" stroke="#b45309" strokeWidth="1.5" />
      </g>
    )}

    {/* Nível 3: Faixas Náuticas Vermelha e Branca com Porta */}
    {estagio === 3 && (
      <g>
        <polygon points="38,85 43,40 57,40 62,85" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" />
        <polygon points="39,72 41,56 59,56 61,72" fill="#dc2626" />
        <path d="M 47 85 L 47 76 Q 50 74 53 76 L 53 85 Z" fill="#451a03" />
      </g>
    )}

    {/* Nível 4: Cúpula Panorâmica e Balcão de Latão */}
    {estagio === 4 && (
      <g>
        <polygon points="38,85 44,32 56,32 62,85" fill="#f8fafc" stroke="#334155" strokeWidth="1.5" />
        <polygon points="39,72 41,56 59,56 61,72" fill="#dc2626" />
        <polygon points="42,44 43,34 57,34 58,44" fill="#dc2626" />
        {/* Balcão e cúpula */}
        <rect x="40" y="26" width="20" height="6" rx="1" fill="#334155" />
        <rect x="44" y="16" width="12" height="10" rx="1" fill="#94a3b8" />
        <path d="M 44 16 Q 50 10 56 16 Z" fill="#047857" />
      </g>
    )}

    {/* Nível 5: Farol Resplandecente com Feixe Luminoso e Bandeira Náutica */}
    {estagio >= 5 && (
      <g>
        <polygon points="38,85 44,28 56,28 62,85" fill="#ffffff" stroke="#334155" strokeWidth="1.2" />
        <polygon points="39,72 41,55 59,55 61,72" fill="#dc2626" />
        <polygon points="42,42 44,30 56,30 58,42" fill="#dc2626" />
        {/* Balcão dourado e lanterna com lente Fresnel */}
        <rect x="39" y="24" width="22" height="4" rx="1" fill="#1e293b" />
        <rect x="43" y="12" width="14" height="12" rx="2" fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
        <path d="M 42 12 Q 50 4 58 12 Z" fill="#047857" stroke="#065f46" strokeWidth="1" />
        {/* Mastro e flâmula */}
        <line x1="50" y1="4" x2="50" y2="0" stroke="#f59e0b" strokeWidth="1.5" />
        <polygon points="50,0 58,2 50,4" fill="#ef4444" />
        {/* Feixe rotativo de luz dourada cortando o mar */}
        <polygon points="50,18 98,8 96,36" fill="url(#farolLuz)" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   2. CENTRO DE BIOLOGIA MARINHA
   Cores e Forma: Fundações -> Arcos de Madeira -> Domo Envidraçado -> Tanques com Corais Vivos
   ========================================================================= */
export const AquarioAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <g>
        <ellipse cx="50" cy="80" rx="30" ry="10" fill="#0284c7" opacity="0.4" />
        <path d="M 25 78 Q 50 50 75 78" fill="none" stroke="#b45309" strokeWidth="2.5" strokeDasharray="4 2" />
        <rect x="44" y="70" width="12" height="12" fill="#78350f" />
      </g>
    ) : estagio <= 4 ? (
      <g>
        <path d="M 24 80 Q 50 35 76 80 Z" fill="#0284c7" opacity="0.65" stroke="#38bdf8" strokeWidth="2" />
        <path d="M 32 78 Q 50 45 68 78" fill="none" stroke="#bae6fd" strokeWidth="1.5" />
        <rect x="42" y="70" width="16" height="12" rx="1" fill="#f8fafc" stroke="#0284c7" strokeWidth="1.5" />
      </g>
    ) : (
      <g>
        {/* Domo envidraçado turquesa com corais vivos */}
        <path d="M 22 80 Q 50 28 78 80 Z" fill="#0284c7" opacity="0.8" stroke="#38bdf8" strokeWidth="2" />
        <path d="M 22 80 Q 50 28 78 80 Z" fill="none" stroke="#facc15" strokeWidth="1.5" opacity="0.7" />
        {/* Reflexo solar no vidro curvo */}
        <path d="M 32 50 Q 42 38 52 42" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        {/* Silhueta de peixes nadando no aquário */}
        <ellipse cx="42" cy="62" rx="3.5" ry="1.8" fill="#f59e0b" />
        <ellipse cx="58" cy="56" rx="4" ry="2" fill="#10b981" />
        <rect x="42" y="70" width="16" height="14" rx="2" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
        <circle cx="50" cy="28" r="3" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   3. ATRACADOURO DAS CARAVELAS
   ========================================================================= */
export const PierAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <g>
        <line x1="25" y1="80" x2="75" y2="80" stroke="#b45309" strokeWidth="3" />
        <line x1="35" y1="75" x2="35" y2="90" stroke="#78350f" strokeWidth="2" />
        <line x1="65" y1="75" x2="65" y2="90" stroke="#78350f" strokeWidth="2" />
      </g>
    ) : estagio <= 4 ? (
      <g>
        <polygon points="18,84 82,84 76,72 24,72" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
        <line x1="26" y1="72" x2="26" y2="58" stroke="#1e293b" strokeWidth="1.5" />
        <circle cx="26" cy="58" r="2.5" fill="#facc15" />
      </g>
    ) : (
      <g>
        {/* Deque completo com caravela e vela branca */}
        <polygon points="14,84 86,84 78,68 22,68" fill="#d97706" stroke="#78350f" strokeWidth="2" />
        <path d="M 44 74 Q 60 84 76 74 L 74 64 L 46 64 Z" fill="#9a3412" stroke="#431407" strokeWidth="1.2" />
        <line x1="60" y1="64" x2="60" y2="34" stroke="#451a03" strokeWidth="2" />
        <polygon points="61,38 80,50 61,56" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
        <polygon points="60,34 68,32 60,30" fill="#ef4444" />
        <circle cx="20" cy="58" r="2.5" fill="#facc15" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   4. MIRANTE DAS PALMEIRAS
   ========================================================================= */
export const GazeboAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <g>
        <line x1="30" y1="80" x2="30" y2="60" stroke="#78350f" strokeWidth="2.5" />
        <line x1="70" y1="80" x2="70" y2="60" stroke="#78350f" strokeWidth="2.5" />
      </g>
    ) : estagio <= 4 ? (
      <g>
        <polygon points="25,82 75,82 68,70 32,70" fill="#d97706" stroke="#78350f" strokeWidth="1.5" />
        <polygon points="20,54 50,28 80,54" fill="#f59e0b" stroke="#78350f" strokeWidth="1.5" />
      </g>
    ) : (
      <g>
        <polygon points="20,84 80,84 72,68 28,68" fill="#d97706" stroke="#78350f" strokeWidth="2" />
        <line x1="30" y1="78" x2="30" y2="48" stroke="#5a2e0e" strokeWidth="3" />
        <line x1="70" y1="78" x2="70" y2="48" stroke="#5a2e0e" strokeWidth="3" />
        <polygon points="16,50 50,20 84,50" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
        <polygon points="20,50 50,26 80,50" fill="#fcd34d" opacity="0.6" />
        <circle cx="50" cy="18" r="2.5" fill="#facc15" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   5. CAPELA DA ENSEADA
   ========================================================================= */
export const CapelaAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <g>
        <polygon points="30,82 34,60 66,60 70,82" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
      </g>
    ) : estagio <= 4 ? (
      <g>
        <polygon points="28,82 30,52 70,52 72,82" fill="#ffffff" stroke="#334155" strokeWidth="1.5" />
        <polygon points="24,52 50,32 76,52" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.5" />
        <path d="M 44 82 L 44 68 Q 50 64 56 68 L 56 82 Z" fill="#15803d" />
      </g>
    ) : (
      <g>
        {/* Fachada colonial caiada com torre sineira e sino */}
        <polygon points="26,84 28,48 72,48 74,84" fill="#ffffff" stroke="#334155" strokeWidth="1.5" />
        <polygon points="22,48 50,28 78,48" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.5" />
        <rect x="42" y="16" width="16" height="14" rx="1" fill="#ffffff" stroke="#334155" strokeWidth="1" />
        <circle cx="50" cy="23" r="2.5" fill="#f59e0b" stroke="#78350f" strokeWidth="0.8" />
        <polygon points="40,16 50,6 60,16" fill="#c2410c" stroke="#7c2d12" strokeWidth="1" />
        <line x1="50" y1="6" x2="50" y2="0" stroke="#ca8a04" strokeWidth="1.5" />
        <line x1="47" y1="2" x2="53" y2="2" stroke="#ca8a04" strokeWidth="1.5" />
        <path d="M 43 84 L 43 66 Q 50 60 57 66 L 57 84 Z" fill="#166534" stroke="#14532d" strokeWidth="1.2" />
        <circle cx="50" cy="40" r="4" fill="#0284c7" stroke="#ca8a04" strokeWidth="1" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   6. CONVENTO MONUMENTAL DO SABER (Vila Histórica)
   ========================================================================= */
export const ConventoAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <g>
        <polygon points="24,84 28,58 72,58 76,84" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
      </g>
    ) : estagio <= 4 ? (
      <g>
        <polygon points="22,84 26,48 74,48 78,84" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
        <polygon points="18,50 50,26 82,50" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.5" />
      </g>
    ) : (
      <g>
        {/* Convento em ocre com torres barrocas duplas e cruz */}
        <polygon points="20,84 24,46 76,46 80,84" fill="#fef08a" stroke="#b45309" strokeWidth="1.5" />
        <polygon points="16,48 50,24 84,48" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.5" />
        {/* Torres gêmeas */}
        <rect x="14" y="22" width="14" height="26" fill="#fef08a" stroke="#b45309" strokeWidth="1" />
        <polygon points="12,22 21,10 30,22" fill="#c2410c" />
        <rect x="72" y="22" width="14" height="26" fill="#fef08a" stroke="#b45309" strokeWidth="1" />
        <polygon points="70,22 79,10 88,22" fill="#c2410c" />
        {/* Cruz de ouro no zênite */}
        <line x1="50" y1="24" x2="50" y2="10" stroke="#ca8a04" strokeWidth="2" />
        <line x1="46" y1="14" x2="54" y2="14" stroke="#ca8a04" strokeWidth="2" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   7. CHAFARIZ IMPERIAL DE CANTARIA (Vila Histórica)
   ========================================================================= */
export const ChafarizAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="50" cy="84" rx="36" ry="12" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
    <ellipse cx="50" cy="82" rx="30" ry="8" fill="#38bdf8" />
    {estagio >= 3 && (
      <g>
        <rect x="46" y="50" width="8" height="34" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
        <ellipse cx="50" cy="54" rx="16" ry="5" fill="#64748b" stroke="#334155" strokeWidth="1" />
        <ellipse cx="50" cy="53" rx="13" ry="3" fill="#38bdf8" />
      </g>
    )}
    {estagio >= 5 && (
      <g>
        {/* Jatos de água cristalina em arco */}
        <path d="M 50 36 Q 50 44 50 54" fill="none" stroke="#ffffff" strokeWidth="2.5" />
        <path d="M 50 36 Q 40 46 38 58" fill="none" stroke="#bae6fd" strokeWidth="1.5" opacity="0.9" />
        <path d="M 50 36 Q 60 46 62 58" fill="none" stroke="#bae6fd" strokeWidth="1.5" opacity="0.9" />
        <polygon points="50,28 53,34 50,37 47,34" fill="#f59e0b" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   8. CASA DOS MANUSCRITOS (Vila Histórica)
   ========================================================================= */
export const ManuscritosAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <polygon points="26,82 30,56 70,56 74,82" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
    ) : estagio <= 4 ? (
      <g>
        <polygon points="24,84 28,46 72,46 76,84" fill="#f8fafc" stroke="#1d4ed8" strokeWidth="1.5" />
        <polygon points="20,48 50,26 80,48" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.5" />
      </g>
    ) : (
      <g>
        <polygon points="22,84 26,44 74,44 78,84" fill="#ffffff" stroke="#1e3a8a" strokeWidth="1.5" />
        <polygon points="18,46 50,22 82,46" fill="#c2410c" stroke="#7c2d12" strokeWidth="2" />
        {/* Azulejos azuis e balcões de ferro forjado */}
        <rect x="28" y="52" width="12" height="14" fill="#fef08a" stroke="#1e293b" strokeWidth="1" />
        <line x1="27" y1="62" x2="41" y2="62" stroke="#0f172a" strokeWidth="1.5" />
        <rect x="60" y="52" width="12" height="14" fill="#fef08a" stroke="#1e293b" strokeWidth="1" />
        <line x1="59" y1="62" x2="73" y2="62" stroke="#0f172a" strokeWidth="1.5" />
        <path d="M 44 84 L 44 64 Q 50 58 56 64 L 56 84 Z" fill="#451a03" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   9. PONTE IMPERIAL DOS ARCOS (Vila Histórica)
   ========================================================================= */
export const PonteAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="50" cy="88" rx="40" ry="8" fill="#0284c7" opacity="0.4" />
    {estagio <= 2 ? (
      <line x1="20" y1="80" x2="80" y2="80" stroke="#b45309" strokeWidth="3" />
    ) : estagio <= 4 ? (
      <g>
        <polygon points="18,84 22,72 78,72 82,84" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
        <path d="M 32 84 Q 42 74 52 84" fill="#0284c7" />
        <path d="M 58 84 Q 68 74 78 84" fill="#0284c7" />
      </g>
    ) : (
      <g>
        {/* Arcos de cantaria e lampiões a gás acesos */}
        <polygon points="16,84 20,68 80,68 84,84" fill="#64748b" stroke="#334155" strokeWidth="1.8" />
        <path d="M 28 84 Q 40 70 52 84" fill="#0284c7" stroke="#1e293b" strokeWidth="1.5" />
        <path d="M 58 84 Q 70 70 82 84" fill="#0284c7" stroke="#1e293b" strokeWidth="1.5" />
        <line x1="26" y1="68" x2="26" y2="54" stroke="#0f172a" strokeWidth="1.5" />
        <circle cx="26" cy="54" r="2.5" fill="#facc15" stroke="#ca8a04" strokeWidth="0.8" />
        <line x1="74" y1="68" x2="74" y2="54" stroke="#0f172a" strokeWidth="1.5" />
        <circle cx="74" cy="54" r="2.5" fill="#facc15" stroke="#ca8a04" strokeWidth="0.8" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   10. TORRE SINEIRA DA VILA (Vila Histórica)
   ========================================================================= */
export const TorreAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <rect x="38" y="58" width="24" height="26" fill="#991b1b" stroke="#450a0a" strokeWidth="1.5" />
    ) : estagio <= 4 ? (
      <g>
        <rect x="38" y="38" width="24" height="46" fill="#b91c1c" stroke="#450a0a" strokeWidth="1.5" />
        <polygon points="34,38 50,18 66,38" fill="#047857" stroke="#064e3b" strokeWidth="1.5" />
        <circle cx="50" cy="50" r="6" fill="#fef08a" stroke="#ca8a04" strokeWidth="1" />
      </g>
    ) : (
      <g>
        <rect x="36" y="34" width="28" height="50" fill="#b91c1c" stroke="#450a0a" strokeWidth="1.5" />
        <circle cx="50" cy="48" r="8" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.5" />
        <line x1="50" y1="48" x2="50" y2="43" stroke="#0f172a" strokeWidth="1" />
        <line x1="50" y1="48" x2="54" y2="48" stroke="#0f172a" strokeWidth="1" />
        <polygon points="32,34 50,8 68,34" fill="#059669" stroke="#064e3b" strokeWidth="1.5" />
        <line x1="50" y1="8" x2="50" y2="2" stroke="#f59e0b" strokeWidth="1.5" />
        <polygon points="50,2 56,4 50,6" fill="#f59e0b" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   11. BIOCÚPULA GEODÉSICA (Metrópole Tech)
   ========================================================================= */
export const BiocupulaAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <ellipse cx="50" cy="80" rx="34" ry="8" fill="#0f172a" stroke="#06b6d4" strokeWidth="1.5" strokeDasharray="3 2" />
    ) : estagio <= 4 ? (
      <path d="M 22 80 Q 50 26 78 80 Z" fill="#064e3b" opacity="0.75" stroke="#10b981" strokeWidth="1.8" />
    ) : (
      <g>
        <path d="M 20 80 Q 50 20 80 80 Z" fill="#064e3b" opacity="0.85" stroke="#10b981" strokeWidth="2" />
        {/* Treliça geométrica e feixe de energia */}
        <path d="M 28 66 L 50 32 L 72 66 Z" fill="none" stroke="#22d3ee" strokeWidth="1.5" />
        <circle cx="50" cy="32" r="2.5" fill="#22d3ee" />
        <circle cx="50" cy="72" rx="10" ry="6" fill="#10b981" opacity="0.9" />
        <circle cx="50" cy="20" r="3" fill="#67e8f9" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   12. TORRES DE HIPERCONEXÃO (Metrópole Tech)
   ========================================================================= */
export const TorresAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <rect x="42" y="60" width="16" height="24" fill="#1e293b" stroke="#0ea5e9" strokeWidth="1" />
    ) : estagio <= 4 ? (
      <g>
        <path d="M 26 84 L 32 38 L 44 38 L 46 84 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
        <path d="M 42 84 L 46 26 L 58 26 L 62 84 Z" fill="#0284c7" stroke="#38bdf8" strokeWidth="1.5" />
        <path d="M 58 84 L 62 38 L 74 38 L 78 84 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
      </g>
    ) : (
      <g>
        {/* Tríade de arranha-céus curvilíneos com feixes laser quânticos */}
        <path d="M 24 84 L 30 34 L 42 34 L 44 84 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
        <path d="M 40 84 L 45 18 L 57 18 L 62 84 Z" fill="#0369a1" stroke="#38bdf8" strokeWidth="2" />
        <path d="M 58 84 L 62 34 L 74 34 L 78 84 Z" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
        <line x1="51" y1="18" x2="51" y2="4" stroke="#38bdf8" strokeWidth="2" />
        <circle cx="51" cy="4" r="3" fill="#a855f7" stroke="#38bdf8" strokeWidth="1" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   13. ESTAÇÃO MAGLEV ECOTRANS (Metrópole Tech)
   ========================================================================= */
export const MaglevAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <line x1="16" y1="60" x2="84" y2="60" stroke="#3b82f6" strokeWidth="3" />
    {estagio >= 3 && (
      <path d="M 28 56 Q 50 50 78 56 L 76 48 Q 50 42 30 48 Z" fill="#ffffff" stroke="#0284c7" strokeWidth="1.5" />
    )}
    {estagio >= 5 && (
      <line x1="16" y1="60" x2="84" y2="60" stroke="#93c5fd" strokeWidth="1.2" opacity="0.9" />
    )}
  </svg>
);

/* =========================================================================
   14. PORTO AÉREO DE DRONES (Metrópole Tech)
   ========================================================================= */
export const DronesAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="50" cy="74" rx="28" ry="8" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.5" />
    {estagio >= 3 && (
      <text x="50" y="78" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#f59e0b">H</text>
    )}
    {estagio >= 5 && (
      <g transform="translate(38, 30)">
        <rect x="0" y="4" width="24" height="6" rx="2" fill="#38bdf8" />
        <circle cx="2" cy="3" r="3" fill="#64748b" />
        <circle cx="22" cy="3" r="3" fill="#64748b" />
        <circle cx="12" cy="7" r="2" fill="#ef4444" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   15. ÁGORA DA CONECTIVIDADE (Metrópole Tech)
   ========================================================================= */
export const AgoraAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="50" cy="80" rx="34" ry="10" fill="#0369a1" stroke="#38bdf8" strokeWidth="1.5" />
    {estagio >= 3 && (
      <circle cx="50" cy="80" r="8" fill="#38bdf8" opacity="0.8" />
    )}
    {estagio >= 5 && (
      <path d="M 50 64 Q 50 72 50 80" fill="none" stroke="#67e8f9" strokeWidth="2.5" />
    )}
  </svg>
);

/* =========================================================================
   16. MOINHO HIDRÁULICO DAS ARAUCÁRIAS (Vila da Montanha)
   ========================================================================= */
export const MoinhoAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <circle cx="50" cy="70" r="14" fill="none" stroke="#78350f" strokeWidth="2" strokeDasharray="3 2" />
    ) : estagio <= 4 ? (
      <g>
        <rect x="36" y="50" width="28" height="28" fill="#9a3412" stroke="#431407" strokeWidth="1.5" />
        <polygon points="32,50 50,32 68,50" fill="#b45309" />
        <circle cx="68" cy="64" r="12" fill="none" stroke="#451a03" strokeWidth="2.5" />
      </g>
    ) : (
      <g>
        {/* Roda d'água girando e espirrando água */}
        <rect x="34" y="46" width="30" height="32" fill="#9a3412" stroke="#431407" strokeWidth="1.5" />
        <polygon points="30,46 49,28 68,46" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
        <circle cx="70" cy="62" r="14" fill="none" stroke="#5a2e0e" strokeWidth="3" />
        <line x1="70" y1="48" x2="70" y2="76" stroke="#5a2e0e" strokeWidth="1.5" />
        <line x1="56" y1="62" x2="84" y2="62" stroke="#5a2e0e" strokeWidth="1.5" />
        <circle cx="82" cy="74" r="1.5" fill="#38bdf8" />
        <circle cx="76" cy="80" r="1.5" fill="#bae6fd" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   17. OBSERVATÓRIO DA PEDRA AZUL (Vila da Montanha)
   ========================================================================= */
export const MirantePedraAzulAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <line x1="30" y1="70" x2="70" y2="70" stroke="#b45309" strokeWidth="2.5" />
    ) : estagio <= 4 ? (
      <g>
        <polygon points="26,72 74,72 68,60 32,60" fill="#38bdf8" opacity="0.7" stroke="#0284c7" strokeWidth="1.5" />
      </g>
    ) : (
      <g>
        {/* Mirante suspenso de vidro com telescópio */}
        <polygon points="22,74 78,74 70,58 30,58" fill="#38bdf8" opacity="0.8" stroke="#0284c7" strokeWidth="1.8" />
        <line x1="50" y1="58" x2="50" y2="44" stroke="#ca8a04" strokeWidth="2" />
        <line x1="44" y1="46" x2="56" y2="42" stroke="#ca8a04" strokeWidth="2.5" />
        <polygon points="66,58 74,54 66,50" fill="#ef4444" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   18. SANTUÁRIO DA CACHOEIRA (Vila da Montanha)
   ========================================================================= */
export const CachoeiraAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <line x1="30" y1="70" x2="70" y2="70" stroke="#78350f" strokeWidth="2" strokeDasharray="3 2" />
    ) : estagio <= 4 ? (
      <polygon points="26,76 74,76 68,64 32,64" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
    ) : (
      <g>
        {/* Mirante com arco-íris permanente na névoa */}
        <polygon points="22,78 78,78 70,62 30,62" fill="#d97706" stroke="#78350f" strokeWidth="2" />
        <path d="M 28 50 Q 50 32 72 50" fill="none" stroke="#ef4444" strokeWidth="1.2" opacity="0.8" />
        <path d="M 29 52 Q 50 34 71 52" fill="none" stroke="#f59e0b" strokeWidth="1.2" opacity="0.8" />
        <path d="M 30 54 Q 50 36 70 54" fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.8" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   19. CENTRO DE AGROECOLOGIA (Vila da Montanha)
   ========================================================================= */
export const AgroecologiaAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="50" cy="74" rx="34" ry="10" fill="#15803d" opacity="0.4" />
    {estagio >= 3 && (
      <g>
        <circle cx="38" cy="72" r="3" fill="#16a34a" />
        <circle cx="50" cy="70" r="3" fill="#16a34a" />
        <circle cx="62" cy="72" r="3" fill="#16a34a" />
      </g>
    )}
    {estagio >= 5 && (
      <g>
        <rect x="42" y="54" width="16" height="14" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1" />
        <polygon points="40,54 50,44 60,54" fill="#15803d" />
        <circle cx="34" cy="62" r="2" fill="#facc15" />
      </g>
    )}
  </svg>
);

/* =========================================================================
   20. CHALÉ SUÍÇO DOS MESTRES (Vila da Montanha)
   ========================================================================= */
export const ChaleAprimoramento: React.FC<{ estagio: number }> = ({ estagio }) => (
  <svg viewBox="0 0 100 100" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
    {estagio <= 2 ? (
      <polygon points="28,82 32,58 68,58 72,82" fill="#78350f" stroke="#451a03" strokeWidth="1.5" />
    ) : estagio <= 4 ? (
      <g>
        <polygon points="26,82 30,50 70,50 74,82" fill="#9a3412" stroke="#431407" strokeWidth="1.5" />
        <polygon points="20,52 50,26 80,52" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
      </g>
    ) : (
      <g>
        {/* Chalé de madeira nobre com chaminé soltando fumaça e floreiras */}
        <polygon points="24,84 28,46 72,46 76,84" fill="#9a3412" stroke="#431407" strokeWidth="1.8" />
        <polygon points="18,48 50,22 82,48" fill="#b45309" stroke="#78350f" strokeWidth="2" />
        {/* Chaminé e fumaça mansa */}
        <rect x="62" y="22" width="6" height="12" fill="#64748b" stroke="#334155" strokeWidth="1" />
        <circle cx="65" cy="16" r="2.5" fill="#cbd5e1" opacity="0.7" />
        <circle cx="68" cy="10" r="3.5" fill="#e2e8f0" opacity="0.5" />
        {/* Janelas iluminadas de amarelo quente */}
        <rect x="34" y="54" width="10" height="12" fill="#fef08a" stroke="#451a03" strokeWidth="1" />
        <rect x="56" y="54" width="10" height="12" fill="#fef08a" stroke="#451a03" strokeWidth="1" />
        {/* Floreiras de gerânios vermelhos */}
        <rect x="33" y="66" width="12" height="3" fill="#dc2626" />
        <rect x="55" y="66" width="12" height="3" fill="#dc2626" />
      </g>
    )}
  </svg>
);
