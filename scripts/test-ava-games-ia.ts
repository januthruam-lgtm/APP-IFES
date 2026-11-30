/**
 * Teste Automatizado de Integração Curricular AVA IFES para Quizzes e Minigames
 */

import {
  getEnrolledAcademicCourses,
  getTopicsForSubject,
  getAcademicContextForSubject,
  recordStudentPerformance,
  getStudentWeaknessesLocal,
} from "../src/features/games/services/avaGameContentService";

import {
  normalizeQuestionText,
  isSemanticallySimilar,
  isQuestionAlreadyAsked,
  QuizHistoryRecord,
} from "../src/features/games/services/quizIaService";

import {
  fetchAcademicMemoryPairs,
  fetchAcademicWordMasterTerms,
  fetchAcademicMathProblems,
} from "../src/features/games/services/challengeIaService";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FALHOU: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSOU: ${message}`);
  }
}

async function runTests() {
  console.log("🧪 Iniciando Testes de Quizzes e Games com Conteúdos Reais do AVA IFES...\n");

  // TESTE 1: Disciplinas Reais Matriculadas
  console.log("1. Validação de Disciplinas Matriculadas:");
  const enrolled = getEnrolledAcademicCourses();
  assert(Array.isArray(enrolled) && enrolled.length > 0, "Lista de matérias matriculadas carregada com sucesso");
  assert(enrolled.some((c) => c.name.includes("Administração") || c.name.includes("Gestão")), "Possui matérias do curso do IFES");
  assert(!enrolled.some((c) => c.name.toLowerCase().includes("placeholder") || c.name.toLowerCase().includes("mock")), "Sem matérias fictícias ou mockadas");

  // TESTE 2: Tópicos Curriculares Específicos
  console.log("\n2. Mapeamento de Tópicos e Ementas por Disciplina:");
  const tgaTopics = getTopicsForSubject("Teoria Geral da Administração II");
  assert(tgaTopics.length >= 4, "TGA II possui tópicos curriculares detalhados");
  assert(tgaTopics.some((t) => t.includes("Fayol") || t.includes("Neoclássica")), "Tópico sobre Teoria Neoclássica e Fayol presente");

  const finTopics = getTopicsForSubject("Gestão Financeira e Orçamentária");
  assert(finTopics.some((t) => t.includes("Ponto de Equilíbrio") || t.includes("DRE")), "Tópicos de Finanças (DRE, Ponto de Equilíbrio) mapeados");

  const progTopics = getTopicsForSubject("Programação Web (Front-End & Back-End)");
  assert(progTopics.some((t) => t.includes("HTML5") || t.includes("JavaScript")), "Tópicos de Computação Web mapeados com precisão");

  // TESTE 3: Contexto Acadêmico Real
  console.log("\n3. Contexto Acadêmico Agregado (Aulas + Tarefas):");
  const tgaContext = getAcademicContextForSubject("Teoria Geral da Administração II");
  assert(Boolean(tgaContext.referenceSummary), "Resumo de referência curricular estruturado");
  assert(Array.isArray(tgaContext.topics) && tgaContext.topics.length > 0, "Lista de tópicos vinculada ao contexto");

  // TESTE 4: Prevenção Ativa de Repetição (Normalização e Similaridade Semântica)
  console.log("\n4. Eliminação de Perguntas Repetidas (Jaccard Semântico):");
  const q1 = "Qual é o objetivo principal do ciclo PDCA na gestão da qualidade?";
  const q2 = "Qual o objetivo primordial do ciclo PDCA na gestão da qualidade?";
  const q3 = "Como calcular o ponto de equilíbrio operacional em contabilidade de custos?";

  assert(normalizeQuestionText(q1) === "qual e o objetivo principal do ciclo pdca na gestao da qualidade", "Texto normalizado com remoção de acentos e pontuação");
  assert(isSemanticallySimilar(q1, q2), "Detecta redundância semântica entre enunciados similares");
  assert(!isSemanticallySimilar(q1, q3), "Diferencia perguntas com temas distintos");

  const mockHistory: QuizHistoryRecord[] = [
    {
      id: "h1",
      normalizedQuestion: normalizeQuestionText(q1),
      question: q1,
      category: "Administração",
      askedAt: new Date().toISOString(),
    },
  ];
  assert(isQuestionAlreadyAsked(q2, mockHistory), "Identifica questão repetida no histórico do aluno");
  assert(!isQuestionAlreadyAsked(q3, mockHistory), "Permite questão inédita");

  // TESTE 5: Registro e Modo Revisão Inteligente (Pontos Fracos)
  console.log("\n5. Sistema de Registro de Desempenho e Revisão Inteligente:");
  const testUserId = "test_student_unit_v1";

  // Simula erro em um tópico específico
  await recordStudentPerformance(
    testUserId,
    "Gestão Financeira e Orçamentária",
    "Ponto de Equilíbrio",
    "Qual a fórmula do PE em unidades?",
    false,
    "PE = Custos Fixos / Margem de Contribuição."
  );

  const weaknessesAfterError = getStudentWeaknessesLocal(testUserId);
  assert(weaknessesAfterError.length > 0, "Ponto fraco registrado após resposta incorreta");
  assert(weaknessesAfterError[0].topic === "Ponto de Equilíbrio", "Tópico com erro identificado corretamente");
  assert(!weaknessesAfterError[0].mastered, "Status indica pendência de aprendizado ativa");

  // Simula acerto no mesmo tópico
  await recordStudentPerformance(
    testUserId,
    "Gestão Financeira e Orçamentária",
    "Ponto de Equilíbrio",
    "Qual a fórmula do PE em unidades?",
    true
  );

  const weaknessesAfterCorrect = getStudentWeaknessesLocal(testUserId);
  assert(weaknessesAfterCorrect.length === 0, "Ponto fraco superado e removido após acerto");

  // TESTE 6: Desafios dos Minigames (Pares de Memória, Palavras e Matemática)
  console.log("\n6. Fallbacks Curriculares Autênticos dos Minigames:");
  const memoryPairs = await fetchAcademicMemoryPairs({
    userId: testUserId,
    subject: "Administração",
    count: 4,
  });
  assert(memoryPairs.length >= 3, "Pares de memória carregados com termos reais da disciplina");
  assert(Boolean(memoryPairs[0].termA && memoryPairs[0].termB), "Estrutura termo <-> definição válida");

  const wordTerms = await fetchAcademicWordMasterTerms({
    userId: testUserId,
    subject: "Administração",
    count: 4,
  });
  assert(wordTerms.length >= 2, "Termos acadêmicos para Mestre das Palavras gerados");
  assert(Boolean(wordTerms[0].explanation), "Termo possui explicação educativa associada");

  const mathProblems = await fetchAcademicMathProblems({
    userId: testUserId,
    subject: "Finanças",
    count: 3,
  });
  assert(mathProblems.length >= 2, "Problemas matemáticos contextualizados gerados");
  assert(mathProblems[0].options.includes(mathProblems[0].correctAnswer), "Opção correta presente nas alternativas");
  assert(Boolean(mathProblems[0].explanation), "Resolução pedagógica passo a passo presente");

  // TESTE 7: Isolamento Estrito Entre Matérias (Zero Vazamento de TGA/Administração)
  console.log("\n7. Isolamento Estrito Entre Disciplinas (Zero Contaminação Cruzada):");
  const {
    getCoherentQuizQuestions,
    getCoherentMemoryPairs,
    getCoherentWordTerms,
  } = await import("../src/features/games/services/academicGameBankService");

  for (const subj of [
    "Programação Web (Front-End & Back-End)",
    "Física Geral e Mecânica",
    "Biologia Celular e Ecologia",
    "Química Geral e Orgânica",
    "Matemática Aplicada e Estatística",
  ]) {
    const qRes = getCoherentQuizQuestions(subj, "", 3, testUserId);
    assert(qRes.questions.length > 0, `${subj}: possui questões próprias`);
    assert(
      qRes.questions.every(
        (q) =>
          !q.question.toLowerCase().includes("fayol") &&
          !q.question.toLowerCase().includes("henry ford") &&
          !q.question.toLowerCase().includes("taylor")
      ),
      `${subj}: zero contaminação de TGA/Administração nas questões`
    );
    const mRes = getCoherentMemoryPairs(subj, "", 3, testUserId);
    assert(mRes.length >= 3, `${subj}: possui pares de memória próprios`);
    const wRes = getCoherentWordTerms(subj, 3);
    assert(wRes.length >= 2, `${subj}: possui termos próprios para WordMaster`);
  }

  // TESTE 8: Leitura e Interpretação de Conteúdos Reais do AVA + Materiais em Disciplina Personalizada
  console.log("\n8. Pipeline de Leitura & Interpretação de AVA + Material para Matéria Customizada:");
  const { saveCachedCourseSections, saveCustomStudyMaterial } = await import("../src/utils/courseSync");
  const {
    saveInterpretedSubjectPack,
    getInterpretedSubjectPack,
    clearAllInterpretedSubjectPacks,
  } = await import("../src/features/games/services/curriculumStore");
  const {
    collectAllMaterialsForCourse,
    synthesizeDeterministicSubjectPack,
  } = await import("../src/features/games/services/curriculumPipelineService");

  clearAllInterpretedSubjectPacks();

  const customCourse = {
    id: "custom-hist-br",
    name: "História do Brasil",
    shortname: "HISTBR",
    code: "HIST-01",
    professor: "Docente IFES",
    campus: "IFES",
    progressPercent: 65,
  };

  saveCachedCourseSections(customCourse.id, customCourse.name, [
    {
      id: "sec-1",
      name: "Período Colonial e Ciclo do Ouro",
      summary: "Capitanias hereditárias, mineração em Minas Gerais e Inconfidência Mineira.",
      items: [
        {
          id: "it-1",
          name: "Inconfidência Mineira",
          type: "page",
          description: "Movimento separatista de 1789 liderado em Vila Rica contra a derrama.",
        },
        {
          id: "it-2",
          name: "Capitanias Hereditárias",
          type: "pdf",
          description: "Sistema administrativo implantado por Dom João III em 1534.",
        },
      ],
    },
    {
      id: "sec-2",
      name: "Proclamação da República e Era Vargas",
      summary: "Constituição de 1891, política do café com leite e Revolução de 1930.",
      items: [
        {
          id: "it-3",
          name: "Consolidação das Leis do Trabalho",
          type: "lesson",
          description: "Legislação trabalhista instituída durante o governo de Getúlio Vargas.",
        },
      ],
    },
  ]);

  saveCustomStudyMaterial(
    customCourse.name,
    "Resumo Independência",
    "A Independência do Brasil em 1822 consolidou a emancipação política diante de Portugal e iniciou o Primeiro Reinado com Dom Pedro I.",
    "note"
  );

  const collectedHist = collectAllMaterialsForCourse(customCourse);
  assert(collectedHist.rawSourcesSummary.avaSectionsCount === 2, "Leu todas as 2 seções reais do AVA");
  assert(collectedHist.rawSourcesSummary.materialsCount >= 1, "Leu materiais enviados pelo estudante");

  const packHist = synthesizeDeterministicSubjectPack(customCourse, collectedHist, null);
  saveInterpretedSubjectPack(packHist);

  assert(!packHist.insufficientContent, "Matéria customizada com AVA + material não é marcada como insuficiente");
  assert(packHist.topics.length >= 3, "Tópicos extraídos fielmente das seções e materiais");
  assert(packHist.quizQuestions.length >= 2, "Questões sintetizadas a partir do material da matéria");
  assert(packHist.memoryPairs.length >= 2, "Pares conceituais extraídos do material da matéria");
  assert(packHist.wordTerms.length >= 2, "Termos extraídos do texto real da matéria");
  assert(packHist.simulationPack.ecoScenario.projects.length >= 3, "Simulações temáticas geradas para a matéria");

  const storedHist = getInterpretedSubjectPack("História do Brasil");
  assert(Boolean(storedHist) && storedHist?.courseId === customCourse.id, "Pacote interpretado recuperável pelo nome da matéria");

  const histTopics = getTopicsForSubject("História do Brasil");
  assert(histTopics.some((t) => t.includes("Período Colonial")), "getTopicsForSubject consome o pacote interpretado");

  // TESTE 9: Matéria Desconhecida Sem Conteúdo (Transparência sem Invenção)
  console.log("\n9. Transparência para Matéria Sem Conteúdo Sincronizado:");
  const emptyCourse = {
    id: "custom-empty-xyz",
    name: "Astronomia Extragaláctica Experimental",
    shortname: "ASTRO",
    code: "AST-99",
    professor: "Docente IFES",
    campus: "IFES",
    progressPercent: 0,
  };
  const collectedEmpty = collectAllMaterialsForCourse(emptyCourse);
  const packEmpty = synthesizeDeterministicSubjectPack(emptyCourse, collectedEmpty, null);
  saveInterpretedSubjectPack(packEmpty);

  assert(packEmpty.insufficientContent === true, "Marca insufficientContent=true quando não há AVA nem materiais nem ementa");
  assert(getTopicsForSubject(emptyCourse.name).length === 0, "Não inventa tópicos para matéria sem conteúdo");
  assert(getCoherentQuizQuestions(emptyCourse.name, "", 5, testUserId).questions.length === 0, "Não inventa questões de outra matéria");

  // TESTE 10: Evolução Automática de Novos Estilos de Game por Conquista e Nível
  console.log("\n10. Evolução Automática de Novos Estilos de Games (Níveis Mais Altos):");
  const {
    ensureDynamicGamesEvolution,
    getAllMinigamesConfig,
    loadDynamicGames,
    saveDynamicGames,
  } = await import("../src/features/games/services/dynamicGamesGenerator");
  const {
    completeGameSession,
    getNextGameToUnlock,
    isGameUnlocked,
  } = await import("../src/features/games/services/gamesService");
  const { MINIGAMES_CONFIG } = await import("../src/features/games/types");

  const evoGameUser = `test_evo_games_${Date.now()}`;
  saveDynamicGames(evoGameUser, []);

  // Simula jogador conquistando o primeiro jogo no nível 2
  const sessionResult = await completeGameSession(evoGameUser, "Estudante Teste", 2, {
    sessionToken: "tok_test_1",
    gameId: "quiz_battle",
    score: 640,
    accuracyPercent: 90,
    highestStreak: 6,
  });

  assert(sessionResult.success, "Partida concluída com sucesso");
  assert(
    sessionResult.newlyGeneratedGames.length >= 2,
    "Gerou automaticamente novos estilos de game após conquista"
  );

  const allEvoGames = getAllMinigamesConfig(evoGameUser);
  assert(
    allEvoGames.length > MINIGAMES_CONFIG.length,
    "Catálogo total cresceu além dos 8 minigames estáticos"
  );

  const highLevelGames = loadDynamicGames(evoGameUser).filter((g) => g.minLevel > 30);
  assert(
    highLevelGames.length >= 2,
    "Novos estilos gerados possuem níveis de desbloqueio superiores a 30"
  );
  assert(
    highLevelGames.every((g) => Boolean(g.isDynamic && g.dynamicConfig?.engine && g.dynamicConfig?.subjectFocus)),
    "Estilos dinâmicos possuem engine jogável e foco em disciplina real do AVA IFES"
  );

  // Ao avançar para nível 38 e conquistar um estilo dinâmico, gera estilos ainda mais altos (> 38)
  const firstDynGame = highLevelGames[0];
  const evoAtHighLevel = ensureDynamicGamesEvolution(evoGameUser, 38, {
    userId: evoGameUser,
    userName: "Estudante Teste",
    level: 38,
    xp: 5000,
    coins: 500,
    totalMatches: 8,
    unlockedGames: allEvoGames.map((g) => g.id),
    personalBests: {
      quiz_battle: 800,
      memory_cards: 650,
      [firstDynGame.id]: 920,
    },
    dailyCoinsEarnedToday: 0,
    dailyCoinLimit: 400,
    lastDailyResetDate: new Date().toISOString().split("T")[0],
    history: [],
    activeMissions: [],
    achievements: [],
  });

  assert(
    isGameUnlocked(firstDynGame.id, 38, evoGameUser),
    "Estilo gerado anteriormente é desbloqueado ao atingir o nível correspondente"
  );
  assert(
    evoAtHighLevel.allGames.some((g) => g.minLevel > 38),
    "Novos estilos futuros continuam sendo gerados acima do nível 38"
  );
  const nextLocked = getNextGameToUnlock(38, evoGameUser);
  assert(Boolean(nextLocked && nextLocked.minLevel > 38), "getNextGameToUnlock aponta para próximo estilo evolutivo");

  // TESTE 11: Evolução Automática de Novos Álbuns de Cartas Colecionáveis
  console.log("\n11. Evolução Automática de Álbuns de Cartas Colecionáveis:");
  const {
    ensureDynamicAlbumsEvolution,
    getAllCardAlbums,
    getAllCardsMap,
    saveDynamicAlbums,
  } = await import("../src/features/cards/services/dynamicAlbumsGenerator");
  const {
    INITIAL_CARD_INVENTORY,
    claimAlbumCompletion,
    openCardPack,
    craftMissingCard,
    recycleDuplicateCard,
  } = await import("../src/features/cards/services/cardService");
  const { COLLECTIONS_DATA } = await import("../src/features/cards/data/cardsData");

  const evoCardUser = `test_evo_cards_${Date.now()}`;
  saveDynamicAlbums(evoCardUser, []);

  // Preenche o primeiro álbum estático completo para testar conquista de álbum -> geração de novos álbuns
  const firstStaticAlbum = COLLECTIONS_DATA[0];
  const completedCardsMap: Record<string, number> = { ...INITIAL_CARD_INVENTORY.cards };
  for (const c of firstStaticAlbum.cards) {
    completedCardsMap[c.id] = 1;
  }

  const invBeforeClaim = {
    ...INITIAL_CARD_INVENTORY,
    cards: completedCardsMap,
    starShards: 1000,
    completedCollections: [],
    dynamicAlbums: [],
  };

  const claimRes = claimAlbumCompletion(firstStaticAlbum.id, invBeforeClaim, evoCardUser, 12);
  assert(claimRes.success, "Reivindicação de álbum conquistado bem-sucedida");
  assert(
    claimRes.newlyGeneratedAlbums.length >= 2,
    "Conquista de álbum gerou automaticamente novos álbuns para níveis mais altos"
  );

  const allAlbumsAfterClaim = getAllCardAlbums(evoCardUser, claimRes.updatedInventory);
  assert(
    allAlbumsAfterClaim.length > COLLECTIONS_DATA.length,
    "Total de álbuns cresceu além dos 10 álbuns estáticos"
  );

  const dynAlbum = claimRes.newlyGeneratedAlbums[0];
  assert(
    dynAlbum.cards.length === 9 &&
      dynAlbum.unlockLevel > 30 &&
      dynAlbum.cards.some((c) => c.isGolden && c.rarity === "mitica"),
    "Álbum dinâmico possui 9 cartas, nível > 30 e 1 carta mítica dourada coerente com AVA IFES"
  );

  // Testa forja, reciclagem e abertura de pacote em cartas dos álbuns dinâmicos
  const targetDynCard = dynAlbum.cards[dynAlbum.cards.length - 1]; // Carta comum
  const craftRes = craftMissingCard(targetDynCard.id, claimRes.updatedInventory, evoCardUser);
  assert(craftRes.success, "Forja com Fragmentos Estelares funciona em cartas de álbuns dinâmicos");

  const dupInv = {
    ...craftRes.updatedInventory,
    cards: {
      ...craftRes.updatedInventory.cards,
      [targetDynCard.id]: 2,
    },
  };
  const recycleRes = recycleDuplicateCard(targetDynCard.id, dupInv, evoCardUser);
  assert(recycleRes.success && recycleRes.shardsGranted > 0, "Reciclagem funciona em cartas dinâmicas");

  const packRes = openCardPack("lendario", recycleRes.updatedInventory, evoCardUser, dynAlbum.unlockLevel);
  assert(packRes.drops.length > 0, "Abertura de pacote contempla catálogo dinâmico no nível desbloqueado");

  // Avança para nível alto e garante evolução contínua acima do nível atual
  const higherEvoAlbums = ensureDynamicAlbumsEvolution(evoCardUser, 42, packRes.updatedInventory);
  assert(
    getAllCardAlbums(evoCardUser, higherEvoAlbums.updatedInventory).some((a) => a.unlockLevel > 42),
    "Novos álbuns continuam sendo gerados acima do nível 42"
  );
  assert(
    Boolean(getAllCardsMap(evoCardUser, higherEvoAlbums.updatedInventory)[targetDynCard.id]),
    "getAllCardsMap indexa todas as cartas dinâmicas"
  );

  clearAllInterpretedSubjectPacks();

  console.log("\n🎉 TODOS OS TESTES DE INTEGRAÇÃO CURRICULAR AVA IFES PASSARAM COM 100% DE SUCESSO!");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("Erro fatal durante execução dos testes:", err);
  process.exit(1);
});
