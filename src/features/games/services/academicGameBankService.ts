/**
 * Brain Studio - Sistema Central de Conteúdo Pedagógico AVA IFES para Games
 * 
 * Estrutura de dados e lógica inteligente de associação entre matérias, unidades,
 * tópicos e atividades de jogos, com rastreabilidade de proveniência (origem da questão),
 * prevenção ativa de repetição e garantia de coerência curricular estrita.
 */

import { IfesCourse, IfesAssignment } from "../../../types";
import { loadSyncedCourses, loadSyncedAssignments, DEFAULT_IFES_COURSES } from "../../../utils/courseSync";
import { FirestoreService } from "../../../lib/firestoreService";
import { normalizeQuestionText, isSemanticallySimilar } from "./quizIaService";
import { getInterpretedSubjectPack } from "./curriculumStore";

export interface AcademicTopicDefinition {
  id: string;
  name: string;
  unitName?: string;
  description: string;
  keyConcepts: string[];
  referenceSummary: string;
  difficulty: "Fácil" | "Médio" | "Difícil";
}

export interface AcademicQuestionItem {
  id: string;
  courseId: string;
  courseName: string;
  topicId: string;
  topicName: string;
  unitName: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  difficulty: "Fácil" | "Médio" | "Difícil";
  referenceSource: string; // Ex: "AVA IFES • Unidade 2 - Teoria Geral da Administração"
}

export interface AcademicMemoryPairItem {
  id: string;
  courseId: string;
  courseName: string;
  topicName: string;
  termA: string; // Conceito ou autor (máx 4 palavras)
  termB: string; // Definição ou fórmula (máx 12 palavras)
  hint: string;
  referenceSource: string;
}

export interface AcademicWordTermItem {
  id: string;
  courseId: string;
  courseName: string;
  topicName: string;
  word: string; // CAIXA ALTA sem acento para jogos de palavras
  displayWord: string;
  hint: string;
  explanation: string;
  referenceSource: string;
}

export interface AcademicQuantitativeProblem {
  id: string;
  courseId: string;
  courseName: string;
  topicName: string;
  equation: string;
  options: number[];
  correctAnswer: number;
  type: "Financeira" | "Equação" | "Porcentagem" | "Função" | "Computacional" | "Física";
  explanation: string;
  referenceSource: string;
}

export interface AcademicLogicChallengeItem {
  id: string;
  courseId: string;
  courseName: string;
  topicName: string;
  title: string;
  instruction: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  referenceSource: string;
}

export type AcademicItemType =
  | "quiz"
  | "memory"
  | "word"
  | "math"
  | "logic"
  | "code_breaker"
  | "eco_project"
  | "tycoon_operations"
  | "brain_challenge";

export interface AcademicItemHistoryRecord {
  id: string;
  courseId: string;
  topicName: string;
  itemType: AcademicItemType;
  normalizedSnippet: string;
  presentedAt: string;
}

const STORAGE_ACADEMIC_HISTORY_KEY = "brain_studio_academic_history_v2";

/**
 * Mapeamento curricular aprofundado para todas as disciplinas ofertadas pelo IFES
 * com garantia de que NENHUMA matéria receba conteúdos de outra.
 */
export const OFFICIAL_IFES_CURRICULAR_DATABASE: Record<string, {
  topics: AcademicTopicDefinition[];
  questions: AcademicQuestionItem[];
  memoryPairs: AcademicMemoryPairItem[];
  wordTerms: AcademicWordTermItem[];
  mathProblems: AcademicQuantitativeProblem[];
  logicChallenges: AcademicLogicChallengeItem[];
}> = {
  // 1. TEORIA GERAL DA ADMINISTRAÇÃO II
  "Teoria Geral da Administração II": {
    topics: [
      {
        id: "tga_u1",
        name: "Teoria Neoclássica e Fayolismo",
        unitName: "Unidade 1 - Escolas Administrativas",
        description: "Princípios gerais da administração, funções do gestor (POCCC) e organização linear.",
        keyConcepts: ["Unidade de Comando", "Divisão do Trabalho", "Cadeia Escalar", "Centralização"],
        referenceSummary: "Ementa oficial IFES - Módulo de Funções Administrativas e Princípios de Henri Fayol.",
        difficulty: "Médio",
      },
      {
        id: "tga_u2",
        name: "Administração por Objetivos (APO)",
        unitName: "Unidade 2 - Gestão por Resultados",
        description: "Planejamento estratégico, definição de metas participativas e avaliação periódica.",
        keyConcepts: ["Metas SMART", "Alinhamento Estratégico", "Avaliação de Desempenho", "Peter Drucker"],
        referenceSummary: "Ementa oficial IFES - Gestão por Resultados e Modelo de Drucker.",
        difficulty: "Médio",
      },
      {
        id: "tga_u3",
        name: "Teoria Burocrática de Max Weber",
        unitName: "Unidade 3 - Estruturas Formais",
        description: "Racionalidade legal, normas escritas, impessoalidade e hierarquia de cargos.",
        keyConcepts: ["Impessoalidade", "Competência Técnica", "Rotinas Padronizadas", "Poder Racional-Legal"],
        referenceSummary: "Ementa oficial IFES - Sociologia das Organizações e Weber.",
        difficulty: "Difícil",
      },
      {
        id: "tga_u4",
        name: "Teoria dos Sistemas e Contingência",
        unitName: "Unidade 4 - Visão Holística",
        description: "Organização como sistema aberto, entropia negativa, homeostase e adaptação ao ambiente.",
        keyConcepts: ["Sistemas Abertos", "Negentropia", "Ambiente Geral", "Tecnologia"],
        referenceSummary: "Ementa oficial IFES - Teoria Geral de Sistemas e Abordagem Contingencial.",
        difficulty: "Difícil",
      },
    ],
    questions: [
      {
        id: "q_tga_1",
        courseId: "ifes-tga202",
        courseName: "Teoria Geral da Administração II",
        topicId: "tga_u1",
        topicName: "Teoria Neoclássica e Fayolismo",
        unitName: "Unidade 1 - Escolas Administrativas",
        question: "Na Teoria Clássica de Henri Fayol, qual princípio estabelece que cada colaborador deve receber instruções de apenas um único superior hierárquico?",
        options: ["Unidade de Comando", "Cadeia Escalar", "Divisão do Trabalho", "Remuneração Equitativa"],
        correctIndex: 0,
        explanation: "O princípio da Unidade de Comando previne ordens conflitantes e duplicidade de subordinação.",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 1 - Teoria Clássica e Princípios de Fayol",
      },
      {
        id: "q_tga_2",
        courseId: "ifes-tga202",
        courseName: "Teoria Geral da Administração II",
        topicId: "tga_u1",
        topicName: "Teoria Neoclássica e Fayolismo",
        unitName: "Unidade 1 - Escolas Administrativas",
        question: "O conjunto de funções essenciais do administrador sintetizado pelo acrônimo POCCC engloba:",
        options: [
          "Prever, Organizar, Comandar, Coordenar e Controlar",
          "Produzir, Operar, Calcular, Comprar e Colaborar",
          "Pesquisar, Orientar, Conciliar, Corrigir e Checar",
          "Padronizar, Otimizar, Custear, Comunicar e Cobrar",
        ],
        correctIndex: 0,
        explanation: "Fayol definiu as funções universais do gestor como Previsão, Organização, Comando, Coordenação e Controle.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 1 - Funções do Administrador",
      },
      {
        id: "q_tga_3",
        courseId: "ifes-tga202",
        courseName: "Teoria Geral da Administração II",
        topicId: "tga_u2",
        topicName: "Administração por Objetivos (APO)",
        unitName: "Unidade 2 - Gestão por Resultados",
        question: "Qual característica central diferencia a Administração por Objetivos (APO) dos métodos tradicionais de comando autoritário?",
        options: [
          "Definição participativa e conjunta de metas entre líderes e subordinados",
          "Imposição vertical e arbitrária de cotas diárias pela alta cúpula",
          "Eliminação de qualquer acompanhamento ou métrica de resultados",
          "Descentralização total sem responsabilidade por prazos",
        ],
        correctIndex: 0,
        explanation: "A APO proposta por Peter Drucker baseia-se na formulação consensual de metas com auto-avaliação e alinhamento mútuo.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 2 - Modelo APO e Drucker",
      },
      {
        id: "q_tga_4",
        courseId: "ifes-tga202",
        courseName: "Teoria Geral da Administração II",
        topicId: "tga_u3",
        topicName: "Teoria Burocrática de Max Weber",
        unitName: "Unidade 3 - Estruturas Formais",
        question: "Na burocracia de Max Weber, a 'impessoalidade' no tratamento dos servidores visa assegurar:",
        options: [
          "Igualdade de tratamento formal perante as normas, evitando favoritismos",
          "A frieza deliberada e o descaso com as demandas dos cidadãos",
          "A impossibilidade de promoção interna de qualquer funcionário",
          "A extinção de cargos de chefia dentro da repartição pública",
        ],
        correctIndex: 0,
        explanation: "A impessoalidade é um pilar da autoridade legal para garantir que regras explícitas prevaleçam sobre preferências particulares.",
        difficulty: "Difícil",
        referenceSource: "AVA IFES • Unidade 3 - Modelo Burocrático de Weber",
      },
      {
        id: "q_tga_5",
        courseId: "ifes-tga202",
        courseName: "Teoria Geral da Administração II",
        topicId: "tga_u4",
        topicName: "Teoria dos Sistemas e Contingência",
        unitName: "Unidade 4 - Visão Holística",
        question: "A Teoria da Contingência defende a premissa fundamental de que:",
        options: [
          "Não há uma única forma ideal de administrar; as técnicas ótimas dependem do contexto ambiental",
          "Existe um único manual padronizado aplicável a qualquer organização no mundo",
          "O ambiente externo não possui capacidade de afetar as rotinas da empresa",
          "A tecnologia adotada pela firma deve ser sempre mantida imutável",
        ],
        correctIndex: 0,
        explanation: "Na abordagem contingencial, tudo é relativo: a eficácia organizacional depende da harmonia entre variáveis ambientais e estrutura interna.",
        difficulty: "Difícil",
        referenceSource: "AVA IFES • Unidade 4 - Teoria da Contingência",
      },
    ],
    memoryPairs: [
      { id: "mem_tga_1", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Teoria Neoclássica", termA: "Fayol", termB: "Pai da Teoria Clássica e funções do POCCC", hint: "Teoria Clássica", referenceSource: "AVA IFES" },
      { id: "mem_tga_2", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Teoria Burocrática", termA: "Max Weber", termB: "Impessoalidade, normas formais e autoridade legal", hint: "Burocracia", referenceSource: "AVA IFES" },
      { id: "mem_tga_3", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "APO", termA: "Peter Drucker", termB: "Administração por Objetivos com metas participativas", hint: "Gestão por Resultados", referenceSource: "AVA IFES" },
      { id: "mem_tga_4", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Teoria dos Sistemas", termA: "Negentropia", termB: "Captação de recursos externos para evitar desordem", hint: "Sistemas Abertos", referenceSource: "AVA IFES" },
      { id: "mem_tga_5", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Teoria Comportamental", termA: "Maslow", termB: "Pirâmide hierárquica das necessidades humanas", hint: "Motivação", referenceSource: "AVA IFES" },
      { id: "mem_tga_6", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Teoria Contingencial", termA: "Contingência", termB: "A melhor estrutura depende das variáveis ambientais", hint: "Relativismo Estrutural", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_tga_1", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Teoria Neoclássica", word: "EFICACIA", displayWord: "Eficácia", hint: "Atingir os objetivos e metas planejadas", explanation: "Eficácia foca nos fins atingidos, enquanto eficiência foca no uso econômico dos meios.", referenceSource: "AVA IFES" },
      { id: "w_tga_2", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "APO", word: "OBJETIVO", displayWord: "Objetivo", hint: "Alvo mensurável a ser alcançado em prazo determinado", explanation: "Na APO, objetivos claros mobilizam a energia da equipe.", referenceSource: "AVA IFES" },
      { id: "w_tga_3", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Teoria Burocrática", word: "NORMAS", displayWord: "Normas", hint: "Regras formais escritas que garantem estabilidade", explanation: "A formalidade das normas assegura consistência institucional.", referenceSource: "AVA IFES" },
      { id: "w_tga_4", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Teoria dos Sistemas", word: "SINERGIA", displayWord: "Sinergia", hint: "O todo organizacional supera a soma de suas partes", explanation: "O efeito sinérgico resulta da cooperação entre departamentos.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_tga_1", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Indicadores de Produtividade", equation: "Uma equipe com 8 analistas produz 320 relatórios técnicos por mês. Qual é a produtividade média mensal por analista?", options: [30, 40, 45, 50], correctAnswer: 40, type: "Função", explanation: "Produtividade = 320 relatórios ÷ 8 analistas = 40 relatórios por analista.", referenceSource: "AVA IFES • Unidade de Métodos Administrativos" },
      { id: "m_tga_2", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "APO e Metas", equation: "Uma filial do IFES tinha meta de atender 1.200 estudantes, mas atendeu 1.440. Qual foi o percentual de alcance da meta?", options: [110, 115, 120, 125], correctAnswer: 120, type: "Porcentagem", explanation: "(1.440 ÷ 1.200) × 100 = 120% da meta atingida.", referenceSource: "AVA IFES • Unidade 2 - APO" },
    ],
    logicChallenges: [
      { id: "l_tga_1", courseId: "ifes-tga202", courseName: "Teoria Geral da Administração II", topicName: "Estruturas Organizacionais", title: "Cadeia de Comando", instruction: "Analise a linha hierárquica:", question: "Se o Diretor Geral delega para o Coordenador, e o Coordenador orienta o Técnico, quem deve responder formalmente pelas ações operacionais do Técnico?", options: ["O Coordenador direto do setor", "Apenas o Diretor Geral", "O fornecedor externo", "Ninguém formalmente"], correctAnswer: "O Coordenador direto do setor", explanation: "Na hierarquia linear, a autoridade flui diretamente do supervisor imediato.", referenceSource: "AVA IFES • Teoria Clássica" },
    ],
  },

  // 2. GESTÃO FINANCEIRA E ORÇAMENTÁRIA
  "Gestão Financeira e Orçamentária": {
    topics: [
      {
        id: "fin_u1",
        name: "Ponto de Equilíbrio e Margem de Contribuição",
        unitName: "Unidade 1 - Análise Custo-Volume-Lucro",
        description: "Custos fixos, variáveis, margem de contribuição unitária e ponto de equilíbrio.",
        keyConcepts: ["Break-even Point", "Margem de Contribuição", "Custos Fixos", "Custos Variáveis"],
        referenceSummary: "Ementa oficial IFES - Gestão de Custos e Ponto de Equilíbrio.",
        difficulty: "Médio",
      },
      {
        id: "fin_u2",
        name: "Matemática Financeira e Juros",
        unitName: "Unidade 2 - Valor do Dinheiro no Tempo",
        description: "Juros simples, juros compostos, desconto racional e fluxo de caixa.",
        keyConcepts: ["Juros Compostos", "Valor Presente", "Taxa Efetiva", "Montante"],
        referenceSummary: "Ementa oficial IFES - Matemática Financeira Aplicada.",
        difficulty: "Médio",
      },
      {
        id: "fin_u3",
        name: "Demonstrações Financeiras (DRE e Balanço)",
        unitName: "Unidade 3 - Análise de Balanços",
        description: "Estrutura da DRE, lucro operacional (EBITDA), índices de liquidez e capital de giro.",
        keyConcepts: ["DRE", "Liquidez Corrente", "Capital de Giro", "Lucro Líquido"],
        referenceSummary: "Ementa oficial IFES - Relatórios Contábeis e Financeiros.",
        difficulty: "Difícil",
      },
    ],
    questions: [
      {
        id: "q_fin_1",
        courseId: "ifes-fin204",
        courseName: "Gestão Financeira e Orçamentária",
        topicId: "fin_u1",
        topicName: "Ponto de Equilíbrio",
        unitName: "Unidade 1 - Análise Custo-Volume-Lucro",
        question: "No estudo de Gestão Financeira do IFES, o Ponto de Equilíbrio Contábil (Break-even) representa o nível de vendas em que:",
        options: [
          "A receita total cobre exatamente a soma de todos os custos e despesas fixas e variáveis (lucro zero)",
          "A empresa alcança o maior lucro de sua história operacional",
          "Os custos variáveis superam a totalidade das receitas brutas",
          "O fluxo de caixa torna-se inteiramente negativo",
        ],
        correctIndex: 0,
        explanation: "No Ponto de Equilíbrio Contábil, a margem de contribuição total iguala os custos e despesas fixas, resultando em resultado operacional nulo.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 1 - Ponto de Equilíbrio",
      },
      {
        id: "q_fin_2",
        courseId: "ifes-fin204",
        courseName: "Gestão Financeira e Orçamentária",
        topicId: "fin_u1",
        topicName: "Margem de Contribuição",
        unitName: "Unidade 1 - Análise Custo-Volume-Lucro",
        question: "A Margem de Contribuição Unitária (MCU) de um produto ou serviço é calculada pela fórmula:",
        options: [
          "Preço de Venda Unitário menos Custos e Despesas Variáveis Unitários",
          "Receita Bruta Total dividida pelos Custos Fixos Totais",
          "Lucro Líquido Final multiplicado pela alíquota de impostos",
          "Soma de todos os custos fixos com as despesas administrativas",
        ],
        correctIndex: 0,
        explanation: "MCU = PVU - CDVU. O valor restante contribui diretamente para absorver os custos fixos e gerar lucro.",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 1 - Margem de Contribuição",
      },
      {
        id: "q_fin_3",
        courseId: "ifes-fin204",
        courseName: "Gestão Financeira e Orçamentária",
        topicId: "fin_u2",
        topicName: "Matemática Financeira",
        unitName: "Unidade 2 - Valor do Dinheiro no Tempo",
        question: "Em uma aplicação a Juros Compostos com taxa de 10% ao ano, qual será o montante obtido após 2 anos sobre um capital de R$ 1.000,00?",
        options: ["R$ 1.210,00", "R$ 1.200,00", "R$ 1.100,00", "R$ 1.250,00"],
        correctIndex: 0,
        explanation: "M = C × (1 + i)^t = 1.000 × (1,10)² = 1.000 × 1,21 = R$ 1.210,00.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 2 - Juros Compostos",
      },
      {
        id: "q_fin_4",
        courseId: "ifes-fin204",
        courseName: "Gestão Financeira e Orçamentária",
        topicId: "fin_u3",
        topicName: "Demonstrações Financeiras",
        unitName: "Unidade 3 - Análise de Balanços",
        question: "O índice de Liquidez Corrente (Ativo Circulante dividido pelo Passivo Circulante) superior a 1,0 indica que:",
        options: [
          "A empresa possui recursos disponíveis no curto prazo suficientes para honrar suas dívidas de curto prazo",
          "A empresa está imediatamente falida e sem crédito bancário",
          "O patrimônio líquido da organização é inteiramente composto por prejuízos",
          "A firma não possui nenhuma conta a receber de clientes",
        ],
        correctIndex: 0,
        explanation: "Liquidez Corrente > 1 demonstra folga financeira no ciclo operacional de curto prazo.",
        difficulty: "Difícil",
        referenceSource: "AVA IFES • Unidade 3 - Análise de Liquidez",
      },
    ],
    memoryPairs: [
      { id: "mem_fin_1", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Custos", termA: "MCU", termB: "Preço de venda menos custos e despesas variáveis", hint: "Margem", referenceSource: "AVA IFES" },
      { id: "mem_fin_2", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Equilíbrio", termA: "Break-even", termB: "Ponto em que a receita total iguala custos totais", hint: "Lucro Zero", referenceSource: "AVA IFES" },
      { id: "mem_fin_3", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Demonstrações", termA: "DRE", termB: "Relatório que confronta receitas e despesas do exercício", hint: "Resultado", referenceSource: "AVA IFES" },
      { id: "mem_fin_4", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Liquidez", termA: "Capital de Giro", termB: "Ativo Circulante menos Passivo Circulante", hint: "Folga de Caixa", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_fin_1", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Custos", word: "MARGEM", displayWord: "Margem", hint: "Diferença entre o preço de venda e o custo variável", explanation: "A margem de contribuição garante a sustentabilidade financeira da firma.", referenceSource: "AVA IFES" },
      { id: "w_fin_2", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Fluxo", word: "CAIXA", displayWord: "Caixa", hint: "Recurso financeiro imediato para pagar compromissos", explanation: "O controle rigoroso do fluxo de caixa previne a insolvência.", referenceSource: "AVA IFES" },
      { id: "w_fin_3", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Resultados", word: "LUCRO", displayWord: "Lucro", hint: "Resultado positivo após deduzir custos, despesas e tributos", explanation: "O lucro líquido recompensa o risco do capital investido.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_fin_1", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Ponto de Equilíbrio", equation: "Custos Fixos = R$ 15.000, Preço de Venda = R$ 100, Custo Variável = R$ 60. Qual é o Ponto de Equilíbrio em unidades?", options: [250, 300, 375, 400], correctAnswer: 375, type: "Financeira", explanation: "MCU = 100 - 60 = R$ 40. Ponto de Equilíbrio = 15.000 ÷ 40 = 375 unidades.", referenceSource: "AVA IFES • Análise Custo-Volume-Lucro" },
      { id: "m_fin_2", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Juros Simples", equation: "Um capital de R$ 4.000 aplicado a juros simples de 3% ao mês durante 5 meses renderá de juros:", options: [500, 600, 650, 700], correctAnswer: 600, type: "Financeira", explanation: "J = C × i × t = 4.000 × 0,03 × 5 = R$ 600.", referenceSource: "AVA IFES • Juros Simples" },
      { id: "m_fin_3", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Capital de Giro", equation: "Uma empresa tem Ativo Circulante de R$ 85.000 e Passivo Circulante de R$ 55.000. Qual é o Capital Circulante Líquido (CCL)?", options: [25000, 30000, 35000, 40000], correctAnswer: 30000, type: "Financeira", explanation: "CCL = AC - PC = 85.000 - 55.000 = R$ 30.000.", referenceSource: "AVA IFES • Capital de Giro" },
    ],
    logicChallenges: [
      { id: "l_fin_1", courseId: "ifes-fin204", courseName: "Gestão Financeira e Orçamentária", topicName: "Decisão Financeira", title: "Trade-off Financeiro", instruction: "Avalie a melhor decisão de investimento:", question: "Se o custo de oportunidade é 12% ao ano e um projeto garante retorno de 15% ao ano com risco equivalente, a decisão prudente é:", options: ["Aprovar o projeto, pois seu retorno supera o custo de oportunidade", "Rejeitar o projeto imediatamente sem justificativa", "Investir em ativos com taxa zero de rentabilidade", "Pegar empréstimos a 25% ao ano para financiar o projeto"], correctAnswer: "Aprovar o projeto, pois seu retorno supera o custo de oportunidade", explanation: "Sempre que a Taxa Interna de Retorno (TIR) for superior ao Custo de Oportunidade, o projeto agrega valor à empresa.", referenceSource: "AVA IFES • Análise de Investimentos" },
    ],
  },

  // 3. GESTÃO DA PRODUÇÃO, LOGÍSTICA E SERVIÇOS
  "Gestão da Produção, Logística e Serviços": {
    topics: [
      {
        id: "log_u1",
        name: "Gestão de Estoques e Curva ABC",
        unitName: "Unidade 1 - Administração de Materiais",
        description: "Classificação ABC, lote econômico de compra (LEC) e estoque de segurança.",
        keyConcepts: ["Curva ABC", "Pareto 80/20", "Estoque de Segurança", "Giro de Estoques"],
        referenceSummary: "Ementa oficial IFES - Gestão Estratégica de Estoques.",
        difficulty: "Médio",
      },
      {
        id: "log_u2",
        name: "Controle da Qualidade e Ciclo PDCA",
        unitName: "Unidade 2 - Gestão da Qualidade",
        description: "Ciclo PDCA, Diagrama de Ishikawa (espinha de peixe) e melhoria contínua.",
        keyConcepts: ["PDCA", "Diagrama de Causa e Efeito", "Kaizen", "Folha de Verificação"],
        referenceSummary: "Ementa oficial IFES - Ferramentas da Qualidade Total.",
        difficulty: "Médio",
      },
      {
        id: "log_u3",
        name: "Cadeia de Suprimentos e Logística Reversa",
        unitName: "Unidade 3 - Supply Chain",
        description: "Modais de transporte, logística reversa, descarte ecológico e rastreabilidade.",
        keyConcepts: ["Supply Chain", "Logística Reversa", "Modais de Transporte", "Lead Time"],
        referenceSummary: "Ementa oficial IFES - Logística Reversa e Sustentabilidade.",
        difficulty: "Médio",
      },
    ],
    questions: [
      {
        id: "q_log_1",
        courseId: "ifes-log203",
        courseName: "Gestão da Produção, Logística e Serviços",
        topicId: "log_u1",
        topicName: "Gestão de Estoques e Curva ABC",
        unitName: "Unidade 1 - Administração de Materiais",
        question: "Na gestão de estoques do IFES baseada no princípio de Pareto, os itens de 'Classe A' da Curva ABC caracterizam-se por:",
        options: [
          "Representarem cerca de 70% a 80% do valor financeiro com apenas 15% a 20% do volume físico de itens",
          "Serem os itens de menor valor financeiro acumulado com altíssima quantidade estocada",
          "Itens sem qualquer relevância operacional descartados periodicamente",
          "Produtos com giro nulo mantidos exclusivamente para doação",
        ],
        correctIndex: 0,
        explanation: "Os itens da Classe A são prioritários por concentrarem a maior fatia do capital investido em estoque.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 1 - Curva ABC",
      },
      {
        id: "q_log_2",
        courseId: "ifes-log203",
        courseName: "Gestão da Produção, Logística e Serviços",
        topicId: "log_u2",
        topicName: "Controle da Qualidade e Ciclo PDCA",
        unitName: "Unidade 2 - Gestão da Qualidade",
        question: "No Ciclo PDCA de melhoria contínua da qualidade, a etapa 'Check' (Checar/Verificar) tem como objetivo principal:",
        options: [
          "Comparar os resultados obtidos na execução com as metas planejadas para detectar desvios",
          "Iniciar a fabricação de produtos sem nenhum planejamento prévio",
          "Pagar os fornecedores antes do recebimento da matéria-prima",
          "Ignorar os erros reincidentes no processo produtivo",
        ],
        correctIndex: 0,
        explanation: "O 'Check' valida se a execução cumpriu as metas do plano ('Plan'), gerando subsídios para as ações corretivas ('Act').",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 2 - Ciclo PDCA",
      },
      {
        id: "q_log_3",
        courseId: "ifes-log203",
        courseName: "Gestão da Produção, Logística e Serviços",
        topicId: "log_u2",
        topicName: "Controle da Qualidade e Ciclo PDCA",
        unitName: "Unidade 2 - Gestão da Qualidade",
        question: "O Diagrama de Ishikawa (Espinha de Peixe) agrupa as causas potenciais de um problema operacional em categorias conhecidas como '6Ms':",
        options: [
          "Método, Matéria-prima, Mão de obra, Máquina, Medida e Meio ambiente",
          "Marketing, Moeda, Meta, Motivação, Mercado e Margem",
          "Manual, Memória, Movimento, Moda, Modularidade e Mídia",
          "Ministério, Município, Modelo, Mês, Minuto e Métrica",
        ],
        correctIndex: 0,
        explanation: "Os 6Ms fornecem a estrutura padronizada para identificar a causa raiz de defeitos industriais e logísticos.",
        difficulty: "Difícil",
        referenceSource: "AVA IFES • Unidade 2 - Diagrama de Ishikawa",
      },
      {
        id: "q_log_4",
        courseId: "ifes-log203",
        courseName: "Gestão da Produção, Logística e Serviços",
        topicId: "log_u3",
        topicName: "Cadeia de Suprimentos",
        unitName: "Unidade 3 - Supply Chain",
        question: "A Logística Reversa, tratada pela Política Nacional de Resíduos Sólidos e estudada no IFES, consiste no fluxo de:",
        options: [
          "Materiais e produtos do ponto de consumo de volta à origem para reuso, reciclagem ou descarte ecológico",
          "Transporte direto de mercadorias da fábrica apenas aos supermercados",
          "Controle de pagamentos de frete antecipado aos motoristas",
          "Apenas devolução por arrependimento de compra sem preocupação ambiental",
        ],
        correctIndex: 0,
        explanation: "A logística reversa fecha o ciclo de vida dos produtos, viabilizando sustentabilidade e economia circular.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 3 - Logística Reversa",
      },
    ],
    memoryPairs: [
      { id: "mem_log_1", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Qualidade", termA: "PDCA", termB: "Ciclo contínuo de Planejar, Fazer, Checar e Agir", hint: "Melhoria Contínua", referenceSource: "AVA IFES" },
      { id: "mem_log_2", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Estoques", termA: "Curva ABC", termB: "Classificação de itens pelo valor financeiro acumulado", hint: "Pareto", referenceSource: "AVA IFES" },
      { id: "mem_log_3", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Qualidade", termA: "Ishikawa", termB: "Diagrama de Espinha de Peixe para achar causa raiz", hint: "6Ms", referenceSource: "AVA IFES" },
      { id: "mem_log_4", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Sustentabilidade", termA: "Logística Reversa", termB: "Retorno de embalagens e pós-consumo para reciclagem", hint: "Eco-logística", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_log_1", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Operações", word: "ESTOQUE", displayWord: "Estoque", hint: "Acumulação de materiais para atender à demanda futura", explanation: "O estoque garante a continuidade das operações produtivas.", referenceSource: "AVA IFES" },
      { id: "w_log_2", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Operações", word: "MODAIS", displayWord: "Modais", hint: "Vias de transporte: rodoviário, ferroviário, aquaviário, etc.", explanation: "A integração multimodal reduz o custo do frete nacional.", referenceSource: "AVA IFES" },
      { id: "w_log_3", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Prazos", word: "LEADTIME", displayWord: "LeadTime", hint: "Tempo total entre a emissão do pedido e sua entrega efetiva", explanation: "Reduzir o lead time aumenta a agilidade perante o cliente.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_log_1", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Gestão de Estoques", equation: "O consumo diário de uma peça é de 20 unidades e o lead time de entrega do fornecedor é de 5 dias. Qual deve ser o estoque de segurança mínimo se a empresa adota margem de 50%?", options: [30, 40, 50, 60], correctAnswer: 50, type: "Função", explanation: "Consumo durante o lead time = 20 × 5 = 100 unidades. Margem de segurança de 50% = 100 × 0,50 = 50 unidades.", referenceSource: "AVA IFES • Gestão de Estoques" },
      { id: "m_log_2", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Curva ABC", equation: "Um almoxarifado possui 500 itens cadastrados. Pelo critério tradicional da Curva ABC, aproximadamente quantos itens devem pertencer à Classe A (20%)?", options: [50, 80, 100, 150], correctAnswer: 100, type: "Porcentagem", explanation: "20% de 500 itens = 0,20 × 500 = 100 itens vitais.", referenceSource: "AVA IFES • Curva ABC" },
    ],
    logicChallenges: [
      { id: "l_log_1", courseId: "ifes-log203", courseName: "Gestão da Produção, Logística e Serviços", topicName: "Roteirização", title: "Escolha do Modal", instruction: "Determine a rota lógica mais eficiente:", question: "Para transportar 800 toneladas de minério de ferro do interior até o Porto de Tubarão em Vitória com menor custo por tonelada, o modal indicado é:", options: ["Ferroviário", "Aéreo de carga", "Rodoviário por motos", "Dutos de ar comprimido"], correctAnswer: "Ferroviário", explanation: "O modal ferroviário é o mais indicado para cargas volumosas e de baixo valor agregado a granel.", referenceSource: "AVA IFES • Modais de Transporte" },
    ],
  },

  // 4. INFORMÁTICA APLICADA À GESTÃO / PROGRAMAÇÃO WEB
  "Informática Aplicada à Gestão": {
    topics: [
      {
        id: "inf_u1",
        name: "Planilhas Eletrônicas e Funções de Busca",
        unitName: "Unidade 1 - Análise de Dados em Planilhas",
        description: "Funções lógicas (SE, E, OU), PROCV/PROCX, SOMASE e Tabelas Dinâmicas.",
        keyConcepts: ["PROCV", "Tabela Dinâmica", "SOMASE", "Fórmulas Matriciais"],
        referenceSummary: "Ementa oficial IFES - Excel Avançado e Google Sheets para Gestão.",
        difficulty: "Médio",
      },
      {
        id: "inf_u2",
        name: "Banco de Dados e Consultas SQL",
        unitName: "Unidade 2 - Gestão de Dados Estruturados",
        description: "Comandos DDL (CREATE) e DML (SELECT, INSERT, UPDATE), chaves primárias e relacionamentos.",
        keyConcepts: ["SELECT", "PRIMARY KEY", "JOIN", "Normalização"],
        referenceSummary: "Ementa oficial IFES - Introdução a Bancos de Dados Relacionais.",
        difficulty: "Difícil",
      },
      {
        id: "inf_u3",
        name: "Segurança da Informação e LGPD",
        unitName: "Unidade 3 - Segurança e Governança Digital",
        description: "Princípios da segurança (CID: Confidencialidade, Integridade, Disponibilidade) e LGPD.",
        keyConcepts: ["Tríade CID", "LGPD", "Criptografia", "Backup"],
        referenceSummary: "Ementa oficial IFES - Segurança da Informação.",
        difficulty: "Médio",
      },
    ],
    questions: [
      {
        id: "q_inf_1",
        courseId: "ifes-inf202",
        courseName: "Informática Aplicada à Gestão",
        topicId: "inf_u1",
        topicName: "Planilhas Eletrônicas",
        unitName: "Unidade 1 - Análise de Dados em Planilhas",
        question: "Em planilhas eletrônicas como Excel e Google Sheets, qual função realiza uma busca vertical pelo valor de um código e retorna dados de uma coluna à direita?",
        options: ["PROCV (ou VLOOKUP)", "SOMASE (ou SUMIF)", "CONCATENAR", "MÉDIA (ou AVERAGE)"],
        correctIndex: 0,
        explanation: "A função PROCV busca na primeira coluna de um intervalo e retorna a célula correspondente no índice especificado.",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 1 - Funções de Planilha",
      },
      {
        id: "q_inf_2",
        courseId: "ifes-inf202",
        courseName: "Informática Aplicada à Gestão",
        topicId: "inf_u2",
        topicName: "Banco de Dados e SQL",
        unitName: "Unidade 2 - Gestão de Dados Estruturados",
        question: "Em uma consulta SQL a um banco de dados de alunos do IFES, qual cláusula é utilizada para filtrar registros com base em condições lógicas específicas?",
        options: ["WHERE", "ORDER BY", "GROUP BY", "INTO TABLE"],
        correctIndex: 0,
        explanation: "A cláusula WHERE define os predicados de filtragem dos dados retornados pelo comando SELECT.",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 2 - Consultas SQL",
      },
      {
        id: "q_inf_3",
        courseId: "ifes-inf202",
        courseName: "Informática Aplicada à Gestão",
        topicId: "inf_u3",
        topicName: "Segurança da Informação",
        unitName: "Unidade 3 - Segurança e Governança Digital",
        question: "A clássica Tríade CID de Segurança da Informação estudada no IFES é composta pelos princípios de:",
        options: [
          "Confidencialidade, Integridade e Disponibilidade",
          "Custo, Instalação e Desempenho",
          "Conexão, Internet e Dados",
          "Criptografia, Inteligência e Diagnóstico",
        ],
        correctIndex: 0,
        explanation: "Confidencialidade (acesso restrito), Integridade (dados não adulterados) e Disponibilidade (acesso quando necessário).",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 3 - Tríade CID",
      },
    ],
    memoryPairs: [
      { id: "mem_inf_1", courseId: "ifes-inf202", courseName: "Informática Aplicada à Gestão", topicName: "Planilhas", termA: "PROCV", termB: "Pesquisa vertical de valores em tabelas por chave", hint: "Fórmula de Busca", referenceSource: "AVA IFES" },
      { id: "mem_inf_2", courseId: "ifes-inf202", courseName: "Informática Aplicada à Gestão", topicName: "SQL", termA: "PRIMARY KEY", termB: "Identificador único e exclusivo de cada linha na tabela", hint: "Chave Primária", referenceSource: "AVA IFES" },
      { id: "mem_inf_3", courseId: "ifes-inf202", courseName: "Informática Aplicada à Gestão", topicName: "Segurança", termA: "Tríade CID", termB: "Confidencialidade, Integridade e Disponibilidade de dados", hint: "Segurança", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_inf_1", courseId: "ifes-inf202", courseName: "Informática Aplicada à Gestão", topicName: "Banco de Dados", word: "TABELA", displayWord: "Tabela", hint: "Estrutura de linhas e colunas para armazenar dados em SQL", explanation: "Tabelas relacionais garantem a integridade das informações organizacionais.", referenceSource: "AVA IFES" },
      { id: "w_inf_2", courseId: "ifes-inf202", courseName: "Informática Aplicada à Gestão", topicName: "Segurança", word: "BACKUP", displayWord: "Backup", hint: "Cópia de segurança para restauração em caso de incidentes", explanation: "Rotinas de backup garantem a disponibilidade e recuperação dos dados.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_inf_1", courseId: "ifes-inf202", courseName: "Informática Aplicada à Gestão", topicName: "Capacidade de Armazenamento", equation: "Um pen-drive tem capacidade de 16 GB. Sabendo que cada vídeo gravado ocupa 500 MB, quantos vídeos completos cabem no dispositivo?", options: [24, 28, 32, 36], correctAnswer: 32, type: "Computacional", explanation: "16 GB = 16.000 MB. 16.000 ÷ 500 = 32 vídeos.", referenceSource: "AVA IFES • Grandezas de Informática" },
    ],
    logicChallenges: [
      { id: "l_inf_1", courseId: "ifes-inf202", courseName: "Informática Aplicada à Gestão", topicName: "Lógica Booleana", title: "Condicional E (AND)", instruction: "Avalie a expressão lógica:", question: "Se (Nota >= 60) E (Presença >= 75%) é a regra de aprovação no IFES, um aluno com Nota 80 e Presença 70% está:", options: ["Reprovado por presença", "Aprovado com louvor", "Dispensado das aulas", "Com nota cancelada"], correctAnswer: "Reprovado por presença", explanation: "O operador E (AND) exige que AMBAS as condições sejam verdadeiras simultaneamente.", referenceSource: "AVA IFES • Lógica de Decisão" },
    ],
  },

  // 5. LÍNGUA PORTUGUESA E LITERATURA APLICADA II
  "Língua Portuguesa e Literatura Aplicada II": {
    topics: [
      {
        id: "port_u1",
        name: "Redação Oficial e Comunicação Técnica",
        unitName: "Unidade 1 - Redação Oficial Padrão IFES",
        description: "Ofícios, memorandos, relatórios, pronomes de tratamento e fechos oficiais.",
        keyConcepts: ["Pronomes de Tratamento", "Fecho Oficial", "Clareza", "Concisão"],
        referenceSummary: "Ementa oficial IFES - Manual de Redação da Presidência da República.",
        difficulty: "Médio",
      },
      {
        id: "port_u2",
        name: "Sintaxe: Concordância e Regência",
        unitName: "Unidade 2 - Gramática Aplicada",
        description: "Concordância verbal, voz passiva sintética, regência verbal e crase.",
        keyConcepts: ["Voz Passiva Sintética", "Partícula Apassivadora", "Crase", "Regência"],
        referenceSummary: "Ementa oficial IFES - Sintaxe da Língua Portuguesa.",
        difficulty: "Difícil",
      },
    ],
    questions: [
      {
        id: "q_port_1",
        courseId: "ifes-port201",
        courseName: "Língua Portuguesa e Literatura Aplicada II",
        topicId: "port_u1",
        topicName: "Redação Oficial",
        unitName: "Unidade 1 - Redação Oficial Padrão IFES",
        question: "De acordo com o Manual de Redação Oficial adotado pelo IFES, qual fecho deve ser utilizado em comunicações dirigidas a autoridades de mesma hierarquia ou hierarquia inferior?",
        options: ["Atenciosamente,", "Respeitosamente,", "Cordialmente com estima,", "Com saudações acadêmicas,"],
        correctIndex: 0,
        explanation: "A norma oficial padronizou apenas dois fechos: 'Atenciosamente' (mesma hierarquia ou inferior) e 'Respeitosamente' (hierarquia superior).",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 1 - Fechos Oficiais",
      },
      {
        id: "q_port_2",
        courseId: "ifes-port201",
        courseName: "Língua Portuguesa e Literatura Aplicada II",
        topicId: "port_u2",
        topicName: "Concordância Verbal",
        unitName: "Unidade 2 - Gramática Aplicada",
        question: "Na frase 'Publicaram-se os editais de monitoria do campus', a flexão do verbo no plural justifica-se porque:",
        options: [
          "O termo 'editais de monitoria' atua como sujeito paciente na voz passiva sintética",
          "O pronome 'se' atua como índice de indeterminação do sujeito",
          "O verbo concorda obrigatoriamente com a palavra 'campus'",
          "Trata-se de oração sem sujeito que exige verbo no plural",
        ],
        correctIndex: 0,
        explanation: "Com a partícula apassivadora 'se', o verbo transitivo direto concorda em número com o sujeito paciente ('os editais foram publicados').",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 2 - Concordância Verbal",
      },
    ],
    memoryPairs: [
      { id: "mem_port_1", courseId: "ifes-port201", courseName: "Língua Portuguesa e Literatura Aplicada II", topicName: "Redação Oficial", termA: "Respeitosamente", termB: "Fecho oficial para autoridades de hierarquia superior", hint: "Fecho Formal", referenceSource: "AVA IFES" },
      { id: "mem_port_2", courseId: "ifes-port201", courseName: "Língua Portuguesa e Literatura Aplicada II", topicName: "Redação Oficial", termA: "Atenciosamente", termB: "Fecho oficial para mesma hierarquia ou inferior", hint: "Fecho Padrão", referenceSource: "AVA IFES" },
      { id: "mem_port_3", courseId: "ifes-port201", courseName: "Língua Portuguesa e Literatura Aplicada II", topicName: "Sintaxe", termA: "Partícula SE", termB: "Apassivadora com VTD ou indeterminadora com VTI", hint: "Função Sintática", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_port_1", courseId: "ifes-port201", courseName: "Língua Portuguesa e Literatura Aplicada II", topicName: "Redação", word: "COESAO", displayWord: "Coesão", hint: "Ligação gramatical lógica entre partes de um texto", explanation: "A coesão textual garante a fluidez dos relatórios acadêmicos.", referenceSource: "AVA IFES" },
      { id: "w_port_2", courseId: "ifes-port201", courseName: "Língua Portuguesa e Literatura Aplicada II", topicName: "Redação", word: "OFICIO", displayWord: "Ofício", hint: "Comunicação oficial externa dirigida a outra instituição", explanation: "O ofício é o instrumento de comunicação externa oficial.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_port_1", courseId: "ifes-port201", courseName: "Língua Portuguesa e Literatura Aplicada II", topicName: "Estrutura Textual", equation: "Um relatório técnico deve ter no máximo 2.400 palavras. Se o autor já redigiu 1.800 palavras distribuídas em 6 páginas, quantas palavras por página restam para as últimas 2 páginas?", options: [200, 250, 300, 350], correctAnswer: 300, type: "Função", explanation: "Faltam 2.400 - 1.800 = 600 palavras. Divididas em 2 páginas = 300 palavras por página.", referenceSource: "AVA IFES • Normas de Publicação" },
    ],
    logicChallenges: [
      { id: "l_port_1", courseId: "ifes-port201", courseName: "Língua Portuguesa e Literatura Aplicada II", topicName: "Pronomes de Tratamento", title: "Concordância de Pronomes", instruction: "Identifique a concordância gramaticalmente correta:", question: "Ao se dirigir a um Reitor do IFES ('Vossa Magnificência'), os pronomes possessivos devem ser flexionados em:", options: ["Terceira pessoa ('sua autoridade', 'seu parecer')", "Segunda pessoa ('vossa autoridade', 'vosso parecer')", "Primeira pessoa do plural ('nossa autoridade')", "Sem flexão gramatical"], correctAnswer: "Terceira pessoa ('sua autoridade', 'seu parecer')", explanation: "Embora os pronomes de tratamento se refiram à 2ª pessoa, exigem gramaticalmente concordância na 3ª pessoa.", referenceSource: "AVA IFES • Pronomes de Tratamento" },
    ],
  },

  // 6. GESTÃO DE PESSOAS & COMPORTAMENTO ORGANIZACIONAL
  "Gestão de Pessoas & Comportamento Organizacional": {
    topics: [
      {
        id: "gp_u1",
        name: "Recrutamento, Seleção e Gestão por Competências",
        unitName: "Unidade 1 - Captação de Talentos",
        description: "Mapeamento do CHA (Conhecimento, Habilidade e Atitude) e técnicas de seleção.",
        keyConcepts: ["CHA", "Recrutamento Interno", "Seleção por Competências", "Entrevista Comportamental"],
        referenceSummary: "Ementa oficial IFES - Módulo de Gestão de Pessoas e Captação de Talentos.",
        difficulty: "Médio",
      },
      {
        id: "gp_u2",
        name: "Treinamento, Desenvolvimento e Avaliação 360°",
        unitName: "Unidade 2 - Desenvolvimento Humano",
        description: "Levantamento de Necessidades de Treinamento (LNT), avaliação 360° e feedback contínuo.",
        keyConcepts: ["LNT", "Avaliação 360 Graus", "Feedback Contínuo", "Plano de Desenvolvimento"],
        referenceSummary: "Ementa oficial IFES - Desenvolvimento Humano e Avaliação de Desempenho.",
        difficulty: "Médio",
      },
      {
        id: "gp_u3",
        name: "Clima, Cultura e Liderança Situacional",
        unitName: "Unidade 3 - Comportamento e Dinâmica",
        description: "Liderança Situacional de Hersey e Blanchard, clima organizacional, turnover e absenteísmo.",
        keyConcepts: ["Liderança Situacional", "Turnover", "Absenteísmo", "Cultura Organizacional"],
        referenceSummary: "Ementa oficial IFES - Comportamento Organizacional e Liderança.",
        difficulty: "Difícil",
      },
    ],
    questions: [
      {
        id: "q_gp_1",
        courseId: "ifes-gp201",
        courseName: "Gestão de Pessoas & Comportamento Organizacional",
        topicId: "gp_u1",
        topicName: "Gestão por Competências",
        unitName: "Unidade 1 - Captação de Talentos",
        question: "No modelo de Gestão por Competências adotado no IFES, o acrônimo 'CHA' sintetiza as seguintes dimensões individuais:",
        options: [
          "Conhecimentos (saber), Habilidades (saber fazer) e Atitudes (querer fazer)",
          "Cargos, Horários e Atividades",
          "Controle, Hierarquia e Autoridade",
          "Custos, Homologação e Auditoria",
        ],
        correctIndex: 0,
        explanation: "O CHA representa a tríade clássica de competência: saber teórico, prática técnica e postura comportamental proativa.",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 1 - Gestão por Competências",
      },
      {
        id: "q_gp_2",
        courseId: "ifes-gp201",
        courseName: "Gestão de Pessoas & Comportamento Organizacional",
        topicId: "gp_u2",
        topicName: "Avaliação 360°",
        unitName: "Unidade 2 - Desenvolvimento Humano",
        question: "Na avaliação de desempenho de 360 graus estudada em Gestão de Pessoas, o colaborador é avaliado por:",
        options: [
          "Superiores imediatos, pares de equipe, subordinados, clientes e pela sua própria autoavaliação",
          "Exclusivamente pelo diretor presidente da empresa",
          "Apenas por consultores de auditoria externa contratada",
          "Por um sorteio aleatório de colegas sem critério estabelecido",
        ],
        correctIndex: 0,
        explanation: "A avaliação circular 360 graus coleta percepções de todos os agentes que interagem rotineiramente com o profissional.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 2 - Avaliação de Desempenho",
      },
      {
        id: "q_gp_3",
        courseId: "ifes-gp201",
        courseName: "Gestão de Pessoas & Comportamento Organizacional",
        topicId: "gp_u3",
        topicName: "Liderança Situacional",
        unitName: "Unidade 3 - Comportamento e Dinâmica",
        question: "Na Teoria da Liderança Situacional de Hersey e Blanchard, para um colaborador com baixa maturidade técnica na tarefa (M1), o líder deve adotar o estilo de:",
        options: [
          "Direção (instruir com clareza, determinar o que fazer e acompanhar de perto)",
          "Delegação irrestrita sem nenhum acompanhamento de entregas",
          "Apoio exclusivamente emocional sem orientações de trabalho",
          "Desligamento sumário sem fornecer oportunidade de aprendizado",
        ],
        correctIndex: 0,
        explanation: "Colaboradores em estágio inicial de aprendizagem exigem diretrizes específicas e supervisão atenta para ganho de segurança operacional.",
        difficulty: "Difícil",
        referenceSource: "AVA IFES • Unidade 3 - Liderança Situacional",
      },
    ],
    memoryPairs: [
      { id: "mem_gp_1", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Competências", termA: "CHA", termB: "Conhecimentos (saber), Habilidades (fazer) e Atitudes (querer)", hint: "Competências", referenceSource: "AVA IFES" },
      { id: "mem_gp_2", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Avaliação", termA: "Avaliação 360°", termB: "Feedback integral de chefias, colegas, subordinados e clientes", hint: "Avaliação Circular", referenceSource: "AVA IFES" },
      { id: "mem_gp_3", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Treinamento", termA: "LNT", termB: "Levantamento prévio das Necessidades Reais de Treinamento", hint: "Diagnóstico", referenceSource: "AVA IFES" },
      { id: "mem_gp_4", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Métricas", termA: "Turnover", termB: "Índice de rotatividade entre admissões e desligamentos", hint: "Rotatividade", referenceSource: "AVA IFES" },
      { id: "mem_gp_5", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Métricas", termA: "Absenteísmo", termB: "Percentual de faltas e ausências no expediente de trabalho", hint: "Faltas", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_gp_1", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Recursos Humanos", word: "TALENTO", displayWord: "Talento", hint: "Profissional com alto potencial e entrega diferenciada", explanation: "A retenção de talentos é meta estratégica da gestão de pessoas.", referenceSource: "AVA IFES" },
      { id: "w_gp_2", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Comunicação", word: "FEEDBACK", displayWord: "Feedback", hint: "Retorno construtivo sobre o desempenho do colaborador", explanation: "O feedback contínuo orienta o plano de desenvolvimento individual.", referenceSource: "AVA IFES" },
      { id: "w_gp_3", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Cultura", word: "CULTURA", displayWord: "Cultura", hint: "Valores, crenças e normas compartilhadas na empresa", explanation: "A cultura organizacional estabelece os padrões de conduta coletiva.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_gp_1", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Indicadores de RH", equation: "Uma empresa manteve efetivo médio de 100 colaboradores. No ano, houve 10 admissões e 10 desligamentos. Qual foi a taxa de Turnover anual?", options: [5, 10, 15, 20], correctAnswer: 10, type: "Porcentagem", explanation: "Turnover = ((10 + 10) ÷ 2) ÷ 100 × 100 = 10%.", referenceSource: "AVA IFES • Métricas de Gestão de Pessoas" },
      { id: "m_gp_2", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Indicadores de RH", equation: "Em uma equipe de 20 pessoas com 160h previstas no mês (total 3.200h), ocorreram 160h de ausências. Qual a taxa de absenteísmo?", options: [3, 4, 5, 8], correctAnswer: 5, type: "Porcentagem", explanation: "Absenteísmo = (160 ÷ 3.200) × 100 = 5%.", referenceSource: "AVA IFES • Métricas de Gestão de Pessoas" },
    ],
    logicChallenges: [
      { id: "l_gp_1", courseId: "ifes-gp201", courseName: "Gestão de Pessoas & Comportamento Organizacional", topicName: "Liderança", title: "Maturidade e Estilo", instruction: "Selecione a conduta gerencial adequada:", question: "Se um novo contratado tem alta disposição mas ainda não domina o software institucional (M1), o gestor deve:", options: ["Instruir detalhadamente e orientar passo a passo (Direção)", "Delegar a tarefa complexa sem qualquer supervisão", "Advertir formalmente por falta de conhecimento prévio", "Transferir imediatamente para outro setor"], correctAnswer: "Instruir detalhadamente e orientar passo a passo (Direção)", explanation: "No estágio M1, o estilo Diretivo é fundamental para assegurar conformidade e aprendizado seguro.", referenceSource: "AVA IFES • Liderança Situacional" },
    ],
  },

  // 7. MARKETING & COMUNICAÇÃO EMPRESARIAL
  "Marketing & Comunicação Empresarial": {
    topics: [
      {
        id: "mkt_u1",
        name: "Composto de Marketing (4 Ps) e Posicionamento",
        unitName: "Unidade 1 - Fundamentos do Marketing Mix",
        description: "Produto, Preço, Praça e Promoção, segmentação de mercado e proposta de valor.",
        keyConcepts: ["4 Ps", "Segmentação", "Posicionamento de Mercado", "Proposta de Valor"],
        referenceSummary: "Ementa oficial IFES - Fundamentos do Composto de Marketing.",
        difficulty: "Fácil",
      },
      {
        id: "mkt_u2",
        name: "Marketing Digital e Funil de Vendas",
        unitName: "Unidade 2 - Inbound Marketing e Métricas",
        description: "Etapas do funil (ToFu, MoFu, BoFu), CAC, LTV, leads qualificados e taxa de conversão.",
        keyConcepts: ["Funil de Vendas", "CAC", "LTV", "Inbound Marketing"],
        referenceSummary: "Ementa oficial IFES - Marketing Digital e Métricas de Conversão.",
        difficulty: "Médio",
      },
      {
        id: "mkt_u3",
        name: "Comunicação Integrada e Gestão de Marca (Branding)",
        unitName: "Unidade 3 - Branding e Reputação",
        description: "Identidade visual, tom de voz, reputação institucional e Net Promoter Score (NPS).",
        keyConcepts: ["Branding", "Tom de Voz", "NPS", "Omnichannel"],
        referenceSummary: "Ementa oficial IFES - Gestão de Marcas e Reputação Corporativa.",
        difficulty: "Difícil",
      },
    ],
    questions: [
      {
        id: "q_mkt_1",
        courseId: "ifes-mkt205",
        courseName: "Marketing & Comunicação Empresarial",
        topicId: "mkt_u1",
        topicName: "Composto de Marketing",
        unitName: "Unidade 1 - Fundamentos do Marketing Mix",
        question: "No Composto de Marketing clássico (4 Ps) formulado por McCarthy e Kotler, o 'P' de 'Praça' (Place) refere-se a:",
        options: [
          "Aos canais de distribuição e logística para disponibilizar a oferta ao consumidor",
          "Exclusivamente a praças públicas físicas de lazer",
          "Ao cálculo matemático da margem líquida unitária",
          "Aos comerciais transmitidos em rede aberta de televisão",
        ],
        correctIndex: 0,
        explanation: "Praça engloba a gestão de canais, intermediários e rotas de entrega física ou digital do produto ao cliente.",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 1 - Os 4 Ps do Marketing",
      },
      {
        id: "q_mkt_2",
        courseId: "ifes-mkt205",
        courseName: "Marketing & Comunicação Empresarial",
        topicId: "mkt_u2",
        topicName: "Métricas de Marketing",
        unitName: "Unidade 2 - Inbound Marketing e Métricas",
        question: "A métrica CAC (Custo de Aquisição de Clientes) é calculada pela razão entre:",
        options: [
          "O total de investimentos em marketing e vendas dividido pelo número de novos clientes adquiridos",
          "O faturamento anual dividido pelo total de funcionários",
          "O número de seguidores em redes sociais pelo total de curtidas",
          "O estoque total da loja pelo custo de fabricação",
        ],
        correctIndex: 0,
        explanation: "CAC = Gastos Totais de Aquisição ÷ Novos Clientes Conquistados.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 2 - Métricas de Marketing",
      },
      {
        id: "q_mkt_3",
        courseId: "ifes-mkt205",
        courseName: "Marketing & Comunicação Empresarial",
        topicId: "mkt_u3",
        topicName: "Gestão da Marca",
        unitName: "Unidade 3 - Branding e Reputação",
        question: "O Net Promoter Score (NPS) é uma metodologia amplamente empregada para mensurar:",
        options: [
          "O grau de fidelidade e propensão dos clientes a recomendarem a empresa para terceiros",
          "O valor patrimonial líquido da marca perante a receita federal",
          "O tempo médio de carregamento do website corporativo",
          "A quantidade de peças rejeitadas na esteira de produção",
        ],
        correctIndex: 0,
        explanation: "O NPS classifica clientes em Promotores, Neutros e Detratores a partir da pergunta: 'Em uma escala de 0 a 10, o quanto recomendaria nossa marca?'.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 3 - NPS e Lealdade de Marca",
      },
    ],
    memoryPairs: [
      { id: "mem_mkt_1", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Mix", termA: "4 Ps", termB: "Produto, Preço, Praça (Distribuição) e Promoção", hint: "Marketing Mix", referenceSource: "AVA IFES" },
      { id: "mem_mkt_2", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Métricas", termA: "CAC", termB: "Custo total de marketing e vendas dividido por novos clientes", hint: "Aquisição", referenceSource: "AVA IFES" },
      { id: "mem_mkt_3", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Métricas", termA: "LTV", termB: "Valor financeiro que o cliente gera durante seu relacionamento", hint: "Ciclo de Vida", referenceSource: "AVA IFES" },
      { id: "mem_mkt_4", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Funil", termA: "ToFu", termB: "Topo do funil focado em aprendizado e descoberta", hint: "Atração", referenceSource: "AVA IFES" },
      { id: "mem_mkt_5", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Satisfação", termA: "NPS", termB: "Métrica de recomendação de clientes em escala 0 a 10", hint: "Lealdade", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_mkt_1", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Branding", word: "BRANDING", displayWord: "Branding", hint: "Gestão estratégica e construção da percepção de uma marca", explanation: "Branding constrói laços emocionais duradouros com os consumidores.", referenceSource: "AVA IFES" },
      { id: "w_mkt_2", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Mercado", word: "PUBLICO", displayWord: "Público", hint: "Segmento de mercado-alvo a quem se destina a oferta", explanation: "Definir o público-alvo garante assertividade nas campanhas.", referenceSource: "AVA IFES" },
      { id: "w_mkt_3", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Digital", word: "LEADS", displayWord: "Leads", hint: "Oportunidades de contato que manifestaram interesse", explanation: "Nutrir leads qualificados acelera a conversão em vendas.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_mkt_1", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "CAC", equation: "Um projeto júnior do IFES investiu R$ 6.000 em campanhas e conquistou 30 novos clientes. Qual foi o CAC unitário?", options: [150, 180, 200, 250], correctAnswer: 200, type: "Financeira", explanation: "CAC = R$ 6.000 ÷ 30 clientes = R$ 200 por cliente conquistado.", referenceSource: "AVA IFES • Métricas de Marketing" },
      { id: "m_mkt_2", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Conversão", equation: "Uma página virtual recebeu 2.000 acessos e concretizou 60 matrículas. Qual foi a taxa de conversão?", options: [2, 3, 4, 5], correctAnswer: 3, type: "Porcentagem", explanation: "Taxa de conversão = (60 ÷ 2.000) × 100 = 3%.", referenceSource: "AVA IFES • Métricas de Marketing" },
    ],
    logicChallenges: [
      { id: "l_mkt_1", courseId: "ifes-mkt205", courseName: "Marketing & Comunicação Empresarial", topicName: "Estratégia", title: "Relação LTV / CAC", instruction: "Analise a viabilidade do modelo de negócios:", question: "Para que um negócio seja financeiramente saudável e sustentável, a relação entre LTV e CAC deve ser idealmente:", options: ["LTV significativamente superior ao CAC (LTV >= 3x CAC)", "CAC muito superior ao LTV", "LTV igual a zero", "Desconsiderar o custo de aquisição"], correctAnswer: "LTV significativamente superior ao CAC (LTV >= 3x CAC)", explanation: "O retorno gerado pelo cliente ao longo do tempo deve superar com folga o custo incorrido para conquistá-lo.", referenceSource: "AVA IFES • Gestão Estratégica de Marketing" },
    ],
  },

  // 8. CONTABILIDADE GERAL E TRIBUTÁRIA
  "Contabilidade Geral e Tributária": {
    topics: [
      {
        id: "cont_u1",
        name: "Patrimônio e Método das Partidas Dobradas",
        unitName: "Unidade 1 - Escrituração e Equação Patrimonial",
        description: "Ativo, Passivo, Patrimônio Líquido e mecanismos universais de débito e crédito.",
        keyConcepts: ["Partidas Dobradas", "Ativo", "Passivo", "Patrimônio Líquido"],
        referenceSummary: "Ementa oficial IFES - Mecanismos de Escrituração e Partidas Dobradas.",
        difficulty: "Médio",
      },
      {
        id: "cont_u2",
        name: "Balanço Patrimonial e Regime de Competência",
        unitName: "Unidade 2 - Demonstrações Contábeis",
        description: "Estrutura do Balanço Patrimonial, regime de competência versus caixa e DRE.",
        keyConcepts: ["Regime de Competência", "Balanço Patrimonial", "Ativo Não Circulante", "DRE"],
        referenceSummary: "Ementa oficial IFES - Relatórios Contábeis Obrigatórios.",
        difficulty: "Difícil",
      },
      {
        id: "cont_u3",
        name: "Regimes Tributários e Gestão Fiscal",
        unitName: "Unidade 3 - Gestão Tributária",
        description: "Simples Nacional, Lucro Presumido, Lucro Real, ICMS, ISS e obrigações fiscais.",
        keyConcepts: ["Simples Nacional", "Lucro Presumido", "ICMS", "Planejamento Tributário"],
        referenceSummary: "Ementa oficial IFES - Legislação Tributária Aplicada.",
        difficulty: "Difícil",
      },
    ],
    questions: [
      {
        id: "q_cont_1",
        courseId: "ifes-cont206",
        courseName: "Contabilidade Geral e Tributária",
        topicId: "cont_u1",
        topicName: "Equação Patrimonial",
        unitName: "Unidade 1 - Escrituração e Equação Patrimonial",
        question: "A Equação Fundamental do Patrimônio na ciência contábil preconiza que:",
        options: [
          "Ativo Total é igual à soma do Passivo Exigível com o Patrimônio Líquido",
          "Ativo é igual a Despesas subtraídas das Receitas brutas",
          "Patrimônio Líquido é igual ao Ativo multiplicado pelo Passivo",
          "Lucro Operacional equivale exatamente ao saldo do caixa diário",
        ],
        correctIndex: 0,
        explanation: "Ativo (aplicação de recursos) = Passivo (recursos de terceiros) + Patrimônio Líquido (recursos próprios).",
        difficulty: "Fácil",
        referenceSource: "AVA IFES • Unidade 1 - Equação Patrimonial",
      },
      {
        id: "q_cont_2",
        courseId: "ifes-cont206",
        courseName: "Contabilidade Geral e Tributária",
        topicId: "cont_u2",
        topicName: "Regime de Competência",
        unitName: "Unidade 2 - Demonstrações Contábeis",
        question: "De acordo com o Princípio Contábil da Competência ensinado no IFES, receitas e despesas devem ser contabilizadas:",
        options: [
          "No momento em que ocorre o fato gerador, independentemente de quando o valor é recebido ou pago",
          "Apenas no dia útil em que o dinheiro efetivamente entra na conta bancária",
          "Somente ao final do ano fiscal após auditoria externa",
          "Quando o cliente assinar o termo de quitação final",
        ],
        correctIndex: 0,
        explanation: "O Regime de Competência vincula as operações ao período em que as obrigações e direitos foram originados.",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 2 - Regime de Competência",
      },
      {
        id: "q_cont_3",
        courseId: "ifes-cont206",
        courseName: "Contabilidade Geral e Tributária",
        topicId: "cont_u3",
        topicName: "Regimes Tributários",
        unitName: "Unidade 3 - Gestão Tributária",
        question: "O Simples Nacional é um regime simplificado de arrecadação tributária recolhido mensalmente mediante guia única denominada:",
        options: [
          "DAS (Documento de Arrecadação do Simples Nacional)",
          "DARF avulso para cada secretaria municipal",
          "Carnê-Leão de recolhimento físico",
          "Nota Promissória sem registro contábil",
        ],
        correctIndex: 0,
        explanation: "O DAS unifica tributos federais, estaduais e municipais (como IRPJ, CSLL, PIS, COFINS, IPI, CPP, ICMS e ISS).",
        difficulty: "Médio",
        referenceSource: "AVA IFES • Unidade 3 - Tributação e Simples Nacional",
      },
    ],
    memoryPairs: [
      { id: "mem_cont_1", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Partidas Dobradas", termA: "Luca Pacioli", termB: "Criador do método das Partidas Dobradas: Débito igual a Crédito", hint: "Pai da Contabilidade", referenceSource: "AVA IFES" },
      { id: "mem_cont_2", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Patrimônio", termA: "Ativo", termB: "Bens e direitos controlados que gerarão benefícios futuros", hint: "Aplicações", referenceSource: "AVA IFES" },
      { id: "mem_cont_3", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Patrimônio", termA: "Passivo", termB: "Obrigações exigíveis com terceiros derivadas de fatos passados", hint: "Obrigações", referenceSource: "AVA IFES" },
      { id: "mem_cont_4", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Demonstrações", termA: "Competência", termB: "Reconhecimento das operações no momento do fato gerador", hint: "Princípio", referenceSource: "AVA IFES" },
      { id: "mem_cont_5", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Tributos", termA: "DAS", termB: "Guia unificada mensal de tributos do Simples Nacional", hint: "Guia Fiscal", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_cont_1", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Escrituração", word: "DEBITO", displayWord: "Débito", hint: "Aplicação de recursos no lançamento pelas partidas dobradas", explanation: "Contas de ativo e despesas aumentam a débito.", referenceSource: "AVA IFES" },
      { id: "w_cont_2", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Escrituração", word: "CREDITO", displayWord: "Crédito", hint: "Origem de recursos registrada nas contas contábeis", explanation: "Contas de passivo, patrimônio líquido e receitas aumentam a crédito.", referenceSource: "AVA IFES" },
      { id: "w_cont_3", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Demonstrações", word: "BALANCO", displayWord: "Balanço", hint: "Demonstração da posição patrimonial estática da empresa", explanation: "O Balanço Patrimonial evidencia o equilíbrio financeiro da firma.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_cont_1", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Equação Patrimonial", equation: "Uma entidade do IFES possui Ativo Total de R$ 150.000 e Passivo Exigível de R$ 60.000. Qual o valor do Patrimônio Líquido?", options: [70000, 80000, 90000, 100000], correctAnswer: 90000, type: "Financeira", explanation: "PL = Ativo - Passivo = R$ 150.000 - R$ 60.000 = R$ 90.000.", referenceSource: "AVA IFES • Equação Patrimonial" },
      { id: "m_cont_2", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Depreciação", equation: "Um veículo adquirido por R$ 50.000 possui vida útil de 5 anos e valor residual zero. Qual a depreciação anual linear?", options: [8000, 10000, 12000, 15000], correctAnswer: 10000, type: "Financeira", explanation: "Depreciação anual = R$ 50.000 ÷ 5 anos = R$ 10.000 por ano.", referenceSource: "AVA IFES • Demonstrações Contábeis" },
    ],
    logicChallenges: [
      { id: "l_cont_1", courseId: "ifes-cont206", courseName: "Contabilidade Geral e Tributária", topicName: "Escrituração", title: "Partidas Dobradas na Prática", instruction: "Identifique o lançamento correto da operação:", question: "Ao comprar R$ 5.000 de materiais de escritório à vista em dinheiro, a escrituração correta é:", options: ["Debita Estoque de Materiais (aumento do Ativo) e Credita Caixa (redução do Ativo)", "Credita Estoque e Debita Despesa sem contrapartida", "Debita Passivo e Credita Receita", "Lançamento em conta de compensação"], correctAnswer: "Debita Estoque de Materiais (aumento do Ativo) e Credita Caixa (redução do Ativo)", explanation: "O fato permutativo transfere valor entre elementos do próprio Ativo sem alterar o Patrimônio Líquido inicial.", referenceSource: "AVA IFES • Partidas Dobradas" },
    ],
  },

  // 9. PROGRAMAÇÃO WEB (FRONT-END & BACK-END)
  "Programação Web (Front-End & Back-End)": {
    topics: [
      { id: "web_u1", name: "HTML5 Semântico e Acessibilidade", unitName: "Unidade 1 - Estruturação Web", description: "Tags semânticas, SEO e diretrizes WCAG.", keyConcepts: ["header/main/article", "ARIA", "Semântica", "Formulários"], referenceSummary: "Ementa oficial IFES - Programação Web Unidade 1.", difficulty: "Fácil" },
      { id: "web_u2", name: "CSS3, Flexbox, Grid e Responsividade", unitName: "Unidade 2 - Estilização Moderna", description: "Layout fluido, Media Queries e Design Systems.", keyConcepts: ["Flexbox", "CSS Grid", "Media Queries", "Box Model"], referenceSummary: "Ementa oficial IFES - Programação Web Unidade 2.", difficulty: "Médio" },
      { id: "web_u3", name: "JavaScript Assíncrono e APIs REST", unitName: "Unidade 3 - Interatividade e Back-End", description: "Fetch API, Promises, async/await, JSON e verbos HTTP.", keyConcepts: ["Async/Await", "REST", "JSON", "Status HTTP"], referenceSummary: "Ementa oficial IFES - Programação Web Unidade 3.", difficulty: "Difícil" },
    ],
    questions: [
      { id: "q_web_1", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicId: "web_u1", topicName: "HTML5 Semântico e Acessibilidade", unitName: "Unidade 1", question: "No HTML5 semântico, qual tag deve envolver o conteúdo principal único e central da página, auxiliando leitores de tela?", options: ["<main>", "<div>", "<span>", "<marquee>"], correctIndex: 0, explanation: "A tag <main> delimita o conteúdo dominante do documento, melhorando acessibilidade (WCAG) e indexação.", difficulty: "Fácil", referenceSource: "AVA IFES • Programação Web Unidade 1" },
      { id: "q_web_2", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicId: "web_u2", topicName: "CSS3, Flexbox, Grid e Responsividade", unitName: "Unidade 2", question: "No CSS Flexbox, qual propriedade alinha os itens filhos ao longo do eixo principal (main axis)?", options: ["justify-content", "align-items", "z-index", "grid-template"], correctIndex: 0, explanation: "justify-content controla a distribuição no eixo principal, enquanto align-items atua no eixo transversal.", difficulty: "Médio", referenceSource: "AVA IFES • Programação Web Unidade 2" },
      { id: "q_web_3", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicId: "web_u3", topicName: "JavaScript Assíncrono e APIs REST", unitName: "Unidade 3", question: "Em uma API RESTful, qual código de status HTTP indica que um novo recurso foi criado com sucesso via POST?", options: ["201 Created", "404 Not Found", "500 Internal Server Error", "301 Moved Permanently"], correctIndex: 0, explanation: "O status 201 Created confirma criação de recurso no servidor; 200 OK indica sucesso genérico.", difficulty: "Médio", referenceSource: "AVA IFES • Programação Web Unidade 3" },
    ],
    memoryPairs: [
      { id: "mem_web_1", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "HTML5 Semântico e Acessibilidade", termA: "Tag <main>", termB: "Delimita o conteúdo principal único para acessibilidade e SEO", hint: "Semântica HTML5", referenceSource: "AVA IFES" },
      { id: "mem_web_2", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "CSS3, Flexbox, Grid e Responsividade", termA: "Flexbox", termB: "Modelo de layout unidimensional para alinhar linhas ou colunas", hint: "CSS3 Layout", referenceSource: "AVA IFES" },
      { id: "mem_web_3", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "JavaScript Assíncrono e APIs REST", termA: "Promise", termB: "Objeto que representa conclusão ou falha futura de operação assíncrona", hint: "JS Assíncrono", referenceSource: "AVA IFES" },
      { id: "mem_web_4", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "JavaScript Assíncrono e APIs REST", termA: "Status 201", termB: "Resposta HTTP que confirma criação de novo recurso via POST", hint: "API REST", referenceSource: "AVA IFES" },
      { id: "mem_web_5", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "JavaScript Assíncrono e APIs REST", termA: "CORS", termB: "Mecanismo de segurança que controla requisições entre origens distintas", hint: "Segurança Web", referenceSource: "AVA IFES" },
      { id: "mem_web_6", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "CSS3, Flexbox, Grid e Responsividade", termA: "CSS Grid", termB: "Sistema bidimensional de layout baseado em linhas e colunas", hint: "Layout 2D", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_web_1", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "JavaScript Assíncrono e APIs REST", word: "PROMISE", displayWord: "Promise", hint: "Objeto JavaScript para lidar com operações assíncronas", explanation: "Promises podem estar pendentes, resolvidas ou rejeitadas.", referenceSource: "AVA IFES" },
      { id: "w_web_2", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "HTML5 Semântico e Acessibilidade", word: "SEMANTICA", displayWord: "Semântica", hint: "Uso de tags HTML com significado claro para navegador e leitores", explanation: "Tags como article, nav e header dão significado estrutural ao DOM.", referenceSource: "AVA IFES" },
      { id: "w_web_3", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "CSS3, Flexbox, Grid e Responsividade", word: "FLEXBOX", displayWord: "Flexbox", hint: "Modelo CSS para distribuição flexível em um eixo", explanation: "Facilita alinhamento responsivo sem hacks de posicionamento.", referenceSource: "AVA IFES" },
      { id: "w_web_4", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "JavaScript Assíncrono e APIs REST", word: "ENDPOINT", displayWord: "Endpoint", hint: "URL específica exposta por uma API para receber requisições", explanation: "Cada endpoint atende verbos HTTP específicos como GET ou POST.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_web_1", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "CSS3, Flexbox, Grid e Responsividade", equation: "Um contêiner tem 1200px de largura com 4 colunas iguais de Grid e gap de 20px entre elas (3 gaps). Qual a largura de cada coluna?", options: [275, 285, 295, 300], correctAnswer: 285, type: "Computacional", explanation: "Largura útil = 1200 - (3 × 20) = 1140px. 1140 ÷ 4 = 285px.", referenceSource: "AVA IFES • CSS Grid" },
      { id: "m_web_2", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "JavaScript Assíncrono e APIs REST", equation: "Uma API com limite de 120 req/min recebeu 3 requisições por segundo durante 30 segundos. Quantas requisições restam na cota?", options: [20, 30, 45, 60], correctAnswer: 30, type: "Computacional", explanation: "Consumidas = 3 × 30 = 90. Restam 120 - 90 = 30 requisições.", referenceSource: "AVA IFES • APIs REST" },
    ],
    logicChallenges: [
      { id: "l_web_1", courseId: "ifes-info-web", courseName: "Programação Web (Front-End & Back-End)", topicName: "JavaScript Assíncrono e APIs REST", title: "Event Loop em JavaScript", instruction: "Determine a ordem de execução no console:", question: "console.log('A'); setTimeout(() => console.log('B'), 0); Promise.resolve().then(() => console.log('C')); console.log('D');", options: ["A, D, C, B", "A, B, C, D", "A, C, D, B", "D, A, B, C"], correctAnswer: "A, D, C, B", explanation: "Código síncrono roda primeiro (A, D), depois a fila de microtasks (Promise C), e por fim macrotasks (setTimeout B).", referenceSource: "AVA IFES • Event Loop JS" },
    ],
  },

  // 10. ALGORITMOS E ESTRUTURA DE DADOS II
  "Algoritmos e Estrutura de Dados II": {
    topics: [
      { id: "edd_u1", name: "Complexidade de Algoritmos (Big-O)", unitName: "Unidade 1 - Análise Assintótica", description: "Cálculo de tempo e espaço assintóticos: O(1), O(log n), O(n), O(n²).", keyConcepts: ["Notação Big-O", "Pior Caso", "Busca Binária", "Crescimento"], referenceSummary: "Ementa oficial IFES - Estruturas de Dados II.", difficulty: "Médio" },
      { id: "edd_u2", name: "Pilhas, Filas e Listas Encadeadas", unitName: "Unidade 2 - Estruturas Lineares", description: "Alocação dinâmica, ponteiros, LIFO e FIFO.", keyConcepts: ["LIFO", "FIFO", "Nós e Ponteiros", "Complexidade O(1)"], referenceSummary: "Ementa oficial IFES - Estruturas Lineares.", difficulty: "Médio" },
      { id: "edd_u3", name: "Árvores Binárias, Grafos e Ordenação", unitName: "Unidade 3 - Estruturas Não-Lineares", description: "BST, percursos (pré/em/pós-ordem), QuickSort, MergeSort e BFS/DFS.", keyConcepts: ["BST", "MergeSort", "Recursão", "Grafos"], referenceSummary: "Ementa oficial IFES - Árvores e Ordenação.", difficulty: "Difícil" },
    ],
    questions: [
      { id: "q_edd_1", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicId: "edd_u1", topicName: "Complexidade de Algoritmos (Big-O)", unitName: "Unidade 1", question: "Qual é a complexidade de tempo no pior caso da Busca Binária em um vetor ordenado de N elementos?", options: ["O(log n)", "O(n)", "O(n²)", "O(n log n)"], correctIndex: 0, explanation: "A cada comparação a busca binária descarta metade do espaço de busca, resultando em O(log₂ n).", difficulty: "Médio", referenceSource: "AVA IFES • Análise Assintótica" },
      { id: "q_edd_2", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicId: "edd_u2", topicName: "Pilhas, Filas e Listas Encadeadas", unitName: "Unidade 2", question: "Em uma estrutura de dados do tipo Pilha (Stack), a política de acesso e remoção dos elementos segue o princípio:", options: ["LIFO (Last In, First Out)", "FIFO (First In, First Out)", "Acesso Aleatório Direto", "Ordenação por Prioridade"], correctIndex: 0, explanation: "Na Pilha, o último elemento inserido (push) no topo é sempre o primeiro a ser removido (pop).", difficulty: "Fácil", referenceSource: "AVA IFES • Estruturas Lineares" },
      { id: "q_edd_3", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicId: "edd_u3", topicName: "Árvores Binárias, Grafos e Ordenação", unitName: "Unidade 3", question: "Em uma Árvore Binária de Busca (BST), qual percurso visita os nós exatamente em ordem crescente de valores?", options: ["Em-ordem (In-order)", "Pré-ordem (Pre-order)", "Pós-ordem (Post-order)", "Busca em Largura (BFS)"], correctIndex: 0, explanation: "O percurso Em-ordem visita subárvore esquerda, raiz e subárvore direita, produzindo sequência ordenada na BST.", difficulty: "Difícil", referenceSource: "AVA IFES • Árvores Binárias" },
    ],
    memoryPairs: [
      { id: "mem_edd_1", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Complexidade de Algoritmos (Big-O)", termA: "O(log n)", termB: "Complexidade da Busca Binária ao dividir o vetor ao meio", hint: "Logarítmica", referenceSource: "AVA IFES" },
      { id: "mem_edd_2", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Pilhas, Filas e Listas Encadeadas", termA: "Pilha (LIFO)", termB: "Último elemento inserido no topo é o primeiro a sair", hint: "Push / Pop", referenceSource: "AVA IFES" },
      { id: "mem_edd_3", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Pilhas, Filas e Listas Encadeadas", termA: "Fila (FIFO)", termB: "Primeiro elemento enfileirado é o primeiro atendido", hint: "Enqueue / Dequeue", referenceSource: "AVA IFES" },
      { id: "mem_edd_4", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Árvores Binárias, Grafos e Ordenação", termA: "MergeSort", termB: "Ordenação por divisão e conquista com complexidade O(n log n)", hint: "Estável", referenceSource: "AVA IFES" },
      { id: "mem_edd_5", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Árvores Binárias, Grafos e Ordenação", termA: "Tabela Hash", termB: "Mapeamento chave-valor com busca média em tempo constante O(1)", hint: "Hashing", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_edd_1", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Árvores Binárias, Grafos e Ordenação", word: "RECURSAO", displayWord: "Recursão", hint: "Técnica em que uma função chama a si mesma até o caso base", explanation: "Essencial para árvores, grafos e algoritmos de divisão e conquista.", referenceSource: "AVA IFES" },
      { id: "w_edd_2", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Pilhas, Filas e Listas Encadeadas", word: "PONTEIRO", displayWord: "Ponteiro", hint: "Referência de memória usada para encadear nós em listas dinâmicas", explanation: "Permite conectar elementos não contíguos na memória RAM.", referenceSource: "AVA IFES" },
      { id: "w_edd_3", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Árvores Binárias, Grafos e Ordenação", word: "ARVORE", displayWord: "Árvore", hint: "Estrutura hierárquica acíclica composta por raiz, nós e folhas", explanation: "Árvores binárias otimizam buscas, índices e expressões.", referenceSource: "AVA IFES" },
      { id: "w_edd_4", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Árvores Binárias, Grafos e Ordenação", word: "GRAFO", displayWord: "Grafo", hint: "Estrutura de vértices conectados por arestas direcionadas ou não", explanation: "Modela redes, rotas e dependências entre entidades.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_edd_1", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Complexidade de Algoritmos (Big-O)", equation: "Um vetor ordenado tem 1.024 elementos. No máximo quantas comparações a Busca Binária realiza para encontrar um item?", options: [8, 10, 11, 16], correctAnswer: 11, type: "Computacional", explanation: "log₂(1024) = 10 divisões + 1 comparação final no caso limite (≈ 11 comparações).", referenceSource: "AVA IFES • Busca Binária" },
      { id: "m_edd_2", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Árvores Binárias, Grafos e Ordenação", equation: "Quantos nós no máximo possui uma árvore binária cheia de altura h = 3 (níveis 0, 1, 2 e 3)?", options: [7, 14, 15, 16], correctAnswer: 15, type: "Computacional", explanation: "2^(h+1) - 1 = 2^4 - 1 = 16 - 1 = 15 nós.", referenceSource: "AVA IFES • Árvores Binárias" },
    ],
    logicChallenges: [
      { id: "l_edd_1", courseId: "ifes-info-algo", courseName: "Algoritmos e Estrutura de Dados II", topicName: "Pilhas, Filas e Listas Encadeadas", title: "Simulação de Pilha", instruction: "Acompanhe as operações push/pop na pilha vazia:", question: "push(10), push(20), pop(), push(30), push(40), pop(). Qual elemento está no topo da pilha?", options: ["30", "10", "20", "40"], correctAnswer: "30", explanation: "Após push(10), push(20) -> pop tira 20. push(30), push(40) -> pop tira 40. Resta 30 no topo.", referenceSource: "AVA IFES • Pilhas" },
    ],
  },

  // 11. BANCO DE DADOS I E MODELAGEM RELACIONAL
  "Banco de Dados I e Modelagem Relacional": {
    topics: [
      { id: "bd_u1", name: "Modelagem Conceitual (DER e Cardinalidade)", unitName: "Unidade 1 - Projeto de Dados", description: "Entidades, atributos, relacionamentos N:N e chaves.", keyConcepts: ["DER", "Cardinalidade", "Entidade Forte", "Chave Estrangeira"], referenceSummary: "Ementa oficial IFES - Banco de Dados I.", difficulty: "Fácil" },
      { id: "bd_u2", name: "Normalização (1FN, 2FN, 3FN)", unitName: "Unidade 2 - Integridade Relacional", description: "Eliminação de redundâncias e dependências transitivas.", keyConcepts: ["1FN", "2FN", "3FN", "Dependência Funcional"], referenceSummary: "Ementa oficial IFES - Formas Normais.", difficulty: "Difícil" },
      { id: "bd_u3", name: "Linguagem SQL (DDL, DML, JOINs)", unitName: "Unidade 3 - Consultas Relacionais", description: "SELECT, WHERE, GROUP BY, INNER/LEFT JOIN e integridade referencial.", keyConcepts: ["INNER JOIN", "GROUP BY", "PRIMARY KEY", "ACID"], referenceSummary: "Ementa oficial IFES - SQL.", difficulty: "Médio" },
    ],
    questions: [
      { id: "q_bd_1", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicId: "bd_u1", topicName: "Modelagem Conceitual (DER e Cardinalidade)", unitName: "Unidade 1", question: "Na modelagem relacional, quando duas entidades possuem um relacionamento Muitos-para-Muitos (N:N), como ele é implementado no projeto lógico?", options: ["Criando uma tabela associativa intermediária com chaves estrangeiras de ambas", "Armazenando uma lista separada por vírgulas em uma coluna", "Fundindo todas as colunas em uma única tabela sem chave", "Ignorando a cardinalidade no banco"], correctIndex: 0, explanation: "Relacionamentos N:N originam uma tabela associativa contendo as chaves estrangeiras das entidades envolvidas.", difficulty: "Médio", referenceSource: "AVA IFES • Modelagem Relacional" },
      { id: "q_bd_2", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicId: "bd_u2", topicName: "Normalização (1FN, 2FN, 3FN)", unitName: "Unidade 2", question: "Para que uma tabela esteja na Terceira Forma Normal (3FN), além de estar na 2FN, ela não pode conter:", options: ["Dependências transitivas entre atributos não-chave", "Chaves primárias numéricas", "Índices compostos", "Campos do tipo VARCHAR"], correctIndex: 0, explanation: "Na 3FN todo atributo não-chave deve depender exclusivamente da chave primária, nunca de outro atributo não-chave.", difficulty: "Difícil", referenceSource: "AVA IFES • Normalização" },
      { id: "q_bd_3", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicId: "bd_u3", topicName: "Linguagem SQL (DDL, DML, JOINs)", unitName: "Unidade 3", question: "Em SQL, qual cláusula filtra os grupos formados pelo GROUP BY após a aplicação de funções de agregação como COUNT ou SUM?", options: ["HAVING", "WHERE", "ORDER BY", "DISTINCT"], correctIndex: 0, explanation: "WHERE filtra linhas individuais antes do agrupamento; HAVING filtra grupos agregados após o GROUP BY.", difficulty: "Médio", referenceSource: "AVA IFES • SQL Consultas" },
    ],
    memoryPairs: [
      { id: "mem_bd_1", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Linguagem SQL (DDL, DML, JOINs)", termA: "ACID", termB: "Atomicidade, Consistência, Isolamento e Durabilidade das transações", hint: "Transações", referenceSource: "AVA IFES" },
      { id: "mem_bd_2", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Linguagem SQL (DDL, DML, JOINs)", termA: "FOREIGN KEY", termB: "Garante integridade referencial ligando coluna à chave de outra tabela", hint: "Relacionamento", referenceSource: "AVA IFES" },
      { id: "mem_bd_3", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Normalização (1FN, 2FN, 3FN)", termA: "1ª Forma Normal", termB: "Exige atributos atômicos sem grupos repetitivos em células", hint: "Atomicidade", referenceSource: "AVA IFES" },
      { id: "mem_bd_4", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Linguagem SQL (DDL, DML, JOINs)", termA: "LEFT JOIN", termB: "Retorna todos os registros da tabela à esquerda mesmo sem par à direita", hint: "Junção SQL", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_bd_1", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Modelagem Conceitual (DER e Cardinalidade)", word: "ENTIDADE", displayWord: "Entidade", hint: "Objeto do mundo real representado por uma tabela no DER", explanation: "Entidades possuem atributos e relacionam-se no modelo conceitual.", referenceSource: "AVA IFES" },
      { id: "w_bd_2", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Linguagem SQL (DDL, DML, JOINs)", word: "CONSULTA", displayWord: "Consulta", hint: "Comando SELECT utilizado para extrair dados filtrados", explanation: "Consultas SQL combinam projeção, seleção e junção de tabelas.", referenceSource: "AVA IFES" },
      { id: "w_bd_3", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Linguagem SQL (DDL, DML, JOINs)", word: "INDICE", displayWord: "Índice", hint: "Estrutura auxiliar para acelerar buscas no banco de dados", explanation: "Índices em B-Tree reduzem drasticamente varreduras sequenciais.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_bd_1", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Linguagem SQL (DDL, DML, JOINs)", equation: "Uma tabela Alunos tem 40 registros e Turmas tem 5 registros. Um CROSS JOIN (produto cartesiano) retornará quantas linhas?", options: [45, 160, 200, 400], correctAnswer: 200, type: "Computacional", explanation: "Produto cartesiano multiplica as cardinalidades: 40 × 5 = 200 linhas.", referenceSource: "AVA IFES • Álgebra Relacional" },
    ],
    logicChallenges: [
      { id: "l_bd_1", courseId: "ifes-info-bd", courseName: "Banco de Dados I e Modelagem Relacional", topicName: "Normalização (1FN, 2FN, 3FN)", title: "Identificação de Violação da 1FN", instruction: "Avalie o esquema da tabela FUNCIONARIO(id, nome, telefones):", question: "Se a coluna 'telefones' armazena '27-9999-1111, 27-8888-2222' na mesma célula, qual forma normal foi violada?", options: ["1ª Forma Normal (1FN - atributo multivalorado)", "Apenas 3ª Forma Normal", "Nenhuma forma normal", "Integridade de domínio booleano"], correctAnswer: "1ª Forma Normal (1FN - atributo multivalorado)", explanation: "A 1FN exige que todas as colunas possuam valores atômicos indivisíveis.", referenceSource: "AVA IFES • Normalização" },
    ],
  },

  // 12. REDES DE COMPUTADORES E PROTOCOLOS DE INTERNET
  "Redes de Computadores e Protocolos de Internet": {
    topics: [
      { id: "red_u1", name: "Modelos OSI e TCP/IP", unitName: "Unidade 1 - Arquitetura em Camadas", description: "Camadas Física, Enlace, Rede, Transporte e Aplicação.", keyConcepts: ["Modelo OSI", "TCP vs UDP", "IPv4/IPv6", "Encapsulamento"], referenceSummary: "Ementa oficial IFES - Redes de Computadores.", difficulty: "Médio" },
      { id: "red_u2", name: "Endereçamento IP, Sub-redes e Roteamento", unitName: "Unidade 2 - Camada de Rede", description: "Máscaras CIDR, gateway padrão, NAT e ICMP.", keyConcepts: ["CIDR", "Máscara de Sub-rede", "NAT", "Roteador"], referenceSummary: "Ementa oficial IFES - Sub-redes IP.", difficulty: "Difícil" },
      { id: "red_u3", name: "Protocolos de Aplicação (DNS, HTTP, DHCP)", unitName: "Unidade 3 - Serviços de Rede", description: "Resolução de nomes, alocação dinâmica de IP e HTTPS/TLS.", keyConcepts: ["DNS", "DHCP", "HTTP/HTTPS", "Portas TCP"], referenceSummary: "Ementa oficial IFES - Serviços de Rede.", difficulty: "Fácil" },
    ],
    questions: [
      { id: "q_red_1", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicId: "red_u1", topicName: "Modelos OSI e TCP/IP", unitName: "Unidade 1", question: "Qual protocolo da camada de Transporte garante entrega ordenada, controle de fluxo e confirmação de recebimento (handshake de 3 vias)?", options: ["TCP", "UDP", "ICMP", "ARP"], correctIndex: 0, explanation: "O TCP (Transmission Control Protocol) é orientado à conexão e confiável, diferente do UDP que é não orientado à conexão.", difficulty: "Fácil", referenceSource: "AVA IFES • Camada de Transporte" },
      { id: "q_red_2", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicId: "red_u3", topicName: "Protocolos de Aplicação (DNS, HTTP, DHCP)", unitName: "Unidade 3", question: "Qual serviço de rede traduz nomes de domínio legíveis (como ifes.edu.br) para endereços IP numéricos?", options: ["DNS (Domain Name System)", "DHCP", "FTP", "SMTP"], correctIndex: 0, explanation: "O DNS realiza a resolução hierárquica de nomes de domínio para IPs.", difficulty: "Fácil", referenceSource: "AVA IFES • Serviços de Aplicação" },
    ],
    memoryPairs: [
      { id: "mem_red_1", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Modelos OSI e TCP/IP", termA: "TCP", termB: "Transporte confiável com handshake e retransmissão de pacotes", hint: "Camada 4", referenceSource: "AVA IFES" },
      { id: "mem_red_2", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Protocolos de Aplicação (DNS, HTTP, DHCP)", termA: "DNS", termB: "Traduz domínios como ifes.edu.br para endereços IP", hint: "Porta 53", referenceSource: "AVA IFES" },
      { id: "mem_red_3", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Protocolos de Aplicação (DNS, HTTP, DHCP)", termA: "DHCP", termB: "Atribui automaticamente IP, máscara e gateway na rede", hint: "Configuração IP", referenceSource: "AVA IFES" },
      { id: "mem_red_4", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Endereçamento IP, Sub-redes e Roteamento", termA: "Switch", termB: "Comuta quadros na Camada de Enlace usando endereços MAC", hint: "Camada 2", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_red_1", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Endereçamento IP, Sub-redes e Roteamento", word: "ROTEADOR", displayWord: "Roteador", hint: "Equipamento da Camada 3 que interliga redes distintas por IP", explanation: "Define a melhor rota para os pacotes entre redes diferentes.", referenceSource: "AVA IFES" },
      { id: "w_red_2", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Modelos OSI e TCP/IP", word: "PACOTE", displayWord: "Pacote", hint: "Unidade de dados encapsulada na camada de Rede", explanation: "Contém cabeçalho IP de origem e destino além da carga útil.", referenceSource: "AVA IFES" },
      { id: "w_red_3", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Protocolos de Aplicação (DNS, HTTP, DHCP)", word: "LATENCIA", displayWord: "Latência", hint: "Tempo de atraso para um pacote viajar da origem ao destino", explanation: "Medida em milissegundos (ms) pelo utilitário ping.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_red_1", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Endereçamento IP, Sub-redes e Roteamento", equation: "Em uma sub-rede IPv4 /26 (6 bits para hosts), quantos endereços de host utilizáveis existem (descontando rede e broadcast)?", options: [30, 62, 64, 126], correctAnswer: 62, type: "Computacional", explanation: "2^6 - 2 = 64 - 2 = 62 hosts válidos.", referenceSource: "AVA IFES • Sub-redes CIDR" },
    ],
    logicChallenges: [
      { id: "l_red_1", courseId: "ifes-info-redes", courseName: "Redes de Computadores e Protocolos de Internet", topicName: "Modelos OSI e TCP/IP", title: "Diagnóstico de Conectividade", instruction: "Analise o sintoma de falha de rede no laboratório:", question: "O comando 'ping 8.8.8.8' responde normalmente, mas 'ping google.com' falha por host desconhecido. Qual serviço falhou?", options: ["DNS (resolução de nomes)", "Placa de rede física", "Cabo Ethernet desconectado", "Protocolo ARP local"], correctAnswer: "DNS (resolução de nomes)", explanation: "Há conectividade IP direta até 8.8.8.8, logo o problema está apenas na tradução do nome pelo DNS.", referenceSource: "AVA IFES • Redes" },
    ],
  },

  // 13. MATEMÁTICA E SUAS TECNOLOGIAS (BASE COMUM / APLICADA)
  "Matemática e Suas Tecnologias": {
    topics: [
      { id: "mat_u1", name: "Funções de 1º e 2º Graus", unitName: "Unidade 1 - Álgebra e Gráficos", description: "Raízes, vértice da parábola, crescimento e modelagem de problemas.", keyConcepts: ["Coeficiente Angular", "Bhaskara", "Vértice", "Domínio e Imagem"], referenceSummary: "Ementa oficial IFES - Matemática Unidade 1.", difficulty: "Médio" },
      { id: "mat_u2", name: "Progressões (PA e PG) e Porcentagem", unitName: "Unidade 2 - Sequências e Proporções", description: "Termo geral, soma dos termos e juros compostos.", keyConcepts: ["Razão da PA", "Razão da PG", "Fator de Aumento", "Juros"], referenceSummary: "Ementa oficial IFES - Matemática Unidade 2.", difficulty: "Médio" },
      { id: "mat_u3", name: "Geometria, Trigonometria e Estatística", unitName: "Unidade 3 - Medidas e Dados", description: "Teorema de Pitágoras, seno/cosseno, média, mediana e probabilidade.", keyConcepts: ["Pitágoras", "Seno e Cosseno", "Mediana", "Probabilidade"], referenceSummary: "Ementa oficial IFES - Matemática Unidade 3.", difficulty: "Difícil" },
    ],
    questions: [
      { id: "q_mat_1", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicId: "mat_u1", topicName: "Funções de 1º e 2º Graus", unitName: "Unidade 1", question: "Para uma função quadrática f(x) = ax² + bx + c com a < 0, o gráfico é uma parábola com concavidade voltada para:", options: ["Baixo, possuindo um ponto de máximo no vértice", "Cima, possuindo um ponto de mínimo no vértice", "A direita no eixo das ordenadas", "Uma reta horizontal constante"], correctIndex: 0, explanation: "Quando o coeficiente 'a' é negativo, a parábola tem concavidade para baixo e o vértice representa o valor máximo.", difficulty: "Fácil", referenceSource: "AVA IFES • Matemática Unidade 1" },
      { id: "q_mat_2", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicId: "mat_u2", topicName: "Progressões (PA e PG) e Porcentagem", unitName: "Unidade 2", question: "Em uma Progressão Aritmética (PA) onde a₁ = 4 e razão r = 3, qual é o valor do 10º termo (a₁₀)?", options: ["31", "30", "34", "27"], correctIndex: 0, explanation: "aₙ = a₁ + (n - 1)r => a₁₀ = 4 + 9×3 = 4 + 27 = 31.", difficulty: "Médio", referenceSource: "AVA IFES • Progressões Aritméticas" },
      { id: "q_mat_3", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicId: "mat_u3", topicName: "Geometria, Trigonometria e Estatística", unitName: "Unidade 3", question: "Em um conjunto ordenado com número par de observações {2, 4, 8, 12}, como se calcula a mediana?", options: ["Média aritmética dos dois valores centrais: (4 + 8) ÷ 2 = 6", "Somando todos e dividindo por 4", "Escolhendo o maior valor do conjunto", "Subtraindo o menor valor do maior"], correctIndex: 0, explanation: "Com número par de dados ordenados, a mediana é a média dos dois elementos centrais.", difficulty: "Médio", referenceSource: "AVA IFES • Estatística Descritiva" },
    ],
    memoryPairs: [
      { id: "mem_mat_1", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Funções de 1º e 2º Graus", termA: "Delta (Δ > 0)", termB: "Indica duas raízes reais e distintas na equação do 2º grau", hint: "Bhaskara", referenceSource: "AVA IFES" },
      { id: "mem_mat_2", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Geometria, Trigonometria e Estatística", termA: "Pitágoras", termB: "Quadrado da hipotenusa igual à soma dos quadrados dos catetos", hint: "Triângulo Retângulo", referenceSource: "AVA IFES" },
      { id: "mem_mat_3", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Progressões (PA e PG) e Porcentagem", termA: "Razão da PG", termB: "Quociente constante entre um termo e seu antecessor", hint: "Progressão Geométrica", referenceSource: "AVA IFES" },
      { id: "mem_mat_4", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Geometria, Trigonometria e Estatística", termA: "Desvio Padrão", termB: "Medida de dispersão que indica quanto os dados variam da média", hint: "Estatística", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_mat_1", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Funções de 1º e 2º Graus", word: "PARABOLA", displayWord: "Parábola", hint: "Curva simétrica que representa graficamente a função quadrática", explanation: "Seu eixo de simetria passa pelo x do vértice.", referenceSource: "AVA IFES" },
      { id: "w_mat_2", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Geometria, Trigonometria e Estatística", word: "HIPOTENUSA", displayWord: "Hipotenusa", hint: "Maior lado de um triângulo retângulo, oposto ao ângulo de 90°", explanation: "Calculada por a² = b² + c² no Teorema de Pitágoras.", referenceSource: "AVA IFES" },
      { id: "w_mat_3", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Geometria, Trigonometria e Estatística", word: "MEDIANA", displayWord: "Mediana", hint: "Valor central de um conjunto numérico ordenado", explanation: "Menos sensível a valores extremos (outliers) do que a média.", referenceSource: "AVA IFES" },
      { id: "w_mat_4", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Progressões (PA e PG) e Porcentagem", word: "LOGARITMO", displayWord: "Logaritmo", hint: "Expoente ao qual a base deve ser elevada para resultar no número", explanation: "Inversa da função exponencial muito usada em escalas.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_mat_1", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Geometria, Trigonometria e Estatística", equation: "Um triângulo retângulo possui catetos medindo 6 cm e 8 cm. Qual é o comprimento da hipotenusa?", options: [9, 10, 12, 14], correctAnswer: 10, type: "Equação", explanation: "h² = 6² + 8² = 36 + 64 = 100 => h = √100 = 10 cm.", referenceSource: "AVA IFES • Geometria" },
      { id: "m_mat_2", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Funções de 1º e 2º Graus", equation: "Dada a função f(x) = -x² + 6x - 5, qual é a coordenada x do vértice (ponto de máximo)?", options: [2, 3, 4, 6], correctAnswer: 3, type: "Função", explanation: "xv = -b / (2a) = -6 / (2 × -1) = 3.", referenceSource: "AVA IFES • Funções" },
      { id: "m_mat_3", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Progressões (PA e PG) e Porcentagem", equation: "Em uma Progressão Geométrica com a₁ = 3 e razão q = 2, qual é o valor do 5º termo (a₅)?", options: [24, 32, 48, 96], correctAnswer: 48, type: "Função", explanation: "a₅ = a₁ × q^(5-1) = 3 × 2⁴ = 3 × 16 = 48.", referenceSource: "AVA IFES • Progressões" },
    ],
    logicChallenges: [
      { id: "l_mat_1", courseId: "ifes-em-mat", courseName: "Matemática e Suas Tecnologias", topicName: "Geometria, Trigonometria e Estatística", title: "Probabilidade Condicional", instruction: "Calcule a probabilidade com atenção ao espaço amostral:", question: "Ao lançar um dado justo de 6 faces e obter um número par, qual a probabilidade de esse número ser maior que 3?", options: ["2/3 (dois terços)", "1/2 (metade)", "1/3 (um terço)", "1/6 (um sexto)"], correctAnswer: "2/3 (dois terços)", explanation: "Os números pares possíveis são {2, 4, 6} (3 resultados). Desses, {4, 6} são maiores que 3 -> 2/3.", referenceSource: "AVA IFES • Probabilidade" },
    ],
  },

  // 14. FÍSICA GERAL E EXPERIMENTAL
  "Física Geral e Experimental": {
    topics: [
      { id: "fis_u1", name: "Cinemática e Leis de Newton", unitName: "Unidade 1 - Mecânica", description: "MRU, MRUV, Inércia, F=m·a e Ação e Reação.", keyConcepts: ["Aceleração", "Força Resultante", "Atrito", "Inércia"], referenceSummary: "Ementa oficial IFES - Física Mecânica.", difficulty: "Médio" },
      { id: "fis_u2", name: "Energia, Trabalho e Termodinâmica", unitName: "Unidade 2 - Conservação e Calor", description: "Energia cinética/potencial, calor sensível e leis dos gases.", keyConcepts: ["Energia Mecânica", "Calorimetria", "Potência", "Entropia"], referenceSummary: "Ementa oficial IFES - Termodinâmica e Energia.", difficulty: "Médio" },
      { id: "fis_u3", name: "Eletrodinâmica e Circuitos", unitName: "Unidade 3 - Eletricidade", description: "Leis de Ohm, associação de resistores e potência elétrica.", keyConcepts: ["Lei de Ohm", "Resistência", "Corrente", "Potência (W)"], referenceSummary: "Ementa oficial IFES - Eletrodinâmica.", difficulty: "Difícil" },
    ],
    questions: [
      { id: "q_fis_1", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicId: "fis_u1", topicName: "Cinemática e Leis de Newton", unitName: "Unidade 1", question: "Pela 1ª Lei de Newton (Princípio da Inércia), se a força resultante sobre um corpo for nula, o corpo:", options: ["Permanece em repouso ou em movimento retilíneo uniforme (velocidade constante)", "Acelera continuamente até atingir a velocidade máxima", "Desacelera imediatamente até parar", "Muda de direção espontaneamente"], correctIndex: 0, explanation: "Sem força resultante externa, um corpo mantém seu estado de repouso ou de MRU.", difficulty: "Fácil", referenceSource: "AVA IFES • Dinâmica" },
      { id: "q_fis_2", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicId: "fis_u3", topicName: "Eletrodinâmica e Circuitos", unitName: "Unidade 3", question: "De acordo com a 1ª Lei de Ohm, em um resistor ôhmico submetido a tensão U constante, se a resistência R dobrar, a corrente elétrica I:", options: ["Reduz-se à metade", "Dobra de valor", "Permanece igual", "Quadruplica"], correctIndex: 0, explanation: "Como U = R · I, temos I = U / R; resistência e corrente são inversamente proporcionais.", difficulty: "Médio", referenceSource: "AVA IFES • Eletrodinâmica" },
    ],
    memoryPairs: [
      { id: "mem_fis_1", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Cinemática e Leis de Newton", termA: "2ª Lei de Newton", termB: "Força resultante igual ao produto da massa pela aceleração (F = m·a)", hint: "Dinâmica", referenceSource: "AVA IFES" },
      { id: "mem_fis_2", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Eletrodinâmica e Circuitos", termA: "1ª Lei de Ohm", termB: "Tensão elétrica igual à resistência vezes a corrente (U = R·I)", hint: "Circuitos", referenceSource: "AVA IFES" },
      { id: "mem_fis_3", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Energia, Trabalho e Termodinâmica", termA: "Energia Cinética", termB: "Energia associada ao movimento dos corpos (Ec = mv²/2)", hint: "Mecânica", referenceSource: "AVA IFES" },
      { id: "mem_fis_4", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Eletrodinâmica e Circuitos", termA: "Potência Elétrica", termB: "Taxa de consumo de energia dada por P = U · I em Watts", hint: "Watt", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_fis_1", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Cinemática e Leis de Newton", word: "INERCIA", displayWord: "Inércia", hint: "Tendência de um corpo resistir a variações em sua velocidade", explanation: "Diretamente ligada à massa do corpo pela 1ª Lei de Newton.", referenceSource: "AVA IFES" },
      { id: "w_fis_2", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Eletrodinâmica e Circuitos", word: "RESISTOR", displayWord: "Resistor", hint: "Componente elétrico que limita a corrente e dissipa calor (Efeito Joule)", explanation: "Medido em Ohms (Ω), segue a relação U = R·I.", referenceSource: "AVA IFES" },
      { id: "w_fis_3", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Energia, Trabalho e Termodinâmica", word: "ENTROPIA", displayWord: "Entropia", hint: "Grandeza termodinâmica associada à dispersão de energia e desordem", explanation: "Na 2ª Lei da Termodinâmica, tende a crescer em processos espontâneos.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_fis_1", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Eletrodinâmica e Circuitos", equation: "Um resistor de 20 Ω é ligado a uma bateria de 120 V. Qual a intensidade da corrente elétrica em Ampères (A)?", options: [4, 6, 8, 12], correctAnswer: 6, type: "Física", explanation: "I = U ÷ R = 120 ÷ 20 = 6 A.", referenceSource: "AVA IFES • Eletrodinâmica" },
      { id: "m_fis_2", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Cinemática e Leis de Newton", equation: "Uma força resultante de 60 N atua sobre um carrinho de massa 12 kg. Qual a aceleração adquirida (em m/s²)?", options: [3, 4, 5, 6], correctAnswer: 5, type: "Física", explanation: "a = F ÷ m = 60 ÷ 12 = 5 m/s².", referenceSource: "AVA IFES • Dinâmica" },
    ],
    logicChallenges: [
      { id: "l_fis_1", courseId: "ifes-em-fis", courseName: "Física Geral e Experimental", topicName: "Eletrodinâmica e Circuitos", title: "Associação em Série vs Paralelo", instruction: "Avalie o comportamento das lâmpadas residenciais:", question: "Por que as lâmpadas de uma casa são ligadas em paralelo e não em série?", options: ["Para funcionarem de forma independente na mesma tensão da rede sem apagar as demais se uma queimar", "Para dividir igualmente a tensão entre todas reduzindo o brilho", "Para aumentar a resistência equivalente ao máximo", "Para evitar a passagem de corrente elétrica"], correctAnswer: "Para funcionarem de forma independente na mesma tensão da rede sem apagar as demais se uma queimar", explanation: "Em paralelo, cada ramo recebe a tensão total (127V/220V) e possui caminho independente.", referenceSource: "AVA IFES • Eletrodinâmica" },
    ],
  },

  // 15. QUÍMICA GERAL E EXPERIMENTAL
  "Química Geral e Experimental": {
    topics: [
      { id: "qui_u1", name: "Estrutura Atômica, Tabela Periódica e Ligações", unitName: "Unidade 1 - Matéria e Ligações", description: "Ligações iônicas, covalentes, metálicas e eletronegatividade.", keyConcepts: ["Octeto", "Ligação Covalente", "Ligação Iônica", "Eletronegatividade"], referenceSummary: "Ementa oficial IFES - Química Geral.", difficulty: "Fácil" },
      { id: "qui_u2", name: "Estequiometria e Soluções", unitName: "Unidade 2 - Cálculos Químicos", description: "Mol, massa molar, balanceamento e concentração comum/molar.", keyConcepts: ["Número de Mol", "Concentração Molar", "Reagente Limitante", "pH"], referenceSummary: "Ementa oficial IFES - Estequiometria.", difficulty: "Médio" },
    ],
    questions: [
      { id: "q_qui_1", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicId: "qui_u1", topicName: "Estrutura Atômica, Tabela Periódica e Ligações", unitName: "Unidade 1", question: "Qual tipo de ligação química ocorre predominantemente pelo compartilhamento de pares de elétrons entre átomos de ametais?", options: ["Ligação Covalente", "Ligação Iônica", "Ligação Metálica", "Ponte de Sal"], correctIndex: 0, explanation: "Ametais possuem alta eletronegatividade e compartilham elétrons na ligação covalente para atingir estabilidade.", difficulty: "Fácil", referenceSource: "AVA IFES • Ligações Químicas" },
      { id: "q_qui_2", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicId: "qui_u2", topicName: "Estequiometria e Soluções", unitName: "Unidade 2", question: "Uma solução aquosa a 25 °C que apresenta pH = 3 é classificada como:", options: ["Ácida", "Básica (Alcalina)", "Neutra", "Anfotérica"], correctIndex: 0, explanation: "A 25 °C, pH < 7 indica caráter ácido, pH = 7 é neutro e pH > 7 é básico.", difficulty: "Fácil", referenceSource: "AVA IFES • Soluções e pH" },
    ],
    memoryPairs: [
      { id: "mem_qui_1", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicName: "Estrutura Atômica, Tabela Periódica e Ligações", termA: "Ligação Iônica", termB: "Transferência definitiva de elétrons entre metal e ametal", hint: "Íons", referenceSource: "AVA IFES" },
      { id: "mem_qui_2", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicName: "Estrutura Atômica, Tabela Periódica e Ligações", termA: "Ligação Covalente", termB: "Compartilhamento de pares de elétrons entre ametais", hint: "Moléculas", referenceSource: "AVA IFES" },
      { id: "mem_qui_3", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicName: "Estequiometria e Soluções", termA: "1 Mol", termB: "Quantidade de matéria contendo 6,02 × 10²³ entidades", hint: "Avogadro", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_qui_1", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicName: "Estrutura Atômica, Tabela Periódica e Ligações", word: "COVALENTE", displayWord: "Covalente", hint: "Ligação formada pelo compartilhamento de pares eletrônicos", explanation: "Comum em moléculas como H₂O, CO₂ e compostos orgânicos.", referenceSource: "AVA IFES" },
      { id: "w_qui_2", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicName: "Estequiometria e Soluções", word: "SOLUTO", displayWord: "Soluto", hint: "Substância que se encontra dissolvida dentro de um solvente", explanation: "Em água salgada, o cloreto de sódio atua como soluto.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_qui_1", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicName: "Estequiometria e Soluções", equation: "Dissolvendo 40 g de NaOH (massa molar = 40 g/mol) em água até completar 500 mL (0,5 L), qual a molaridade (mol/L)?", options: [1, 2, 4, 8], correctAnswer: 2, type: "Equação", explanation: "n = 40/40 = 1 mol. M = n / V = 1 / 0,5 = 2 mol/L.", referenceSource: "AVA IFES • Concentração" },
    ],
    logicChallenges: [
      { id: "l_qui_1", courseId: "ifes-em-qui", courseName: "Química Geral e Experimental", topicName: "Estequiometria e Soluções", title: "Reagente Limitante", instruction: "Analise a reação 2 H₂ + O₂ -> 2 H₂O:", question: "Misturando 4 mols de H₂ com 1 mol de O₂, qual é o reagente limitante e quantos mols de água se formam?", options: ["O₂ é limitante; formam-se 2 mols de H₂O", "H₂ é limitante; formam-se 4 mols de H₂O", "Não há limitante; formam-se 5 mols", "Formam-se 8 mols de H₂O"], correctAnswer: "O₂ é limitante; formam-se 2 mols de H₂O", explanation: "Cada 1 mol de O₂ reage com 2 mols de H₂ produzindo 2 mols de H₂O; sobrarão 2 mols de H₂ em excesso.", referenceSource: "AVA IFES • Estequiometria" },
    ],
  },

  // 16. BIOLOGIA E CIÊNCIAS DA NATUREZA
  "Biologia e Ciências da Natureza": {
    topics: [
      { id: "bio_u1", name: "Citologia e Metabolismo Energético", unitName: "Unidade 1 - A Célula", description: "Organelas celulares, respiração celular e fotossíntese.", keyConcepts: ["Mitocôndria", "Cloroplasto", "ATP", "Membrana Plasmática"], referenceSummary: "Ementa oficial IFES - Biologia Celular.", difficulty: "Fácil" },
      { id: "bio_u2", name: "Genética, Ecologia e Evolução", unitName: "Unidade 2 - Hereditariedade e Ecossistemas", description: "Leis de Mendel, cadeias tróficas e seleção natural.", keyConcepts: ["DNA/RNA", "Alelos", "Cadeia Alimentar", "Seleção Natural"], referenceSummary: "Ementa oficial IFES - Ecologia e Genética.", difficulty: "Médio" },
    ],
    questions: [
      { id: "q_bio_1", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicId: "bio_u1", topicName: "Citologia e Metabolismo Energético", unitName: "Unidade 1", question: "Qual organela citoplasmática é responsável pela respiração celular aeróbica e pela principal produção de ATP nos eucariontes?", options: ["Mitocôndria", "Lisossomo", "Complexo de Golgi", "Centríolo"], correctIndex: 0, explanation: "As mitocôndrias realizam o ciclo de Krebs e a fosforilação oxidativa gerando ATP.", difficulty: "Fácil", referenceSource: "AVA IFES • Citologia" },
      { id: "q_bio_2", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicId: "bio_u2", topicName: "Genética, Ecologia e Evolução", unitName: "Unidade 2", question: "Em uma cadeia alimentar equilibrada, qual grupo de organismos sintetiza matéria orgânica a partir de energia luminosa ou química?", options: ["Produtores (autótrofos)", "Consumidores terciários", "Decompositores heterótrofos", "Parasitas obrigatórios"], correctIndex: 0, explanation: "Produtores como plantas e algas convertem energia luminosa em biomassa na base da teia trófica.", difficulty: "Fácil", referenceSource: "AVA IFES • Ecologia" },
    ],
    memoryPairs: [
      { id: "mem_bio_1", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicName: "Citologia e Metabolismo Energético", termA: "Mitocôndria", termB: "Organela geradora de ATP na respiração celular aeróbica", hint: "Energia Celular", referenceSource: "AVA IFES" },
      { id: "mem_bio_2", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicName: "Citologia e Metabolismo Energético", termA: "Ribossomo", termB: "Estrutura responsável pela síntese de proteínas via RNAm", hint: "Tradução", referenceSource: "AVA IFES" },
      { id: "mem_bio_3", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicName: "Genética, Ecologia e Evolução", termA: "Homeostase", termB: "Equilíbrio dinâmico do meio interno nos organismos vivos", hint: "Fisiologia", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_bio_1", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicName: "Citologia e Metabolismo Energético", word: "MITOSE", displayWord: "Mitose", hint: "Divisão celular equacional que gera duas células idênticas", explanation: "Fundamental para crescimento e regeneração de tecidos somáticos.", referenceSource: "AVA IFES" },
      { id: "w_bio_2", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicName: "Genética, Ecologia e Evolução", word: "GENOMA", displayWord: "Genoma", hint: "Conjunto completo do material genético hereditário de um ser vivo", explanation: "Armazenado em sequências de nucleotídeos no DNA.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_bio_1", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicName: "Genética, Ecologia e Evolução", equation: "No cruzamento entre dois indivíduos heterozigotos (Aa × Aa) para dominância completa, qual a porcentagem esperada de descendentes recessivos (aa)?", options: [25, 50, 75, 100], correctAnswer: 25, type: "Porcentagem", explanation: "Cruzamento Aa × Aa resulta em AA (25%), Aa (50%) e aa (25%).", referenceSource: "AVA IFES • 1ª Lei de Mendel" },
    ],
    logicChallenges: [
      { id: "l_bio_1", courseId: "ifes-em-bio", courseName: "Biologia e Ciências da Natureza", topicName: "Genética, Ecologia e Evolução", title: "Impacto em Teia Trófica", instruction: "Avalie a dinâmica ecológica de um manguezal capixaba:", question: "Se um poluente eliminar drasticamente os predadores secundários que controlam um herbívoro, o que tende a ocorrer no curto prazo?", options: ["Explosão populacional do herbívoro seguida de escassez dos produtores", "Aumento imediato da vegetação nativa", "Extinção instantânea do sol e da água", "Estabilização automática sem oscilações"], correctAnswer: "Explosão populacional do herbívoro seguida de escassez dos produtores", explanation: "Sem controle predatório, os herbívoros crescem rapidamente e consomem excessivamente os produtores.", referenceSource: "AVA IFES • Ecologia" },
    ],
  },

  // 17. INTRODUÇÃO À ECONOMIA E MERCADOS
  "Introdução à Economia e Mercados": {
    topics: [
      { id: "eco_u1", name: "Microeconomia: Oferta, Demanda e Elasticidade", unitName: "Unidade 1 - Fundamentos de Mercado", description: "Equilíbrio de preços, bens substitutos e elasticidade-preço.", keyConcepts: ["Lei da Oferta", "Lei da Demanda", "Escassez", "Custo de Oportunidade"], referenceSummary: "Ementa oficial IFES - Economia.", difficulty: "Fácil" },
      { id: "eco_u2", name: "Macroeconomia: PIB, Inflação e Selic", unitName: "Unidade 2 - Agregados Econômicos", description: "Política monetária, política fiscal, IPCA e câmbio.", keyConcepts: ["PIB", "Taxa Selic", "IPCA", "Política Fiscal"], referenceSummary: "Ementa oficial IFES - Macroeconomia.", difficulty: "Médio" },
    ],
    questions: [
      { id: "q_eco_1", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicId: "eco_u1", topicName: "Microeconomia: Oferta, Demanda e Elasticidade", unitName: "Unidade 1", question: "Em economia, o conceito de 'Custo de Oportunidade' define-se corretamente como:", options: ["O valor da melhor alternativa sacrificada ao escolher determinada alocação de recurso", "A soma das taxas bancárias de abertura de conta", "O prejuízo contábil de mercadorias vencidas", "O imposto cobrado sobre exportações"], correctIndex: 0, explanation: "Diante da escassez, toda escolha implica renunciar à melhor opção alternativa disponível.", difficulty: "Fácil", referenceSource: "AVA IFES • Microeconomia" },
      { id: "q_eco_2", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicId: "eco_u2", topicName: "Macroeconomia: PIB, Inflação e Selic", unitName: "Unidade 2", question: "Quando o Banco Central eleva a taxa básica de juros (Selic) para conter a inflação, o objetivo imediato dessa política monetária contracionista é:", options: ["Desestimular o consumo a crédito e reduzir a pressão sobre os preços", "Injetar moeda sem lastro para acelerar o consumo", "Zerar o pagamento de impostos federais", "Aumentar o salário mínimo por decreto"], correctIndex: 0, explanation: "Juros mais altos encarecem o crédito e tornam a poupança mais atrativa, esfriando a demanda agregada.", difficulty: "Médio", referenceSource: "AVA IFES • Política Monetária" },
    ],
    memoryPairs: [
      { id: "mem_eco_1", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicName: "Microeconomia: Oferta, Demanda e Elasticidade", termA: "Escassez", termB: "Recursos limitados diante de necessidades humanas ilimitadas", hint: "Problema Econômico", referenceSource: "AVA IFES" },
      { id: "mem_eco_2", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicName: "Macroeconomia: PIB, Inflação e Selic", termA: "PIB", termB: "Valor monetário de todos os bens e serviços finais produzidos no país", hint: "Macroeconomia", referenceSource: "AVA IFES" },
      { id: "mem_eco_3", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicName: "Macroeconomia: PIB, Inflação e Selic", termA: "IPCA", termB: "Índice oficial que mede a variação da inflação ao consumidor no Brasil", hint: "Inflação", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_eco_1", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicName: "Macroeconomia: PIB, Inflação e Selic", word: "INFLACAO", displayWord: "Inflação", hint: "Aumento contínuo e generalizado do nível de preços na economia", explanation: "Reduz o poder de compra da moeda ao longo do tempo.", referenceSource: "AVA IFES" },
      { id: "w_eco_2", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicName: "Microeconomia: Oferta, Demanda e Elasticidade", word: "DEMANDA", displayWord: "Demanda", hint: "Quantidade de um bem que os consumidores desejam e podem adquirir", explanation: "Varia inversamente ao preço na maioria dos bens normais.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_eco_1", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicName: "Microeconomia: Oferta, Demanda e Elasticidade", equation: "Dada a função demanda Qd = 100 - 2P e oferta Qo = 20 + 2P, qual é o preço de equilíbrio P?", options: [15, 20, 25, 30], correctAnswer: 20, type: "Equação", explanation: "100 - 2P = 20 + 2P => 80 = 4P => P = 20.", referenceSource: "AVA IFES • Equilíbrio de Mercado" },
    ],
    logicChallenges: [
      { id: "l_eco_1", courseId: "ifes-econ101", courseName: "Introdução à Economia e Mercados", topicName: "Microeconomia: Oferta, Demanda e Elasticidade", title: "Deslocamento da Curva de Oferta", instruction: "Analise o mercado agrícola:", question: "Uma geada severa destrói 40% da safra de café, mantendo-se a demanda constante. O que ocorre com o preço e a quantidade de equilíbrio?", options: ["A oferta cai: o preço de equilíbrio sobe e a quantidade negociada diminui", "A oferta aumenta e os preços despencam", "Nem preço nem quantidade se alteram", "A demanda duplica automaticamente"], correctAnswer: "A oferta cai: o preço de equilíbrio sobe e a quantidade negociada diminui", explanation: "Choque negativo de oferta desloca a curva para a esquerda, elevando o preço de equilíbrio.", referenceSource: "AVA IFES • Oferta e Demanda" },
    ],
  },

  // 18. CIRCUITOS ELÉTRICOS E MEDIDAS
  "Circuitos Elétricos e Medidas": {
    topics: [
      { id: "elet_u1", name: "Leis de Ohm e Kirchhoff (LKT e LKC)", unitName: "Unidade 1 - Análise de Circuitos CC", description: "Malhas, nós, divisores de tensão e corrente.", keyConcepts: ["LKT", "LKC", "Divisor de Tensão", "Resistência Equivalente"], referenceSummary: "Ementa oficial IFES - Circuitos Elétricos.", difficulty: "Médio" },
    ],
    questions: [
      { id: "q_elet_1", courseId: "ifes-elet-circ", courseName: "Circuitos Elétricos e Medidas", topicId: "elet_u1", topicName: "Leis de Ohm e Kirchhoff (LKT e LKC)", unitName: "Unidade 1", question: "Segundo a Lei das Correntes de Kirchhoff (LKC), em qualquer nó de um circuito elétrico:", options: ["A soma das correntes que entram no nó é igual à soma das correntes que saem", "A soma das tensões é sempre infinita", "A corrente é nula em todos os ramos", "A potência dissipada é sempre zero"], correctIndex: 0, explanation: "Baseada na conservação da carga elétrica: não há acúmulo de cargas em um nó.", difficulty: "Fácil", referenceSource: "AVA IFES • Leis de Kirchhoff" },
    ],
    memoryPairs: [
      { id: "mem_elet_1", courseId: "ifes-elet-circ", courseName: "Circuitos Elétricos e Medidas", topicName: "Leis de Ohm e Kirchhoff (LKT e LKC)", termA: "LKC", termB: "Soma das correntes que entram no nó igual às que saem", hint: "Kirchhoff Nós", referenceSource: "AVA IFES" },
      { id: "mem_elet_2", courseId: "ifes-elet-circ", courseName: "Circuitos Elétricos e Medidas", topicName: "Leis de Ohm e Kirchhoff (LKT e LKC)", termA: "LKT", termB: "Soma algébrica das tensões em uma malha fechada é zero", hint: "Kirchhoff Malhas", referenceSource: "AVA IFES" },
      { id: "mem_elet_3", courseId: "ifes-elet-circ", courseName: "Circuitos Elétricos e Medidas", topicName: "Leis de Ohm e Kirchhoff (LKT e LKC)", termA: "Multímetro", termB: "Instrumento para medir tensão, corrente e resistência elétrica", hint: "Medidas Elétricas", referenceSource: "AVA IFES" },
    ],
    wordTerms: [
      { id: "w_elet_1", courseId: "ifes-elet-circ", courseName: "Circuitos Elétricos e Medidas", topicName: "Leis de Ohm e Kirchhoff (LKT e LKC)", word: "CORRENTE", displayWord: "Corrente", hint: "Fluxo ordenado de cargas elétricas medido em Ampères", explanation: "Medida com o amperímetro conectado em série com o circuito.", referenceSource: "AVA IFES" },
      { id: "w_elet_2", courseId: "ifes-elet-circ", courseName: "Circuitos Elétricos e Medidas", topicName: "Leis de Ohm e Kirchhoff (LKT e LKC)", word: "TENSAO", displayWord: "Tensão", hint: "Diferença de potencial elétrico medida em Volts", explanation: "Medida com o voltímetro conectado em paralelo.", referenceSource: "AVA IFES" },
    ],
    mathProblems: [
      { id: "m_elet_1", courseId: "ifes-elet-circ", courseName: "Circuitos Elétricos e Medidas", topicName: "Leis de Ohm e Kirchhoff (LKT e LKC)", equation: "Dois resistores de 12 Ω estão ligados em paralelo. Qual é a resistência equivalente (Req) em Ohms?", options: [4, 6, 12, 24], correctAnswer: 6, type: "Física", explanation: "Para dois resistores iguais em paralelo: Req = R / 2 = 12 / 2 = 6 Ω.", referenceSource: "AVA IFES • Associação de Resistores" },
    ],
    logicChallenges: [
      { id: "l_elet_1", courseId: "ifes-elet-circ", courseName: "Circuitos Elétricos e Medidas", topicName: "Leis de Ohm e Kirchhoff (LKT e LKC)", title: "Instrumentação Segura", instruction: "Escolha a ligação correta do instrumento de medida:", question: "Para medir a corrente contínua de um motor sem danificar o fusível do multímetro, o amperímetro deve ser ligado:", options: ["Em série com a carga do circuito", "Em paralelo direto nos bornes da fonte", "Desconectado de ambos os polos", "Em curto-circuito com o terra"], correctAnswer: "Em série com a carga do circuito", explanation: "O amperímetro tem resistência interna baixíssima e deve ficar em série para que a corrente passe por ele.", referenceSource: "AVA IFES • Medidas Elétricas" },
    ],
  },
};

export type CurricularDatabaseEntry = typeof OFFICIAL_IFES_CURRICULAR_DATABASE[string];

/**
 * Retorna as disciplinas cadastradas no perfil do estudante, complementando com as
 * matérias do AVA se já sincronizadas.
 */
export function getStudentCoursesWithContent(): IfesCourse[] {
  const synced = loadSyncedCourses();
  if (synced && synced.length > 0) {
    return synced;
  }
  return DEFAULT_IFES_COURSES;
}

/**
 * Localiza a ementa de tópicos correspondente à matéria informada,
 * com busca estrita e sem contaminação cruzada entre disciplinas distintas.
 */
export function findCurricularDatabaseEntry(subjectName: string): CurricularDatabaseEntry | null {
  if (!subjectName || !subjectName.trim()) return null;
  if (OFFICIAL_IFES_CURRICULAR_DATABASE[subjectName]) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE[subjectName];
  }

  const normalize = (v: string) =>
    v
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  const s = normalize(subjectName);
  for (const [key, data] of Object.entries(OFFICIAL_IFES_CURRICULAR_DATABASE)) {
    const k = normalize(key);
    if (s === k || (s.length >= 6 && (s.includes(k) || k.includes(s)))) {
      return data;
    }
  }

  // Correspondência por área disciplinar específica (sem fallback cego para Administração!)
  if (s.includes("teoria geral da administra") || s.includes("tga")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Teoria Geral da Administração II"];
  }
  if (s.includes("pesso") || s.includes("comportamento organizacional") || s.includes("recursos humanos")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Gestão de Pessoas & Comportamento Organizacional"];
  }
  if (s.includes("market") || s.includes("comunicacao empresarial") || s.includes("vendas") || s.includes("branding")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Marketing & Comunicação Empresarial"];
  }
  if (s.includes("contab") || s.includes("tribut") || s.includes("patrimonial")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Contabilidade Geral e Tributária"];
  }
  if (s.includes("finan") || s.includes("orcament") || s.includes("custo")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Gestão Financeira e Orçamentária"];
  }
  if (s.includes("logist") || s.includes("producao") || s.includes("suprimento")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Gestão da Produção, Logística e Serviços"];
  }
  if (s.includes("programacao web") || s.includes("front-end") || s.includes("back-end")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Programação Web (Front-End & Back-End)"];
  }
  if (s.includes("algoritmo") || s.includes("estrutura de dados")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Algoritmos e Estrutura de Dados II"];
  }
  if (s.includes("banco de dados") || s.includes("modelagem relacional") || s.includes("sql")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Banco de Dados I e Modelagem Relacional"];
  }
  if (s.includes("rede") || s.includes("protocolo") || s.includes("tcp")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Redes de Computadores e Protocolos de Internet"];
  }
  if (s.includes("informat") || s.includes("computa") || s.includes("software")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Informática Aplicada à Gestão"];
  }
  if (s.includes("portugues") || s.includes("lingua") || s.includes("literatura") || s.includes("redacao")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Língua Portuguesa e Literatura Aplicada II"];
  }
  if (s.includes("matemat") || s.includes("calculo") || s.includes("algebra")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Matemática e Suas Tecnologias"];
  }
  if (s.includes("fisica") || s.includes("mecanica") || s.includes("termodinamica")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Física Geral e Experimental"];
  }
  if (s.includes("quimica") || s.includes("estequiometria")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Química Geral e Experimental"];
  }
  if (s.includes("biologia") || s.includes("citologia") || s.includes("ecologia")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Biologia e Ciências da Natureza"];
  }
  if (s.includes("econom") || s.includes("mercado") || s.includes("macroeconomia")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Introdução à Economia e Mercados"];
  }
  if (s.includes("circuito") || s.includes("eletro") || s.includes("eletronica") || s.includes("maquinas eletricas")) {
    return OFFICIAL_IFES_CURRICULAR_DATABASE["Circuitos Elétricos e Medidas"];
  }

  return null;
}

/**
 * Retorna a lista de tópicos/unidades disponíveis para a matéria,
 * priorizando o pacote interpretado dos conteúdos reais do estudante.
 */
export function getTopicsForCourse(subjectName: string): AcademicTopicDefinition[] {
  const interpreted = getInterpretedSubjectPack(subjectName);
  if (interpreted && !interpreted.insufficientContent && interpreted.topics.length > 0) {
    return interpreted.topics;
  }
  const entry = findCurricularDatabaseEntry(subjectName);
  return entry ? entry.topics : [];
}

/**
 * Carrega o histórico de itens já apresentados ao jogador para prevenir repetição.
 */
export function loadAcademicItemHistory(userId: string): AcademicItemHistoryRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${STORAGE_ACADEMIC_HISTORY_KEY}_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

/**
 * Salva um item apresentado no histórico persistente do estudante.
 */
export function markAcademicItemAsPresented(
  userId: string,
  courseId: string,
  topicName: string,
  itemType: AcademicItemType,
  snippet: string
): void {
  if (!userId || typeof window === "undefined") return;

  const clean = normalizeQuestionText(snippet);
  const record: AcademicItemHistoryRecord = {
    id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    courseId,
    topicName,
    itemType,
    normalizedSnippet: clean,
    presentedAt: new Date().toISOString(),
  };

  try {
    const history = loadAcademicItemHistory(userId);
    const updated = [record, ...history.slice(0, 299)];
    localStorage.setItem(`${STORAGE_ACADEMIC_HISTORY_KEY}_${userId}`, JSON.stringify(updated));
  } catch {}
}

/**
 * Obtém perguntas garantidamente coerentes com a matéria e o tópico selecionados,
 * priorizando conteúdos interpretados do AVA/materiais do aluno.
 */
export function getCoherentQuizQuestions(
  subjectName: string,
  topicName?: string,
  count: number = 5,
  userId: string = "local_user"
): { questions: AcademicQuestionItem[]; allExhausted: boolean; referenceSource: string } {
  const interpreted = getInterpretedSubjectPack(subjectName);
  const entry = findCurricularDatabaseEntry(subjectName);
  let available: AcademicQuestionItem[] = [];

  if (interpreted && interpreted.quizQuestions.length > 0) {
    available = [...interpreted.quizQuestions];
  } else if (entry) {
    available = [...entry.questions];
  }

  if (available.length === 0) {
    return {
      questions: [],
      allExhausted: false,
      referenceSource: "",
    };
  }

  if (topicName && topicName.trim()) {
    const topicLower = topicName.toLowerCase();
    const topicFiltered = available.filter(
      (q) =>
        q.topicName.toLowerCase().includes(topicLower) ||
        topicLower.includes(q.topicName.toLowerCase()) ||
        (q.unitName && q.unitName.toLowerCase().includes(topicLower))
    );
    if (topicFiltered.length > 0) {
      available = topicFiltered;
    }
  }

  const history = loadAcademicItemHistory(userId).filter((h) => h.itemType === "quiz");
  const unasked = available.filter(
    (q) => !history.some((h) => isSemanticallySimilar(q.question, h.normalizedSnippet))
  );

  let finalPool = unasked;
  let allExhausted = false;

  if (finalPool.length === 0) {
    allExhausted = true;
    finalPool = available;
  }

  const selected = [...finalPool].sort(() => Math.random() - 0.5).slice(0, count);

  return {
    questions: selected,
    allExhausted,
    referenceSource: selected[0]?.referenceSource || `AVA IFES • ${subjectName}`,
  };
}

/**
 * Obtém pares conceituais de memória da disciplina selecionada.
 */
export function getCoherentMemoryPairs(
  subjectName: string,
  topicName?: string,
  count: number = 6,
  userId: string = "local_user"
): AcademicMemoryPairItem[] {
  const interpreted = getInterpretedSubjectPack(subjectName);
  const entry = findCurricularDatabaseEntry(subjectName);
  let pairs: AcademicMemoryPairItem[] =
    interpreted && interpreted.memoryPairs.length > 0
      ? [...interpreted.memoryPairs]
      : entry
      ? [...entry.memoryPairs]
      : [];

  if (pairs.length === 0) return [];

  if (topicName && topicName.trim()) {
    const tLow = topicName.toLowerCase();
    const filtered = pairs.filter(
      (p) => p.topicName.toLowerCase().includes(tLow) || tLow.includes(p.topicName.toLowerCase())
    );
    if (filtered.length >= 3) {
      pairs = filtered;
    }
  }

  const history = loadAcademicItemHistory(userId).filter((h) => h.itemType === "memory");
  const unasked = pairs.filter((p) => !history.some((h) => h.normalizedSnippet.includes(p.termA.toLowerCase())));

  const pool = unasked.length >= count ? unasked : pairs;
  return [...pool].sort(() => Math.random() - 0.5).slice(0, count);
}

/**
 * Obtém termos acadêmicos para Mestre das Palavras (WordMaster).
 */
export function getCoherentWordTerms(
  subjectName: string,
  count: number = 4,
  topicName?: string
): AcademicWordTermItem[] {
  const interpreted = getInterpretedSubjectPack(subjectName);
  const entry = findCurricularDatabaseEntry(subjectName);
  let terms: AcademicWordTermItem[] =
    interpreted && interpreted.wordTerms.length > 0
      ? [...interpreted.wordTerms]
      : entry
      ? [...entry.wordTerms]
      : [];

  if (terms.length === 0) return [];

  if (topicName && topicName.trim()) {
    const tLow = topicName.toLowerCase();
    const filtered = terms.filter(
      (t) => t.topicName.toLowerCase().includes(tLow) || tLow.includes(t.topicName.toLowerCase())
    );
    if (filtered.length >= 2) {
      terms = filtered;
    }
  }

  return [...terms].sort(() => Math.random() - 0.5).slice(0, count);
}

/**
 * Obtém problemas de cálculo e métodos quantitativos da matéria selecionada.
 */
export function getCoherentMathProblems(
  subjectName: string,
  count: number = 5,
  topicName?: string
): AcademicQuantitativeProblem[] {
  const interpreted = getInterpretedSubjectPack(subjectName);
  const entry = findCurricularDatabaseEntry(subjectName);
  let problems: AcademicQuantitativeProblem[] =
    interpreted && interpreted.mathProblems.length > 0
      ? [...interpreted.mathProblems]
      : entry
      ? [...entry.mathProblems]
      : [];

  if (problems.length === 0) return [];

  if (topicName && topicName.trim()) {
    const tLow = topicName.toLowerCase();
    const filtered = problems.filter(
      (p) => p.topicName.toLowerCase().includes(tLow) || tLow.includes(p.topicName.toLowerCase())
    );
    if (filtered.length >= 2) {
      problems = filtered;
    }
  }

  return [...problems].sort(() => Math.random() - 0.5).slice(0, count);
}

/**
 * Obtém desafios de lógica e dedução contextualizados na disciplina.
 */
export function getCoherentLogicChallenges(
  subjectName: string,
  count: number = 4,
  topicName?: string
): AcademicLogicChallengeItem[] {
  const interpreted = getInterpretedSubjectPack(subjectName);
  const entry = findCurricularDatabaseEntry(subjectName);
  let challenges: AcademicLogicChallengeItem[] =
    interpreted && interpreted.logicChallenges.length > 0
      ? [...interpreted.logicChallenges]
      : entry
      ? [...entry.logicChallenges]
      : [];

  if (challenges.length === 0) return [];

  if (topicName && topicName.trim()) {
    const tLow = topicName.toLowerCase();
    const filtered = challenges.filter(
      (c) => c.topicName.toLowerCase().includes(tLow) || tLow.includes(c.topicName.toLowerCase())
    );
    if (filtered.length >= 1) {
      challenges = filtered;
    }
  }

  return [...challenges].sort(() => Math.random() - 0.5).slice(0, count);
}
