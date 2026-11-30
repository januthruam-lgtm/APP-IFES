import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Delete,
  Flame,
  Heart,
  HelpCircle,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from "lucide-react";
import { MinigameDefinition } from "../../types";
import { gameAudio } from "../../audio";
import { SessionResultPayload } from "../../services/gamesService";
import {
  getEnrolledAcademicCourses,
  recordStudentPerformance,
} from "../../services/avaGameContentService";
import {
  AcademicLogicChallengeItem,
  AcademicMemoryPairItem,
  AcademicQuantitativeProblem,
  AcademicQuestionItem,
  AcademicWordTermItem,
  getCoherentLogicChallenges,
  getCoherentMathProblems,
  getCoherentMemoryPairs,
  getCoherentQuizQuestions,
  getCoherentWordTerms,
  markAcademicItemAsPresented,
} from "../../services/academicGameBankService";
import {
  CipherChallengeItem,
  EcoCrisisEvent,
  EcoProjectChoice,
  getInterpretedSubjectPack,
  loadAllInterpretedSubjectPacks,
} from "../../services/curriculumStore";
import { AcademicTopicSelectorBar } from "../AcademicTopicSelectorBar";

interface DynamicStyleGameProps {
  gameDef: MinigameDefinition;
  userId: string;
  userName: string;
  sessionToken: string;
  initialCourse?: string;
  initialTopic?: string;
  onFinishGame: (payload: SessionResultPayload) => void;
  onExit: () => void;
}

export const DynamicStyleGame: React.FC<DynamicStyleGameProps> = ({
  gameDef,
  userId,
  sessionToken,
  initialCourse,
  initialTopic,
  onFinishGame,
  onExit,
}) => {
  const cfg = gameDef.dynamicConfig || {
    engine: "quiz_duel",
    styleArchetype: gameDef.title,
    subjectFocus: "Multidisciplinar AVA IFES",
    timeLimitSeconds: 90,
    roundCount: 10,
    maxMistakes: 3,
    scoreMultiplier: 1.5,
    difficultyTier: "Avançado" as const,
    generatedAt: new Date().toISOString(),
    triggerReason: "Evolução de nível",
  };

  const isMultidisciplinar = cfg.subjectFocus.toLowerCase().includes("multidisciplinar");
  const enrolledCourses = getEnrolledAcademicCourses();
  const [selectedCourse, setSelectedCourse] = useState<string>(
    initialCourse ||
      (!isMultidisciplinar ? cfg.subjectFocus : enrolledCourses[0]?.name) ||
      "Teoria Geral da Administração II"
  );
  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic || "");

  const [phase, setPhase] = useState<"PLAYING" | "SUMMARY">("PLAYING");
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(gameAudio.getMuted());

  // Métricas comuns
  const [rawScore, setRawScore] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(cfg.timeLimitSeconds);
  const [streak, setStreak] = useState<number>(0);
  const [highestStreak, setHighestStreak] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [totalAnswered, setTotalAnswered] = useState<number>(0);
  const [summaryNote, setSummaryNote] = useState<string>("");

  // Estado QUIZ / LOGIC
  const [quizItems, setQuizItems] = useState<AcademicQuestionItem[]>([]);
  const [logicItems, setLogicItems] = useState<AcademicLogicChallengeItem[]>([]);
  const [itemIdx, setItemIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Estado MEMORY MATRIX
  const [memoryPairs, setMemoryPairs] = useState<AcademicMemoryPairItem[]>([]);
  const [shuffledRight, setShuffledRight] = useState<AcademicMemoryPairItem[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);

  // Estado WORD FORGE
  const [wordTerms, setWordTerms] = useState<AcademicWordTermItem[]>([]);
  const [wordIdx, setWordIdx] = useState<number>(0);
  const [scrambledLetters, setScrambledLetters] = useState<{ ch: string; idx: number; used: boolean }[]>([]);
  const [builtWord, setBuiltWord] = useState<{ ch: string; sourceIdx: number }[]>([]);
  const [showWordHint, setShowWordHint] = useState<boolean>(false);

  // Estado SPEED CALC
  const [mathProblems, setMathProblems] = useState<AcademicQuantitativeProblem[]>([]);
  const [mathIdx, setMathIdx] = useState<number>(0);

  // Estado CIPHER VAULT (5 dígitos)
  const [secretCode, setSecretCode] = useState<number[]>([]);
  const [guesses, setGuesses] = useState<{ digits: number[]; exact: number; partial: number }[]>([]);
  const [cipherInput, setCipherInput] = useState<number[]>([]);
  const [cipherCheckpoints, setCipherCheckpoints] = useState<CipherChallengeItem[]>([]);
  const [checkpointIdx, setCheckpointIdx] = useState<number>(0);
  const [unlockedClues, setUnlockedClues] = useState<string[]>([]);

  // Estado STRATEGY SIM
  const [simBudget, setSimBudget] = useState<number>(5000);
  const [simEco, setSimEco] = useState<number>(70);
  const [simQuality, setSimQuality] = useState<number>(70);
  const [simRound, setSimRound] = useState<number>(1);
  const [simProjects, setSimProjects] = useState<EcoProjectChoice[]>([]);
  const [simCrises, setSimCrises] = useState<EcoCrisisEvent[]>([]);

  const finishedRef = useRef<boolean>(false);
  const finishMatchRef = useRef<(reasonNote?: string, overrideRawScore?: number) => void>(() => {});

  const buildMixedCoursesList = () => {
    if (isMultidisciplinar && enrolledCourses.length > 0) {
      return enrolledCourses.map((c) => c.name);
    }
    return [selectedCourse];
  };

  const initEngineData = (courseOverride = selectedCourse, topicOverride = selectedTopic) => {
    finishedRef.current = false;
    setPhase("PLAYING");
    setRawScore(0);
    setTimeLeft(cfg.timeLimitSeconds);
    setStreak(0);
    setHighestStreak(0);
    setMistakes(0);
    setCorrectCount(0);
    setTotalAnswered(0);
    setSummaryNote("");
    setItemIdx(0);
    setSelectedOption(null);
    setFeedbackBanner(null);

    const coursesPool = isMultidisciplinar ? buildMixedCoursesList() : [courseOverride];

    if (cfg.engine === "quiz_duel") {
      let collected: AcademicQuestionItem[] = [];
      const perCourse = Math.max(2, Math.ceil(cfg.roundCount / coursesPool.length));
      for (const cName of coursesPool) {
        const res = getCoherentQuizQuestions(
          cName,
          isMultidisciplinar ? "" : topicOverride,
          perCourse,
          userId
        );
        collected.push(...res.questions);
      }
      collected = collected.sort(() => Math.random() - 0.5).slice(0, cfg.roundCount);
      setQuizItems(collected);
    } else if (cfg.engine === "logic_gauntlet") {
      let collected: AcademicLogicChallengeItem[] = [];
      for (const cName of coursesPool) {
        collected.push(...getCoherentLogicChallenges(cName, 4, isMultidisciplinar ? "" : topicOverride));
      }
      setLogicItems(collected.sort(() => Math.random() - 0.5).slice(0, cfg.roundCount));
    } else if (cfg.engine === "memory_matrix") {
      let collected: AcademicMemoryPairItem[] = [];
      for (const cName of coursesPool) {
        collected.push(...getCoherentMemoryPairs(cName, isMultidisciplinar ? "" : topicOverride, 6, userId));
      }
      const chosen = collected.sort(() => Math.random() - 0.5).slice(0, Math.min(6, cfg.roundCount));
      setMemoryPairs(chosen);
      setShuffledRight([...chosen].sort(() => Math.random() - 0.5));
      setSelectedLeftId(null);
      setMatchedPairIds([]);
    } else if (cfg.engine === "word_forge") {
      let collected: AcademicWordTermItem[] = [];
      for (const cName of coursesPool) {
        collected.push(...getCoherentWordTerms(cName, 4, isMultidisciplinar ? "" : topicOverride));
      }
      const chosen = collected
        .filter((t) => t.word && t.word.length >= 4)
        .sort(() => Math.random() - 0.5)
        .slice(0, cfg.roundCount);
      setWordTerms(chosen);
      setWordIdx(0);
      setShowWordHint(false);
      if (chosen[0]) {
        const letters = chosen[0].word
          .split("")
          .map((ch, idx) => ({ ch, idx, used: false }))
          .sort(() => Math.random() - 0.5);
        setScrambledLetters(letters);
        setBuiltWord([]);
      }
    } else if (cfg.engine === "speed_calc") {
      let collected: AcademicQuantitativeProblem[] = [];
      for (const cName of coursesPool) {
        collected.push(...getCoherentMathProblems(cName, 6, isMultidisciplinar ? "" : topicOverride));
      }
      const pool = collected.sort(() => Math.random() - 0.5);
      // Garante itens suficientes para a maratona
      while (pool.length > 0 && pool.length < cfg.roundCount) {
        pool.push(...collected);
      }
      setMathProblems(pool.slice(0, cfg.roundCount));
      setMathIdx(0);
    } else if (cfg.engine === "cipher_vault") {
      const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5).slice(0, 5);
      setSecretCode(digits);
      setGuesses([]);
      setCipherInput([]);
      setUnlockedClues([]);
      setCheckpointIdx(0);

      const pack = getInterpretedSubjectPack(courseOverride);
      let cps: CipherChallengeItem[] = pack?.simulationPack?.cipherChallenges || [];
      if (cps.length === 0) {
        const qs = getCoherentQuizQuestions(courseOverride, topicOverride, 5, userId).questions;
        cps = qs.map((q) => ({
          id: q.id,
          topicName: q.topicName,
          prompt: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        }));
      }
      setCipherCheckpoints(cps.slice(0, 5));
    } else if (cfg.engine === "strategy_sim") {
      const allPacks = Object.values(loadAllInterpretedSubjectPacks());
      const matched = getInterpretedSubjectPack(courseOverride) || allPacks[0];
      const projects = matched?.simulationPack?.ecoScenario?.projects || [
        {
          id: "sp1",
          name: `Otimização de Processos em ${courseOverride}`,
          description: "Implementa padronização e indicadores acadêmicos aplicados.",
          cost: 1200,
          ecoGain: 15,
          revGain: 1800,
          satisfactionGain: 12,
          topicTag: topicOverride || courseOverride,
        },
        {
          id: "sp2",
          name: `Laboratório Colaborativo AVA`,
          description: "Capacitação prática com foco em qualidade e eficiência.",
          cost: 900,
          ecoGain: 12,
          revGain: 1400,
          satisfactionGain: 15,
          topicTag: topicOverride || courseOverride,
        },
      ];
      const crises = matched?.simulationPack?.ecoScenario?.crises || [];
      setSimProjects(projects);
      setSimCrises(crises);
      setSimBudget(5000);
      setSimEco(70);
      setSimQuality(70);
      setSimRound(1);
    }
  };

  useEffect(() => {
    initEngineData(selectedCourse, selectedTopic);
  }, [gameDef.id]);

  // Função central de finalização
  finishMatchRef.current = (reasonNote = "", overrideRawScore?: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const base = overrideRawScore !== undefined ? overrideRawScore : rawScore;
    const finalScore = Math.max(50, Math.round(base * cfg.scoreMultiplier));
    const accuracy =
      totalAnswered > 0 ? Math.min(100, Math.round((correctCount / totalAnswered) * 100)) : 100;

    setSummaryNote(reasonNote);
    setPhase("SUMMARY");
    gameAudio.playVictory();

    onFinishGame({
      sessionToken,
      gameId: gameDef.id,
      score: finalScore,
      accuracyPercent: accuracy,
      highestStreak,
      phasesCompleted: Math.max(1, correctCount),
      extraNote: `${cfg.styleArchetype} (${cfg.scoreMultiplier}x) • ${reasonNote || selectedCourse}`,
    });
  };

  // Timer regressivo principal
  useEffect(() => {
    if (phase !== "PLAYING") return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          finishMatchRef.current("Tempo esgotado!");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  // --- HANDLERS POR ENGINE ---

  const handleQuizOrLogicAnswer = (optIdx: number) => {
    if (selectedOption !== null || phase !== "PLAYING") return;
    setSelectedOption(optIdx);

    const isQuiz = cfg.engine === "quiz_duel";
    const list = isQuiz ? quizItems : logicItems;
    const current = list[itemIdx];
    if (!current) return;

    const correctIdx = isQuiz
      ? (current as AcademicQuestionItem).correctIndex
      : (current as AcademicLogicChallengeItem).options.findIndex(
          (o) => String(o) === String((current as AcademicLogicChallengeItem).correctAnswer)
        );
    const isCorrect = optIdx === correctIdx;

    setTotalAnswered((p) => p + 1);
    const courseRef = (current as any).courseName || selectedCourse;
    const topicRef = current.topicName || selectedTopic || courseRef;

    markAcademicItemAsPresented(userId, courseRef, topicRef, isQuiz ? "quiz" : "logic", (current as any).question);
    recordStudentPerformance(userId, courseRef, topicRef, (current as any).question, isCorrect, current.explanation).catch(
      () => {}
    );

    if (isCorrect) {
      gameAudio.playCorrect();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setHighestStreak((h) => Math.max(h, nextStreak));
      setCorrectCount((c) => c + 1);
      const pts = 80 + nextStreak * 15;
      setRawScore((s) => s + pts);
      setFeedbackBanner({ ok: true, text: current.explanation });
    } else {
      gameAudio.playWrong();
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setStreak(0);
      setFeedbackBanner({ ok: false, text: current.explanation });

      const maxMistakesAllowed = cfg.maxMistakes;
      if (maxMistakesAllowed && nextMistakes >= maxMistakesAllowed) {
        setTimeout(() => {
          finishMatchRef.current(
            `Fim da sequência (${maxMistakesAllowed} erro${maxMistakesAllowed > 1 ? "s" : ""})`
          );
        }, 1200);
        return;
      }
    }

    setTimeout(() => {
      if (itemIdx + 1 >= list.length) {
        finishMatchRef.current("Todos os desafios superados!");
      } else {
        setItemIdx((i) => i + 1);
        setSelectedOption(null);
        setFeedbackBanner(null);
      }
    }, 1150);
  };

  const handleMemoryRightClick = (rightItem: AcademicMemoryPairItem) => {
    if (!selectedLeftId || matchedPairIds.includes(rightItem.id) || phase !== "PLAYING") return;
    setTotalAnswered((p) => p + 1);

    if (selectedLeftId === rightItem.id) {
      gameAudio.playCorrect();
      const nextMatched = [...matchedPairIds, rightItem.id];
      setMatchedPairIds(nextMatched);
      setSelectedLeftId(null);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setHighestStreak((h) => Math.max(h, nextStreak));
      setCorrectCount((c) => c + 1);
      const nextScore = rawScore + 110 + nextStreak * 15;
      setRawScore(nextScore);
      setFeedbackBanner({ ok: true, text: `Par conectado: ${rightItem.termA}!` });

      if (nextMatched.length >= memoryPairs.length) {
        setTimeout(() => {
          finishMatchRef.current("Matriz de conexões concluída!", nextScore + timeLeft * 3);
        }, 700);
      }
    } else {
      gameAudio.playWrong();
      setStreak(0);
      setMistakes((m) => m + 1);
      setSelectedLeftId(null);
      setFeedbackBanner({ ok: false, text: "Associação incorreta — tente outro par." });
    }
  };

  const handleWordLetterClick = (letterObj: { ch: string; idx: number; used: boolean }) => {
    if (letterObj.used || phase !== "PLAYING") return;
    const currentTerm = wordTerms[wordIdx];
    if (!currentTerm) return;

    gameAudio.playClick();
    const updatedScrambled = scrambledLetters.map((l) =>
      l.idx === letterObj.idx ? { ...l, used: true } : l
    );
    const updatedBuilt = [...builtWord, { ch: letterObj.ch, sourceIdx: letterObj.idx }];
    setScrambledLetters(updatedScrambled);
    setBuiltWord(updatedBuilt);

    if (updatedBuilt.length === currentTerm.word.length) {
      const attempt = updatedBuilt.map((b) => b.ch).join("");
      setTotalAnswered((p) => p + 1);
      if (attempt === currentTerm.word) {
        gameAudio.playCorrect();
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setHighestStreak((h) => Math.max(h, nextStreak));
        setCorrectCount((c) => c + 1);
        const nextScore = rawScore + 130 + nextStreak * 20;
        setRawScore(nextScore);
        setFeedbackBanner({ ok: true, text: `${currentTerm.displayWord}: ${currentTerm.explanation}` });

        setTimeout(() => {
          if (wordIdx + 1 >= wordTerms.length) {
            finishMatchRef.current("Vocabulário técnico dominado!", nextScore + timeLeft * 2);
          } else {
            const nextTerm = wordTerms[wordIdx + 1];
            setWordIdx((w) => w + 1);
            setShowWordHint(false);
            setFeedbackBanner(null);
            setScrambledLetters(
              nextTerm.word
                .split("")
                .map((ch, idx) => ({ ch, idx, used: false }))
                .sort(() => Math.random() - 0.5)
            );
            setBuiltWord([]);
          }
        }, 1050);
      } else {
        gameAudio.playWrong();
        setStreak(0);
        setMistakes((m) => m + 1);
        setFeedbackBanner({ ok: false, text: "Ordem incorreta! Toque para limpar e tentar novamente." });
        setTimeout(() => {
          setScrambledLetters((prev) => prev.map((l) => ({ ...l, used: false })));
          setBuiltWord([]);
        }, 650);
      }
    }
  };

  const handleMathAnswer = (opt: number) => {
    if (phase !== "PLAYING") return;
    const current = mathProblems[mathIdx];
    if (!current) return;
    setTotalAnswered((p) => p + 1);

    if (opt === current.correctAnswer) {
      gameAudio.playCorrect();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setHighestStreak((h) => Math.max(h, nextStreak));
      setCorrectCount((c) => c + 1);
      const nextScore = rawScore + 95 + nextStreak * 20;
      setRawScore(nextScore);
      setTimeLeft((t) => Math.min(cfg.timeLimitSeconds + 30, t + 4));
      setFeedbackBanner({ ok: true, text: `+4s! ${current.explanation}` });

      if (mathIdx + 1 >= mathProblems.length) {
        setTimeout(() => {
          finishMatchRef.current("Maratona quantitativa concluída!", nextScore + timeLeft * 3);
        }, 700);
      } else {
        setMathIdx((i) => i + 1);
      }
    } else {
      gameAudio.playWrong();
      setStreak(0);
      setMistakes((m) => m + 1);
      setTimeLeft((t) => Math.max(1, t - 5));
      setFeedbackBanner({ ok: false, text: `-5s! Resposta correta: ${current.correctAnswer}` });
    }
  };

  const handleCipherSubmit = () => {
    if (cipherInput.length !== 5 || phase !== "PLAYING") return;
    let exact = 0;
    let partial = 0;
    cipherInput.forEach((d, idx) => {
      if (secretCode[idx] === d) exact++;
      else if (secretCode.includes(d)) partial++;
    });

    const nextGuesses = [{ digits: [...cipherInput], exact, partial }, ...guesses];
    setGuesses(nextGuesses);
    setCipherInput([]);
    setTotalAnswered((p) => p + 1);

    if (exact === 5) {
      gameAudio.playVictory();
      setCorrectCount((c) => c + 1);
      const bonus = Math.max(150, (9 - nextGuesses.length) * 90 + timeLeft * 2);
      setRawScore((s) => s + bonus);
      finishMatchRef.current(`Cofre de 5 dígitos aberto em ${nextGuesses.length} tentativas!`, rawScore + bonus);
    } else if (nextGuesses.length >= 8) {
      gameAudio.playWrong();
      finishMatchRef.current(`Tentativas esgotadas. Senha era ${secretCode.join("")}`);
    } else {
      gameAudio.playClick();
    }
  };

  const handleCipherCheckpoint = (optIdx: number) => {
    const cp = cipherCheckpoints[checkpointIdx];
    if (!cp || phase !== "PLAYING") return;
    setTotalAnswered((p) => p + 1);
    if (optIdx === cp.correctIndex) {
      gameAudio.playCorrect();
      const clueIdx = unlockedClues.length;
      if (clueIdx < secretCode.length) {
        setUnlockedClues((prev) => [...prev, `Posição ${clueIdx + 1} = ${secretCode[clueIdx]}`]);
      }
      setRawScore((s) => s + 60);
      setCorrectCount((c) => c + 1);
      setFeedbackBanner({ ok: true, text: `Pista liberada! ${cp.explanation}` });
      setCheckpointIdx((i) => Math.min(cipherCheckpoints.length - 1, i + 1));
    } else {
      gameAudio.playWrong();
      setFeedbackBanner({ ok: false, text: `Checkpoint falhou: ${cp.explanation}` });
    }
  };

  const handleSimChoice = (project: EcoProjectChoice) => {
    if (phase !== "PLAYING") return;
    gameAudio.playClick();
    setTotalAnswered((p) => p + 1);
    setCorrectCount((c) => c + 1);

    const nextBudget = simBudget - project.cost + project.revGain;
    const nextEco = Math.min(100, Math.max(0, simEco + project.ecoGain));
    const nextQuality = Math.min(100, Math.max(0, simQuality + project.satisfactionGain));
    const nextScore = rawScore + 120 + Math.round((nextEco + nextQuality) / 2);

    setSimBudget(nextBudget);
    setSimEco(nextEco);
    setSimQuality(nextQuality);
    setRawScore(nextScore);
    setFeedbackBanner({
      ok: true,
      text: `${project.name}: Impacto ${project.ecoGain >= 0 ? "+" : ""}${project.ecoGain}% • Resultado líquido ${project.revGain - project.cost >= 0 ? "+" : ""}R$ ${project.revGain - project.cost}`,
    });

    if (simRound >= cfg.roundCount) {
      setTimeout(() => {
        finishMatchRef.current(
          `Simulação concluída (Qualidade ${nextQuality}%, Impacto ${nextEco}%)`,
          nextScore + Math.max(0, Math.round(nextBudget / 50))
        );
      }, 900);
    } else {
      setSimRound((r) => r + 1);
    }
  };

  const finalDisplayScore = Math.max(50, Math.round(rawScore * cfg.scoreMultiplier));

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-fade-in">
      {/* Header do Estilo Dinâmico */}
      <div className="p-4 sm:p-5 rounded-3xl bg-[var(--app-card)] border border-[var(--app-border)] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="p-2.5 rounded-2xl bg-[var(--app-card-secondary)] hover:bg-[var(--app-border)] text-[var(--app-text)] transition cursor-pointer"
            title="Voltar à Arena"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-500 border border-purple-500/30 text-[10px] font-black uppercase">
                ✨ {cfg.difficultyTier} • {cfg.scoreMultiplier}x
              </span>
              <span className="text-[11px] font-mono text-[var(--app-text-muted)]">
                Nível {gameDef.minLevel}+
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[var(--app-text)] leading-tight mt-0.5">
              {gameDef.title}
            </h2>
          </div>
        </div>

        {/* HUD Tempo, Vidas & Pontos */}
        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto justify-end">
          {cfg.maxMistakes && (
            <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-1 text-xs font-black text-rose-500">
              <Heart className="w-3.5 h-3.5 fill-rose-500" />
              <span>{Math.max(0, cfg.maxMistakes - mistakes)}/{cfg.maxMistakes}</span>
            </div>
          )}

          <div
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 text-xs font-mono font-black ${
              timeLeft <= 15
                ? "bg-rose-500/15 border-rose-500/40 text-rose-500 animate-pulse"
                : "bg-[var(--app-card-secondary)] border-[var(--app-border)] text-[var(--app-text)]"
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{timeLeft}s</span>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 font-mono font-black text-xs flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" />
            <span>{finalDisplayScore} pts</span>
          </div>

          <button
            type="button"
            onClick={() => setIsAudioMuted(gameAudio.toggleMute())}
            className="p-2 rounded-xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-[var(--app-text-muted)] hover:text-[var(--app-text)] cursor-pointer"
          >
            {isAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Seletor Curricular AVA IFES */}
      {!isMultidisciplinar && (
        <AcademicTopicSelectorBar
          selectedSubject={selectedCourse}
          onSubjectChange={(sub) => {
            setSelectedCourse(sub);
            setSelectedTopic("");
            initEngineData(sub, "");
          }}
          selectedTopic={selectedTopic}
          onTopicChange={(top) => {
            setSelectedTopic(top);
            initEngineData(selectedCourse, top);
          }}
          compact
        />
      )}

      {isMultidisciplinar && (
        <div className="px-4 py-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 flex items-center gap-2 text-xs text-[var(--app-text)]">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            <strong>Modo Multidisciplinar AVA IFES:</strong> combinando conteúdos de{" "}
            {enrolledCourses.length} disciplinas matriculadas.
          </span>
        </div>
      )}

      {/* ÁREA JOGÁVEL */}
      {phase === "PLAYING" ? (
        <div className="p-5 sm:p-7 rounded-3xl bg-[var(--app-card)] border border-[var(--app-border)] shadow-md space-y-5">
          {/* Feedback Inline */}
          {feedbackBanner && (
            <div
              className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center gap-2 ${
                feedbackBanner.ok
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
              }`}
            >
              {feedbackBanner.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedbackBanner.text}</span>
            </div>
          )}

          {/* ENGINE 1 & 5: QUIZ DUEL / LOGIC GAUNTLET */}
          {(cfg.engine === "quiz_duel" || cfg.engine === "logic_gauntlet") && (() => {
            const list = cfg.engine === "quiz_duel" ? quizItems : logicItems;
            const current = list[itemIdx];
            if (!current) {
              return (
                <div className="text-center py-8 text-sm text-[var(--app-text-muted)]">
                  Carregando desafios de {selectedCourse}...
                </div>
              );
            }
            const isQuiz = cfg.engine === "quiz_duel";
            const correctIdx = isQuiz
              ? (current as AcademicQuestionItem).correctIndex
              : (current as AcademicLogicChallengeItem).options.findIndex(
                  (o) => String(o) === String((current as AcademicLogicChallengeItem).correctAnswer)
                );

            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-[var(--app-text-muted)] font-mono">
                  <span>
                    Rodada {itemIdx + 1} de {list.length} • {current.topicName}
                  </span>
                  {streak > 1 && (
                    <span className="text-amber-500 font-black flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" /> Combo {streak}x
                    </span>
                  )}
                </div>

                <h3 className="text-base sm:text-lg font-black text-[var(--app-text)] leading-snug">
                  {(current as any).question}
                </h3>

                <div className="grid grid-cols-1 gap-2.5">
                  {current.options.map((opt, idx) => {
                    const isPicked = selectedOption === idx;
                    const isRight = idx === correctIdx;
                    let cls =
                      "bg-[var(--app-card-secondary)] hover:bg-[var(--app-border)]/70 border-[var(--app-border)] text-[var(--app-text)]";
                    if (selectedOption !== null) {
                      if (isRight) {
                        cls = "bg-emerald-500/20 border-emerald-500 text-emerald-500 font-bold";
                      } else if (isPicked) {
                        cls = "bg-rose-500/20 border-rose-500 text-rose-500";
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={selectedOption !== null}
                        onClick={() => handleQuizOrLogicAnswer(idx)}
                        className={`p-3.5 rounded-2xl border text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${cls}`}
                      >
                        {String(opt)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* ENGINE 2: MEMORY MATRIX */}
          {cfg.engine === "memory_matrix" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[var(--app-text-muted)]">
                <span>Toque em um conceito à esquerda e depois na definição correspondente à direita.</span>
                <span className="font-mono font-bold">
                  {matchedPairIds.length}/{memoryPairs.length} pares
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  {memoryPairs.map((pair) => {
                    const matched = matchedPairIds.includes(pair.id);
                    const selected = selectedLeftId === pair.id;
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        disabled={matched}
                        onClick={() => {
                          gameAudio.playClick();
                          setSelectedLeftId(pair.id);
                        }}
                        className={`w-full p-3 rounded-2xl border text-left text-xs font-bold transition cursor-pointer ${
                          matched
                            ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-500 opacity-70"
                            : selected
                            ? "bg-[var(--app-primary)] text-white border-[var(--app-primary)] shadow-md"
                            : "bg-[var(--app-card-secondary)] border-[var(--app-border)] text-[var(--app-text)] hover:border-[var(--app-primary)]"
                        }`}
                      >
                        {pair.termA}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  {shuffledRight.map((pair) => {
                    const matched = matchedPairIds.includes(pair.id);
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        disabled={matched || !selectedLeftId}
                        onClick={() => handleMemoryRightClick(pair)}
                        className={`w-full p-3 rounded-2xl border text-left text-xs transition cursor-pointer ${
                          matched
                            ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-500 opacity-70"
                            : selectedLeftId
                            ? "bg-[var(--app-card-secondary)] border-indigo-500/40 text-[var(--app-text)] hover:bg-indigo-500/10"
                            : "bg-[var(--app-card-secondary)]/50 border-[var(--app-border)] text-[var(--app-text-muted)]"
                        }`}
                      >
                        {pair.termB}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ENGINE 3: WORD FORGE */}
          {cfg.engine === "word_forge" && wordTerms[wordIdx] && (
            <div className="space-y-5 text-center">
              <div className="flex items-center justify-between text-xs text-[var(--app-text-muted)] font-mono">
                <span>
                  Palavra {wordIdx + 1} de {wordTerms.length} • {wordTerms[wordIdx].topicName}
                </span>
                <button
                  type="button"
                  onClick={() => setShowWordHint(true)}
                  className="text-amber-500 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" /> Dica
                </button>
              </div>

              {showWordHint && (
                <p className="text-xs text-amber-500 bg-amber-500/10 border border-amber-500/25 rounded-xl p-2.5">
                  Dica: {wordTerms[wordIdx].hint}
                </p>
              )}

              {/* Slots da palavra montada */}
              <div className="flex flex-wrap justify-center gap-2 py-2">
                {wordTerms[wordIdx].word.split("").map((_, slotIdx) => (
                  <div
                    key={slotIdx}
                    className="w-10 h-12 rounded-xl border-2 border-[var(--app-border)] bg-[var(--app-card-secondary)] flex items-center justify-center font-mono font-black text-lg text-[var(--app-text)]"
                  >
                    {builtWord[slotIdx]?.ch || ""}
                  </div>
                ))}
              </div>

              {/* Letras embaralhadas */}
              <div className="flex flex-wrap justify-center gap-2">
                {scrambledLetters.map((item) => (
                  <button
                    key={item.idx}
                    type="button"
                    disabled={item.used}
                    onClick={() => handleWordLetterClick(item)}
                    className={`w-11 h-11 rounded-xl font-mono font-black text-base transition cursor-pointer ${
                      item.used
                        ? "bg-[var(--app-border)]/40 text-transparent cursor-default"
                        : "bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-white shadow-sm active:scale-95"
                    }`}
                  >
                    {item.ch}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setScrambledLetters((prev) => prev.map((l) => ({ ...l, used: false })));
                  setBuiltWord([]);
                }}
                className="px-4 py-1.5 rounded-xl bg-[var(--app-card-secondary)] text-xs font-bold text-[var(--app-text-muted)] cursor-pointer"
              >
                Limpar Letras
              </button>
            </div>
          )}

          {/* ENGINE 4: SPEED CALC */}
          {cfg.engine === "speed_calc" && mathProblems[mathIdx] && (
            <div className="space-y-5 text-center">
              <div className="flex items-center justify-between text-xs font-mono text-[var(--app-text-muted)]">
                <span>
                  Desafio {mathIdx + 1} de {mathProblems.length} • {mathProblems[mathIdx].topicName}
                </span>
                <span className="text-sky-500 font-bold">{mathProblems[mathIdx].type}</span>
              </div>

              <div className="p-5 rounded-2xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-base sm:text-xl font-black text-[var(--app-text)]">
                {mathProblems[mathIdx].equation}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {mathProblems[mathIdx].options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleMathAnswer(opt)}
                    className="p-4 rounded-2xl bg-[var(--app-card-secondary)] hover:bg-[var(--app-primary)] hover:text-white border border-[var(--app-border)] font-mono font-black text-base text-[var(--app-text)] transition cursor-pointer active:scale-95"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ENGINE 6: CIPHER VAULT (5 dígitos + Checkpoints AVA) */}
          {cfg.engine === "cipher_vault" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Cofre de 5 dígitos */}
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--app-text)]">
                  <span className="flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-indigo-500" /> Senha do Cofre (5 dígitos únicos)
                  </span>
                  <span className="font-mono text-[var(--app-text-muted)]">{guesses.length}/8</span>
                </div>

                {unlockedClues.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {unlockedClues.map((clue, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 font-mono text-[11px] font-bold"
                      >
                        {clue}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex justify-center gap-2">
                  {[0, 1, 2, 3, 4].map((pos) => (
                    <div
                      key={pos}
                      className="w-11 h-12 rounded-xl border-2 border-indigo-500/40 bg-[var(--app-card-secondary)] flex items-center justify-center font-mono font-black text-lg text-[var(--app-text)]"
                    >
                      {cipherInput[pos] ?? ""}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={cipherInput.includes(d) || cipherInput.length >= 5}
                      onClick={() => setCipherInput((prev) => [...prev, d])}
                      className="py-2.5 rounded-xl bg-[var(--app-card-secondary)] hover:bg-[var(--app-border)] disabled:opacity-40 font-mono font-bold text-sm text-[var(--app-text)] cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCipherInput((prev) => prev.slice(0, -1))}
                    className="px-4 py-2.5 rounded-xl bg-[var(--app-card-secondary)] text-xs font-bold text-[var(--app-text)] flex items-center gap-1 cursor-pointer"
                  >
                    <Delete className="w-4 h-4" /> Apagar
                  </button>
                  <button
                    type="button"
                    disabled={cipherInput.length !== 5}
                    onClick={handleCipherSubmit}
                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                  >
                    Testar Combinação
                  </button>
                </div>

                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {guesses.map((g, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[var(--app-card-secondary)] text-xs font-mono"
                    >
                      <span className="font-bold text-[var(--app-text)]">{g.digits.join(" - ")}</span>
                      <span>
                        <strong className="text-emerald-500">{g.exact} exatos</strong> •{" "}
                        <strong className="text-amber-500">{g.partial} parciais</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Checkpoint Curricular */}
              <div className="p-4 rounded-2xl bg-[var(--app-card-secondary)]/60 border border-[var(--app-border)] space-y-3">
                <span className="text-[10px] font-black uppercase text-indigo-500">
                  Desbloquear Dígito • {selectedCourse}
                </span>
                {cipherCheckpoints[checkpointIdx] ? (
                  <>
                    <p className="text-xs font-bold text-[var(--app-text)]">
                      {cipherCheckpoints[checkpointIdx].prompt}
                    </p>
                    <div className="space-y-2">
                      {cipherCheckpoints[checkpointIdx].options.map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleCipherCheckpoint(idx)}
                          className="w-full p-2.5 rounded-xl bg-[var(--app-card)] hover:border-indigo-500 border border-[var(--app-border)] text-left text-xs text-[var(--app-text)] cursor-pointer transition"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[var(--app-text-muted)]">Checkpoints concluídos!</p>
                )}
              </div>
            </div>
          )}

          {/* ENGINE 7: STRATEGY SIM */}
          {cfg.engine === "strategy_sim" && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-2xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-center">
                  <span className="text-[10px] uppercase text-[var(--app-text-muted)] block">Orçamento</span>
                  <span className="font-mono font-black text-sm text-amber-500">R$ {simBudget}</span>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-center">
                  <span className="text-[10px] uppercase text-[var(--app-text-muted)] block">Impacto</span>
                  <span className="font-mono font-black text-sm text-emerald-500">{simEco}%</span>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-center">
                  <span className="text-[10px] uppercase text-[var(--app-text-muted)] block">Qualidade</span>
                  <span className="font-mono font-black text-sm text-blue-500">{simQuality}%</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs font-mono text-[var(--app-text-muted)]">
                <span>
                  Rodada Executiva {simRound} de {cfg.roundCount}
                </span>
                <span className="flex items-center gap-1 text-amber-500 font-bold">
                  <TrendingUp className="w-3.5 h-3.5" /> {selectedCourse}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {simProjects.slice(0, 4).map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => handleSimChoice(proj)}
                    className="p-4 rounded-2xl bg-[var(--app-card-secondary)] hover:border-amber-500 border border-[var(--app-border)] text-left space-y-2 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-black text-xs sm:text-sm text-[var(--app-text)]">
                        {proj.name}
                      </h4>
                      <span className="text-[11px] font-mono text-amber-500 font-bold shrink-0">
                        -R$ {proj.cost}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--app-text-muted)]">{proj.description}</p>
                    <div className="text-[10px] font-mono text-emerald-500">
                      +{proj.ecoGain}% Impacto • +R$ {proj.revGain} Retorno
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* SUMMARY SCREEN */
        <div className="p-6 sm:p-8 rounded-3xl bg-[var(--app-card)] border-2 border-emerald-500/40 text-center space-y-5 shadow-xl">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
            <Award className="w-9 h-9" />
          </div>
          <div>
            <span className="text-xs font-mono font-bold uppercase text-emerald-500">
              {cfg.styleArchetype} Concluído!
            </span>
            <h3 className="text-2xl font-black text-[var(--app-text)] mt-1">
              {finalDisplayScore} pontos ({cfg.scoreMultiplier}x)
            </h3>
            {summaryNote && (
              <p className="text-xs text-[var(--app-text-muted)] mt-1">{summaryNote}</p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
            <div className="p-3 rounded-2xl bg-[var(--app-card-secondary)]">
              <span className="text-[10px] text-[var(--app-text-muted)] block">Acertos</span>
              <strong className="font-mono text-base text-[var(--app-text)]">
                {correctCount}/{Math.max(1, totalAnswered)}
              </strong>
            </div>
            <div className="p-3 rounded-2xl bg-[var(--app-card-secondary)]">
              <span className="text-[10px] text-[var(--app-text-muted)] block">Melhor Combo</span>
              <strong className="font-mono text-base text-amber-500">{highestStreak}x</strong>
            </div>
            <div className="p-3 rounded-2xl bg-[var(--app-card-secondary)]">
              <span className="text-[10px] text-[var(--app-text-muted)] block">Bônus Estilo</span>
              <strong className="font-mono text-base text-purple-500">{cfg.scoreMultiplier}x</strong>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={() => initEngineData(selectedCourse, selectedTopic)}
              className="px-6 py-3 rounded-2xl bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Jogar Novamente
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-6 py-3 rounded-2xl border border-[var(--app-border)] text-[var(--app-text)] font-bold text-xs cursor-pointer"
            >
              Voltar à Arena
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
