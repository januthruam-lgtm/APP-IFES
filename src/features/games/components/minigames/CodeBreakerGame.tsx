import React, { useState, useEffect, useRef } from "react";
import {
  KeyRound,
  Volume2,
  VolumeX,
  Delete,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  XCircle,
  LockOpen,
  AlertTriangle,
} from "lucide-react";
import { gameAudio } from "../../audio";
import { SessionResultPayload } from "../../services/gamesService";
import { AcademicTopicSelectorBar } from "../AcademicTopicSelectorBar";
import { getEnrolledAcademicCourses } from "../../services/avaGameContentService";
import {
  getCoherentQuizQuestions,
  markAcademicItemAsPresented,
} from "../../services/academicGameBankService";
import {
  getInterpretedSubjectPack,
  CipherChallengeItem,
} from "../../services/curriculumStore";

interface CodeBreakerGameProps {
  userId: string;
  userName: string;
  sessionToken: string;
  initialCourse?: string;
  initialTopic?: string;
  onFinishGame: (payload: SessionResultPayload) => void;
  onExit: () => void;
}

interface GuessRow {
  digits: number[];
  exactMatches: number;
  partialMatches: number;
}

export const CodeBreakerGame: React.FC<CodeBreakerGameProps> = ({
  userId,
  sessionToken,
  initialCourse,
  initialTopic,
  onFinishGame,
  onExit,
}) => {
  const enrolledCourses = getEnrolledAcademicCourses();
  const [selectedCourse, setSelectedCourse] = useState<string>(
    initialCourse || enrolledCourses[0]?.name || "Informática Aplicada à Gestão"
  );
  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic || "");

  const [secretCode, setSecretCode] = useState<number[]>([]);
  const [guesses, setGuesses] = useState<GuessRow[]>([]);
  const [currentInput, setCurrentInput] = useState<number[]>([]);
  const [eliminatedDigits, setEliminatedDigits] = useState<number[]>([]);
  const [isWon, setIsWon] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(gameAudio.getMuted());

  // Checkpoints curriculares que desbloqueiam pistas da senha
  const [checkpoints, setCheckpoints] = useState<CipherChallengeItem[]>([]);
  const [checkpointIdx, setCheckpointIdx] = useState<number>(0);
  const [checkpointSelectedOpt, setCheckpointSelectedOpt] = useState<number | null>(null);
  const [unlockedClues, setUnlockedClues] = useState<string[]>([]);
  const [checkpointFeedback, setCheckpointFeedback] = useState<string | null>(null);
  const [bonusAcademicPoints, setBonusAcademicPoints] = useState<number>(0);
  const [insufficientNotice, setInsufficientNotice] = useState<string | null>(null);
  const handleSubmitGuessRef = useRef<() => void>(() => {});
  const handleBackspaceRef = useRef<() => void>(() => {});
  const handlePressDigitRef = useRef<(d: number) => void>(() => {});

  const MAX_ATTEMPTS = 8;
  const CODE_LENGTH = 4;

  const loadSubjectCheckpoints = (course: string, topic: string): CipherChallengeItem[] => {
    const pack = getInterpretedSubjectPack(course);
    if (pack?.insufficientContent) {
      return [];
    }

    if (topic) {
      const filteredQ = getCoherentQuizQuestions(course, topic, 4, userId).questions;
      if (filteredQ.length > 0) {
        return filteredQ.map((q) => ({
          id: q.id,
          topicName: q.topicName,
          prompt: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        }));
      }
    }

    if (pack?.simulationPack?.cipherChallenges && pack.simulationPack.cipherChallenges.length > 0) {
      return pack.simulationPack.cipherChallenges;
    }

    const fallbackQ = getCoherentQuizQuestions(course, topic, 4, userId).questions;
    return fallbackQ.map((q) => ({
      id: q.id,
      topicName: q.topicName,
      prompt: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    }));
  };

  const initGame = (course = selectedCourse, topic = selectedTopic) => {
    const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
    const code = digits.slice(0, CODE_LENGTH);
    setSecretCode(code);
    setGuesses([]);
    setCurrentInput([]);
    setEliminatedDigits([]);
    setIsWon(false);
    setIsGameOver(false);

    const cp = loadSubjectCheckpoints(course, topic);
    setCheckpoints(cp);
    setCheckpointIdx(0);
    setCheckpointSelectedOpt(null);
    setUnlockedClues([]);
    setCheckpointFeedback(null);
    setBonusAcademicPoints(0);

    const pack = getInterpretedSubjectPack(course);
    if (pack?.insufficientContent && cp.length === 0) {
      setInsufficientNotice(
        `A matéria "${course}" ainda não possui conteúdo do AVA ou materiais enviados para checkpoints. Sincronize o AVA ou envie materiais na aba Estudar.`
      );
    } else {
      setInsufficientNotice(null);
    }
  };

  useEffect(() => {
    initGame(selectedCourse, selectedTopic);
  }, [selectedCourse, selectedTopic]);

  useEffect(() => {
    const onInterpreted = () => {
      const cp = loadSubjectCheckpoints(selectedCourse, selectedTopic);
      if (cp.length > 0 && checkpoints.length === 0) {
        setCheckpoints(cp);
        setInsufficientNotice(null);
      }
    };
    window.addEventListener("brain_studio:curriculum_interpreted", onInterpreted);
    return () => window.removeEventListener("brain_studio:curriculum_interpreted", onInterpreted);
  }, [selectedCourse, selectedTopic, checkpoints.length]);

  const currentCheckpoint = checkpoints[checkpointIdx];

  const handleAnswerCheckpoint = (optIdx: number) => {
    if (!currentCheckpoint || checkpointSelectedOpt !== null || isWon || isGameOver) return;
    setCheckpointSelectedOpt(optIdx);
    const isCorrect = optIdx === currentCheckpoint.correctIndex;

    markAcademicItemAsPresented(
      userId,
      selectedCourse,
      currentCheckpoint.topicName || selectedTopic,
      "code_breaker",
      currentCheckpoint.prompt
    );

    if (isCorrect) {
      gameAudio.playCorrect();
      const posToReveal = unlockedClues.length % CODE_LENGTH;
      const revealedDigit = secretCode[posToReveal];
      const clueText = `Posição ${posToReveal + 1} = ${revealedDigit}`;
      setUnlockedClues((prev) => (prev.includes(clueText) ? prev : [...prev, clueText]));
      setBonusAcademicPoints((prev) => prev + 40);
      setCheckpointFeedback(`Correto! Pista desbloqueada: ${clueText}. ${currentCheckpoint.explanation}`);
    } else {
      gameAudio.playWrong();
      setCheckpointFeedback(`Incorreto. Fundamentação: ${currentCheckpoint.explanation}`);
    }
  };

  const handleNextCheckpoint = () => {
    if (checkpointIdx + 1 < checkpoints.length) {
      setCheckpointIdx((prev) => prev + 1);
      setCheckpointSelectedOpt(null);
      setCheckpointFeedback(null);
    }
  };

  const handlePressDigit = (d: number) => {
    if (isWon || isGameOver) return;
    if (currentInput.length < CODE_LENGTH && !currentInput.includes(d)) {
      gameAudio.playClick();
      setCurrentInput((prev) => [...prev, d]);
    }
  };

  const handleBackspace = () => {
    if (currentInput.length > 0) {
      gameAudio.playClick();
      setCurrentInput((prev) => prev.slice(0, -1));
    }
  };

  const handleToggleEliminated = (d: number) => {
    gameAudio.playClick();
    setEliminatedDigits((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["input", "textarea", "select"].includes((e.target as HTMLElement)?.tagName?.toLowerCase() || "")) {
        return;
      }
      if (isWon || isGameOver) return;

      if (e.key === "Enter") {
        e.preventDefault();
        handleSubmitGuessRef.current();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspaceRef.current();
      } else if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handlePressDigitRef.current(parseInt(e.key, 10));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isWon, isGameOver]);

  const handleSubmitGuess = () => {
    if (currentInput.length !== CODE_LENGTH) return;

    let exact = 0;
    let partial = 0;

    currentInput.forEach((d, idx) => {
      if (secretCode[idx] === d) {
        exact++;
      } else if (secretCode.includes(d)) {
        partial++;
      }
    });

    const newRow: GuessRow = {
      digits: [...currentInput],
      exactMatches: exact,
      partialMatches: partial,
    };

    const nextGuesses = [...guesses, newRow];
    setGuesses(nextGuesses);
    setCurrentInput([]);

    if (exact === CODE_LENGTH) {
      gameAudio.playVictory();
      setIsWon(true);
      const score = Math.max(100, 300 - (nextGuesses.length - 1) * 30 + bonusAcademicPoints);
      onFinishGame({
        sessionToken,
        gameId: "code_breaker",
        score,
        movesCount: nextGuesses.length,
        extraNote: `Código de ${selectedCourse} quebrado em ${nextGuesses.length} tentativas!`,
      });
    } else if (nextGuesses.length >= MAX_ATTEMPTS) {
      gameAudio.playWrong();
      setIsGameOver(true);
      onFinishGame({
        sessionToken,
        gameId: "code_breaker",
        score: 30 + bonusAcademicPoints,
        movesCount: MAX_ATTEMPTS,
        extraNote: `Tentativa em ${selectedCourse} encerrada (${secretCode.join("")})`,
      });
    } else {
      if (exact > 0) gameAudio.playCorrect();
      else gameAudio.playCardFlip();
    }
  };

  handleSubmitGuessRef.current = handleSubmitGuess;
  handleBackspaceRef.current = handleBackspace;
  handlePressDigitRef.current = handlePressDigit;

  return (
    <div className="w-full max-w-3xl mx-auto bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl shadow-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--app-border)] bg-[var(--app-card-secondary)]/50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-500 flex items-center justify-center font-bold">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-[var(--app-text)] leading-tight">Code Breaker • AVA IFES</h3>
            <span className="text-xs text-[var(--app-text-muted)]">
              Decodificação com checkpoints de {selectedCourse}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const muted = gameAudio.toggleMute();
              setIsAudioMuted(muted);
            }}
            className="p-2 rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-border)]/50 transition cursor-pointer"
          >
            {isAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onExit}
            className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-[var(--app-border)] hover:bg-[var(--app-card-secondary)] text-[var(--app-text-muted)] hover:text-[var(--app-text)] transition cursor-pointer"
          >
            Sair
          </button>
        </div>
      </div>

      {/* Seletor Curricular AVA IFES */}
      <div className="p-3 border-b border-[var(--app-border)] bg-[var(--app-bg)]/60">
        <AcademicTopicSelectorBar
          selectedSubject={selectedCourse}
          onSubjectChange={(subj) => {
            setSelectedCourse(subj);
            setSelectedTopic("");
          }}
          selectedTopic={selectedTopic}
          onTopicChange={setSelectedTopic}
          compact={true}
        />
      </div>

      {/* Regras e Tentativas Restantes */}
      <div className="px-6 py-2.5 border-b border-[var(--app-border)] bg-[var(--app-bg)]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-emerald-500 font-bold">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Posição Exata
          </span>
          <span className="flex items-center gap-1 text-amber-500 font-bold">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Dígito Correto (Posição Incorreta)
          </span>
        </div>
        <span className="font-mono font-bold text-[var(--app-text)]">
          {guesses.length} / {MAX_ATTEMPTS} tentativas
        </span>
      </div>

      <div className="p-5 sm:p-7 flex-1 space-y-6">
        {insufficientNotice && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{insufficientNotice}</span>
          </div>
        )}

        {/* Checkpoint Acadêmico para Desbloquear Pistas da Senha */}
        {currentCheckpoint && !isWon && !isGameOver && (
          <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/25 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-black text-indigo-600 dark:text-indigo-400">
                <LockOpen className="w-4 h-4" />
                <span>Checkpoint de Decodificação ({checkpointIdx + 1}/{checkpoints.length}) • {currentCheckpoint.topicName}</span>
              </div>
              {unlockedClues.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {unlockedClues.map((clue) => (
                    <span
                      key={clue}
                      className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-mono text-[10px] font-bold"
                    >
                      {clue}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <p className="text-xs sm:text-sm font-bold text-[var(--app-text)]">{currentCheckpoint.prompt}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {currentCheckpoint.options.map((opt, idx) => {
                const isRevealed = checkpointSelectedOpt !== null;
                let cls = "bg-[var(--app-card)] border-[var(--app-border)] hover:border-indigo-500 text-[var(--app-text)]";
                if (isRevealed) {
                  if (idx === currentCheckpoint.correctIndex) {
                    cls = "bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold";
                  } else if (idx === checkpointSelectedOpt) {
                    cls = "bg-red-500/15 border-red-500 text-red-600 dark:text-red-400";
                  } else {
                    cls = "opacity-45 border-[var(--app-border)] text-[var(--app-text-muted)]";
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isRevealed}
                    onClick={() => handleAnswerCheckpoint(idx)}
                    className={`p-2.5 rounded-xl border text-left text-xs transition cursor-pointer flex items-center justify-between gap-2 ${cls}`}
                  >
                    <span>{opt}</span>
                    {isRevealed && idx === currentCheckpoint.correctIndex && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    {isRevealed && idx === checkpointSelectedOpt && idx !== currentCheckpoint.correctIndex && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {checkpointFeedback && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1 text-[11px] text-[var(--app-text-muted)]">
                <div className="flex items-start gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                  <span>{checkpointFeedback}</span>
                </div>
                {checkpointIdx + 1 < checkpoints.length && (
                  <button
                    type="button"
                    onClick={handleNextCheckpoint}
                    className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                  >
                    Próxima Pista
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Histórico de Palpites */}
        <div className="space-y-2 max-w-md mx-auto">
          {Array.from({ length: MAX_ATTEMPTS }).map((_, rowIdx) => {
            const guess = guesses[rowIdx];
            const isCurrentRow = rowIdx === guesses.length;

            return (
              <div
                key={rowIdx}
                className={`flex items-center justify-between p-2 rounded-2xl border transition ${
                  isCurrentRow
                    ? "bg-indigo-500/10 border-indigo-500/40"
                    : guess
                    ? "bg-[var(--app-card-secondary)]/50 border-[var(--app-border)]"
                    : "opacity-30 border-dashed border-[var(--app-border)]"
                }`}
              >
                <span className="text-[10px] font-mono font-bold text-[var(--app-text-muted)] w-6 text-center">
                  #{rowIdx + 1}
                </span>

                <div className="flex items-center gap-2">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const digit = guess ? guess.digits[slotIdx] : isCurrentRow ? currentInput[slotIdx] : null;

                    return (
                      <div
                        key={slotIdx}
                        className={`w-9 h-10 rounded-xl border flex items-center justify-center font-mono font-black text-sm ${
                          digit !== undefined && digit !== null
                            ? "bg-[var(--app-card)] border-indigo-500/50 text-[var(--app-text)] shadow-xs"
                            : "bg-[var(--app-bg)]/40 border-[var(--app-border)] text-transparent"
                        }`}
                      >
                        {digit !== undefined && digit !== null ? digit : "•"}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 w-24 justify-end">
                  {guess ? (
                    <>
                      {Array.from({ length: guess.exactMatches }).map((_, i) => (
                        <div key={`ex_${i}`} className="w-3.5 h-3.5 rounded-full bg-emerald-500 shadow-xs" title="Exato" />
                      ))}
                      {Array.from({ length: guess.partialMatches }).map((_, i) => (
                        <div key={`par_${i}`} className="w-3.5 h-3.5 rounded-full bg-amber-500 shadow-xs" title="Parcial" />
                      ))}
                      {Array.from({ length: CODE_LENGTH - guess.exactMatches - guess.partialMatches }).map((_, i) => (
                        <div key={`emp_${i}`} className="w-3.5 h-3.5 rounded-full bg-[var(--app-border)]" />
                      ))}
                    </>
                  ) : (
                    <span className="text-[10px] text-[var(--app-text-muted)] font-mono">---</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Teclado Numérico */}
        {!isWon && !isGameOver && (
          <div className="max-w-md mx-auto space-y-3 pt-2">
            <div className="flex items-center justify-between text-[11px] text-[var(--app-text-muted)]">
              <span>Selecione 4 dígitos diferentes:</span>
              <span className="text-[10px] italic">Botão direito para riscar dígito</span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
                const isEliminated = eliminatedDigits.includes(digit);
                const isSelected = currentInput.includes(digit);

                return (
                  <button
                    key={digit}
                    onClick={() => handlePressDigit(digit)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      handleToggleEliminated(digit);
                    }}
                    className={`py-3 rounded-xl font-mono font-black text-sm border transition cursor-pointer select-none active:scale-95 ${
                      isSelected
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                        : isEliminated
                        ? "bg-[var(--app-card-secondary)] text-[var(--app-text-muted)] opacity-35 line-through border-[var(--app-border)]"
                        : "bg-[var(--app-card-secondary)] border-[var(--app-border)] hover:border-indigo-500 text-[var(--app-text)]"
                    }`}
                  >
                    {digit}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={handleBackspace}
                disabled={currentInput.length === 0}
                className="flex-1 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-secondary)] hover:bg-[var(--app-border)]/50 text-[var(--app-text)] font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Delete className="w-4 h-4" />
                <span>Apagar</span>
              </button>
              <button
                onClick={handleSubmitGuess}
                disabled={currentInput.length !== CODE_LENGTH}
                className={`flex-1 py-2.5 rounded-xl font-bold text-xs tracking-wide transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  currentInput.length === CODE_LENGTH
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                    : "bg-[var(--app-card-secondary)] text-[var(--app-text-muted)] border border-[var(--app-border)] opacity-50 cursor-not-allowed"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Testar Código</span>
              </button>
            </div>
          </div>
        )}

        {(isWon || isGameOver) && (
          <div className="p-5 rounded-2xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-center space-y-3 max-w-md mx-auto animate-fade-in">
            <h4 className="text-xl font-black text-[var(--app-text)]">
              {isWon ? "Código Decifrado com Sucesso!" : "Tentativas Esgotadas!"}
            </h4>
            <p className="text-xs text-[var(--app-text-muted)]">
              O código secreto era <strong className="font-mono text-indigo-500 text-sm tracking-widest">{secretCode.join("")}</strong>.
              Bônus acadêmico acumulado: <strong>+{bonusAcademicPoints} pts</strong>.
            </p>

            <div className="flex justify-center gap-3 pt-1">
              <button
                onClick={() => initGame(selectedCourse, selectedTopic)}
                className="px-4 py-2 rounded-xl border border-[var(--app-border)] text-xs font-bold text-[var(--app-text)] cursor-pointer"
              >
                Jogar Novamente
              </button>
              <button
                onClick={onExit}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Voltar à Central
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
