import React, { useState, useEffect, useRef } from "react";
import {
  Puzzle,
  Volume2,
  VolumeX,
  Award,
  ChevronRight,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { gameAudio } from "../../audio";
import { SessionResultPayload } from "../../services/gamesService";
import { getEnrolledAcademicCourses } from "../../services/avaGameContentService";
import { fetchAcademicBrainChallenges } from "../../services/challengeIaService";
import {
  getCoherentLogicChallenges,
  markAcademicItemAsPresented,
} from "../../services/academicGameBankService";
import { AcademicTopicSelectorBar } from "../AcademicTopicSelectorBar";

interface BrainChallengeGameProps {
  userId: string;
  userName: string;
  sessionToken: string;
  initialCourse?: string;
  initialTopic?: string;
  onFinishGame: (payload: SessionResultPayload) => void;
  onExit: () => void;
}

interface LogicStage {
  id: number;
  type: "sequence" | "symbol_logic";
  title: string;
  instruction: string;
  question: string;
  options: (string | number)[];
  correctAnswer: string | number;
  explanation: string;
  referenceSource?: string;
}

export const BrainChallengeGame: React.FC<BrainChallengeGameProps> = ({
  userId,
  sessionToken,
  initialCourse,
  initialTopic,
  onFinishGame,
  onExit,
}) => {
  const enrolledCourses = getEnrolledAcademicCourses();
  const [selectedCourse, setSelectedCourse] = useState<string>(
    initialCourse ||
      enrolledCourses.find(
        (c) =>
          c.name.toLowerCase().includes("algo") ||
          c.name.toLowerCase().includes("info") ||
          c.name.toLowerCase().includes("matem")
      )?.name ||
      enrolledCourses[0]?.name ||
      "Teoria Geral da Administração II"
  );
  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic || "");

  const [stages, setStages] = useState<LogicStage[]>([]);
  const [isLoadingStages, setIsLoadingStages] = useState<boolean>(false);
  const [insufficientNotice, setInsufficientNotice] = useState<string | null>(null);

  const [currentStageIdx, setCurrentStageIdx] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<string | number | null>(null);
  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [isFinished, setIsFinished] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(gameAudio.getMuted());
  const handleSelectOptionRef = useRef<(opt: string | number) => void>(() => {});
  const handleNextStageRef = useRef<() => void>(() => {});

  const loadChallenges = async (course = selectedCourse, topic = selectedTopic) => {
    setIsLoadingStages(true);
    setInsufficientNotice(null);
    setScore(0);

    let loaded: LogicStage[] = [];
    try {
      const iaChallenges = await fetchAcademicBrainChallenges({
        userId,
        subject: course,
        topic,
        count: 4,
      });
      if (iaChallenges && iaChallenges.length > 0) {
        loaded = iaChallenges.map((r, idx) => ({
          id: idx + 1,
          type: "symbol_logic",
          title: r.title,
          instruction: r.instruction,
          question: r.question,
          options: r.options,
          correctAnswer: r.correctAnswer,
          explanation: r.explanation,
          referenceSource: r.referenceSource || `AVA IFES • ${course}`,
        }));
      }
    } catch {
      loaded = [];
    }

    if (loaded.length === 0) {
      const raw = getCoherentLogicChallenges(course, 4, topic);
      if (raw && raw.length > 0) {
        loaded = raw.map((r, idx) => ({
          id: idx + 1,
          type: "symbol_logic",
          title: r.title,
          instruction: r.instruction,
          question: r.question,
          options: r.options,
          correctAnswer: r.correctAnswer,
          explanation: r.explanation,
          referenceSource: r.referenceSource,
        }));
      }
    }

    setIsLoadingStages(false);

    if (loaded.length === 0) {
      setStages([]);
      setInsufficientNotice(
        `Ainda não há desafios analíticos suficientes para "${course}". Sincronize o AVA ou envie materiais de estudo na aba Estudar para gerar cenários coerentes.`
      );
    } else {
      setStages(loaded);
    }

    setCurrentStageIdx(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setIsFinished(false);
  };

  useEffect(() => {
    loadChallenges(selectedCourse, selectedTopic);
  }, [selectedCourse, selectedTopic]);

  const stage = stages[currentStageIdx];

  const handleSelectOption = (opt: string | number) => {
    if (!stage || isAnswered) return;
    setSelectedOption(opt);
    setIsAnswered(true);

    markAcademicItemAsPresented(userId, selectedCourse, selectedTopic, "logic", stage.question);

    if (opt === stage.correctAnswer) {
      gameAudio.playCorrect();
      setScore((prev) => prev + 100);
    } else {
      gameAudio.playWrong();
    }
  };

  const handleNextStage = () => {
    gameAudio.playClick();
    if (currentStageIdx + 1 < stages.length) {
      setCurrentStageIdx((prev) => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      setIsFinished(true);
      gameAudio.playVictory();
      onFinishGame({
        sessionToken,
        gameId: "brain_challenge",
        score,
        phasesCompleted: stages.length,
        extraNote: `Desafios analíticos de ${selectedCourse} concluídos (${score} pts)`,
      });
    }
  };

  handleSelectOptionRef.current = handleSelectOption;
  handleNextStageRef.current = handleNextStage;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["input", "textarea", "select"].includes((e.target as HTMLElement)?.tagName?.toLowerCase() || "")) {
        return;
      }
      if (isFinished || !stage) return;

      if (isAnswered) {
        if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
          e.preventDefault();
          handleNextStageRef.current();
        }
      } else {
        const key = e.key;
        let chosenIdx: number | null = null;
        if (key === "1") chosenIdx = 0;
        else if (key === "2") chosenIdx = 1;
        else if (key === "3") chosenIdx = 2;
        else if (key === "4") chosenIdx = 3;

        if (chosenIdx !== null && stage.options[chosenIdx] !== undefined) {
          e.preventDefault();
          handleSelectOptionRef.current(stage.options[chosenIdx]);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFinished, isAnswered, stage]);

  return (
    <div className="w-full max-w-2xl mx-auto bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl shadow-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--app-border)] bg-[var(--app-card-secondary)]/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center font-bold">
            <Puzzle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-[var(--app-text)] leading-tight">Brain Challenge • AVA IFES</h3>
            <span className="text-xs text-[var(--app-text-muted)]">Raciocínio dedutivo curricular de {selectedCourse}</span>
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
          onSubjectChange={(s) => {
            setSelectedCourse(s);
            setSelectedTopic("");
          }}
          selectedTopic={selectedTopic}
          onTopicChange={setSelectedTopic}
          compact={true}
        />
      </div>

      {/* Progresso das Fases */}
      <div className="px-6 py-3 border-b border-[var(--app-border)] bg-[var(--app-bg)]/40 flex items-center justify-between text-xs">
        <span className="font-bold text-[var(--app-text)]">
          {stages.length > 0 ? `Fase ${currentStageIdx + 1} de ${stages.length}` : "Aguardando conteúdo"}
        </span>
        <span className="font-mono font-black text-emerald-500">Pontuação: {score}</span>
      </div>

      {isLoadingStages && (
        <div className="p-8 text-center text-xs text-[var(--app-text-muted)] flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <span>Interpretando casos analíticos de {selectedCourse}...</span>
        </div>
      )}

      {insufficientNotice && !isLoadingStages && (
        <div className="p-8 text-center">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300 max-w-md mx-auto flex items-start gap-2.5 text-left">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{insufficientNotice}</span>
          </div>
        </div>
      )}

      {!isLoadingStages && !insufficientNotice && !isFinished && stage && (
        <div className="p-6 sm:p-8 space-y-6 flex-1 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 font-bold">
                  {stage.title}
                </span>
                {stage.referenceSource && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    {stage.referenceSource}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--app-text-muted)] mt-1">{stage.instruction}</p>
            </div>

            <div className="p-5 rounded-2xl bg-[var(--app-card-secondary)]/50 border border-[var(--app-border)] text-center">
              <h4 className="text-base sm:text-lg font-black text-[var(--app-text)] leading-relaxed">
                {stage.question}
              </h4>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {stage.options.map((opt, idx) => {
              let btnClass =
                "bg-[var(--app-card-secondary)] border-[var(--app-border)] hover:border-emerald-500 text-[var(--app-text)]";
              if (isAnswered) {
                if (opt === stage.correctAnswer) {
                  btnClass = "bg-emerald-500/20 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold";
                } else if (opt === selectedOption) {
                  btnClass = "bg-red-500/20 border-red-500 text-red-600 dark:text-red-400";
                } else {
                  btnClass = "opacity-40 border-[var(--app-border)] text-[var(--app-text-muted)]";
                }
              }

              return (
                <button
                  key={idx}
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(opt)}
                  className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold text-center transition cursor-pointer ${btnClass}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <div className="p-4 rounded-2xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] space-y-3 animate-fade-in">
              <p className="text-xs text-[var(--app-text-muted)]">
                <strong className="text-[var(--app-text)]">Lógica da resposta: </strong>
                {stage.explanation}
              </p>
              <button
                onClick={handleNextStage}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs tracking-wide cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>{currentStageIdx + 1 < stages.length ? "Próximo Desafio" : "Ver Resultados"}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {isFinished && (
        <div className="p-6 sm:p-8 space-y-6 text-center">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center mx-auto shadow-inner">
            <Award className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h4 className="text-2xl font-black text-[var(--app-text)]">Bateria Analítica Concluída!</h4>
            <p className="text-xs sm:text-sm text-[var(--app-text-muted)]">
              Você concluiu os desafios dedutivos de <strong>{selectedCourse}</strong>.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] max-w-xs mx-auto">
            <span className="text-xs text-[var(--app-text-muted)] uppercase block">Pontos Totais</span>
            <span className="text-2xl font-black font-mono text-emerald-500">{score}</span>
          </div>

          <div className="flex justify-center gap-3">
            <button
              onClick={() => {
                setScore(0);
                loadChallenges(selectedCourse, selectedTopic);
              }}
              className="px-4 py-2.5 rounded-xl border border-[var(--app-border)] text-xs font-bold text-[var(--app-text)] cursor-pointer"
            >
              Jogar Novamente
            </button>
            <button
              onClick={onExit}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              Voltar ao Hub
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
