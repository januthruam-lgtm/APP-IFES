import React, { useState, useEffect } from "react";
import {
  Leaf,
  DollarSign,
  Zap,
  Heart,
  Volume2,
  VolumeX,
  Award,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { gameAudio } from "../../audio";
import { SessionResultPayload } from "../../services/gamesService";
import { markAcademicItemAsPresented } from "../../services/academicGameBankService";
import { getEnrolledAcademicCourses } from "../../services/avaGameContentService";
import { AcademicTopicSelectorBar } from "../AcademicTopicSelectorBar";
import {
  getInterpretedSubjectPack,
  EcoScenarioData,
  EcoProjectChoice,
  EcoCrisisEvent,
} from "../../services/curriculumStore";
import {
  collectAllMaterialsForCourse,
  synthesizeDeterministicSubjectPack,
} from "../../services/curriculumPipelineService";

interface EcoChallengeGameProps {
  userId: string;
  userName: string;
  sessionToken: string;
  initialCourse?: string;
  initialTopic?: string;
  onFinishGame: (payload: SessionResultPayload) => void;
  onExit: () => void;
}

interface SimulationIndicators {
  orcamento: number;
  ecoScore: number;
  revScore: number;
  satisfacao: number;
}

export const EcoChallengeGame: React.FC<EcoChallengeGameProps> = ({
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
      enrolledCourses.find((c) => c.name.toLowerCase().includes("log") || c.name.toLowerCase().includes("biol"))?.name ||
      enrolledCourses[0]?.name ||
      "Gestão da Produção, Logística e Serviços"
  );
  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic || "");

  const [scenario, setScenario] = useState<EcoScenarioData | null>(null);
  const [insufficientNotice, setInsufficientNotice] = useState<string | null>(null);

  const [currentCycle, setCurrentCycle] = useState<number>(1);
  const TOTAL_CYCLES = 6;

  const [indicators, setIndicators] = useState<SimulationIndicators>({
    orcamento: 6000,
    ecoScore: 40,
    revScore: 40,
    satisfacao: 50,
  });

  const [cycleProjects, setCycleProjects] = useState<EcoProjectChoice[]>([]);
  const [selectedProjectsThisCycle, setSelectedProjectsThisCycle] = useState<string[]>([]);
  const [currentCrisis, setCurrentCrisis] = useState<EcoCrisisEvent | null>(null);
  const [crisisResolvedFeedback, setCrisisResolvedFeedback] = useState<string | null>(null);
  const [isFinished, setIsFinished] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(gameAudio.getMuted());

  const loadScenarioForCourse = (courseName: string) => {
    let pack = getInterpretedSubjectPack(courseName);
    if (!pack) {
      const courseObj = enrolledCourses.find((c) => c.name === courseName) || {
        id: `course_${courseName.toLowerCase().replace(/\s+/g, "_")}`,
        name: courseName,
        shortname: courseName.slice(0, 18),
        code: "",
        professor: "",
        campus: "IFES",
        progressPercent: 0,
      };
      const collected = collectAllMaterialsForCourse(courseObj);
      pack = synthesizeDeterministicSubjectPack(courseObj, collected, null);
    }

    if (pack.insufficientContent || !pack.simulationPack?.ecoScenario?.projects?.length) {
      setScenario(null);
      setInsufficientNotice(
        `Ainda não há conteúdo suficiente sincronizado ou enviado para "${courseName}" para montar projetos temáticos. Sincronize o AVA ou envie materiais na aba Estudar.`
      );
      return;
    }

    setInsufficientNotice(null);
    setScenario(pack.simulationPack.ecoScenario);
    setCurrentCycle(1);
    setIndicators({
      orcamento: 6000,
      ecoScore: 40,
      revScore: 40,
      satisfacao: 50,
    });
    setIsFinished(false);
    setSelectedProjectsThisCycle([]);
    setCrisisResolvedFeedback(null);
  };

  useEffect(() => {
    loadScenarioForCourse(selectedCourse);
  }, [selectedCourse]);

  useEffect(() => {
    const onInterpreted = () => loadScenarioForCourse(selectedCourse);
    window.addEventListener("brain_studio:curriculum_interpreted", onInterpreted);
    return () => window.removeEventListener("brain_studio:curriculum_interpreted", onInterpreted);
  }, [selectedCourse]);

  useEffect(() => {
    if (!scenario) return;
    const pool = [...scenario.projects];
    if (selectedTopic) {
      pool.sort((a, b) => {
        const aMatch = a.topicTag.toLowerCase().includes(selectedTopic.toLowerCase()) ? -1 : 1;
        const bMatch = b.topicTag.toLowerCase().includes(selectedTopic.toLowerCase()) ? -1 : 1;
        return aMatch - bMatch;
      });
    }
    let rotatedPool = pool;
    if (pool.length > 3) {
      const offset = ((currentCycle - 1) * 2) % pool.length;
      rotatedPool = [...pool.slice(offset), ...pool.slice(0, offset)];
    }
    setCycleProjects(rotatedPool.slice(0, 3));
    setSelectedProjectsThisCycle([]);
    setCrisisResolvedFeedback(null);

    if (scenario.crises.length > 0 && currentCycle % 2 === 0) {
      const crisis = scenario.crises[(currentCycle / 2 - 1) % scenario.crises.length];
      setCurrentCrisis(crisis);
    } else {
      setCurrentCrisis(null);
    }
  }, [currentCycle, scenario, selectedTopic]);

  const handleToggleProject = (proj: EcoProjectChoice) => {
    gameAudio.playClick();
    if (selectedProjectsThisCycle.includes(proj.id)) {
      setSelectedProjectsThisCycle((prev) => prev.filter((id) => id !== proj.id));
    } else {
      if (selectedProjectsThisCycle.length >= 2) return;
      if (indicators.orcamento < proj.cost) return;
      setSelectedProjectsThisCycle((prev) => [...prev, proj.id]);
    }
  };

  const handleResolveCrisisOption = (opt: EcoCrisisEvent["options"][number]) => {
    if (crisisResolvedFeedback) return;
    const minCost = currentCrisis ? Math.min(...currentCrisis.options.map((o) => o.cost)) : 0;
    if (opt.cost > indicators.orcamento && indicators.orcamento >= minCost) return;
    gameAudio.playClick();
    setIndicators((prev) => ({
      orcamento: Math.max(0, prev.orcamento - opt.cost),
      ecoScore: Math.min(100, Math.max(0, prev.ecoScore + opt.ecoImpact)),
      revScore: Math.min(100, Math.max(0, prev.revScore + Math.round(opt.revImpact / 50))),
      satisfacao: Math.min(100, Math.max(0, prev.satisfacao + opt.satImpact)),
    }));
    setCrisisResolvedFeedback(opt.feedback);
  };

  const isCrisisPending = Boolean(currentCrisis && !crisisResolvedFeedback);

  const handleAdvanceCycle = () => {
    if (isCrisisPending) return;
    gameAudio.playVictory();

    let deltaBudget = 1600;
    let deltaEco = 0;
    let deltaRev = 0;
    let deltaSat = 0;

    cycleProjects.forEach((proj) => {
      if (selectedProjectsThisCycle.includes(proj.id)) {
        deltaBudget -= proj.cost;
        deltaEco += proj.ecoGain;
        deltaRev += Math.min(25, Math.max(5, Math.round(proj.revGain / 120)));
        deltaSat += proj.satisfactionGain;
      }
    });

    const nextIndicators: SimulationIndicators = {
      orcamento: Math.max(0, indicators.orcamento + deltaBudget),
      ecoScore: Math.min(100, Math.max(0, indicators.ecoScore + deltaEco)),
      revScore: Math.min(100, Math.max(0, indicators.revScore + deltaRev)),
      satisfacao: Math.min(100, Math.max(0, indicators.satisfacao + deltaSat)),
    };

    setIndicators(nextIndicators);

    if (selectedProjectsThisCycle.length > 0) {
      markAcademicItemAsPresented(
        userId,
        selectedCourse,
        selectedTopic || cycleProjects[0]?.topicTag || selectedCourse,
        "eco_project",
        `Ciclo ${currentCycle}: ${selectedProjectsThisCycle.join(", ")}`
      );
    }

    if (currentCycle >= TOTAL_CYCLES) {
      setIsFinished(true);
      const avg = (nextIndicators.ecoScore + nextIndicators.revScore + nextIndicators.satisfacao) / 3;
      const finalScore = Math.round(avg * 6 + nextIndicators.orcamento / 80);

      onFinishGame({
        sessionToken,
        gameId: "eco_challenge",
        score: finalScore,
        accuracyPercent: Math.round(avg),
        extraNote: `Simulação ${selectedCourse} concluída! Média: ${Math.round(avg)}%`,
      });
    } else {
      setCurrentCycle((prev) => prev + 1);
    }
  };

  const getIndicatorColor = (val: number) => {
    if (val >= 70) return "text-emerald-500 bg-emerald-500/10 border-emerald-500/30";
    if (val >= 40) return "text-amber-500 bg-amber-500/10 border-amber-500/30";
    return "text-red-500 bg-red-500/10 border-red-500/30";
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl shadow-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--app-border)] bg-[var(--app-card-secondary)]/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-teal-500/15 border border-teal-500/30 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-base text-[var(--app-text)] leading-tight">
                {scenario?.themeTitle || "Eco Challenge • AVA IFES"}
              </h3>
            </div>
            <span className="text-xs text-[var(--app-text-muted)]">
              {scenario?.subtitle || `Decisões estratégicas conectadas a ${selectedCourse}`}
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
      <div className="p-3 sm:p-4 border-b border-[var(--app-border)] bg-[var(--app-bg)]/60">
        <AcademicTopicSelectorBar
          selectedSubject={selectedCourse}
          onSubjectChange={(subj) => {
            setSelectedCourse(subj);
            setSelectedTopic("");
          }}
          selectedTopic={selectedTopic}
          onTopicChange={setSelectedTopic}
          compact
        />
      </div>

      {insufficientNotice || !scenario ? (
        <div className="p-8 text-center">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300 max-w-lg mx-auto flex items-start gap-2.5 text-left">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{insufficientNotice}</span>
          </div>
        </div>
      ) : (
        <>
          {/* Painel de Indicadores Dinâmicos */}
          <div className="px-6 py-3 border-b border-[var(--app-border)] bg-[var(--app-bg)]/50 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)]">
              <div className="flex items-center gap-1.5 text-[var(--app-text-muted)] text-[11px]">
                <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                <span>Orçamento</span>
              </div>
              <span className="font-mono font-black text-xs text-[var(--app-text)] block mt-0.5">
                R$ {indicators.orcamento.toLocaleString()}
              </span>
            </div>

            <div className={`p-2.5 rounded-xl border ${getIndicatorColor(indicators.ecoScore)}`}>
              <div className="flex items-center gap-1.5 text-[11px]">
                <Leaf className="w-3.5 h-3.5" />
                <span className="truncate">{scenario.ecoMetricLabel}</span>
              </div>
              <span className="font-mono font-black text-xs block mt-0.5">{indicators.ecoScore}%</span>
            </div>

            <div className={`p-2.5 rounded-xl border ${getIndicatorColor(indicators.revScore)}`}>
              <div className="flex items-center gap-1.5 text-[11px]">
                <Zap className="w-3.5 h-3.5" />
                <span className="truncate">{scenario.revMetricLabel}</span>
              </div>
              <span className="font-mono font-black text-xs block mt-0.5">{indicators.revScore}%</span>
            </div>

            <div className={`p-2.5 rounded-xl border ${getIndicatorColor(indicators.satisfacao)}`}>
              <div className="flex items-center gap-1.5 text-[11px]">
                <Heart className="w-3.5 h-3.5" />
                <span>Satisfação</span>
              </div>
              <span className="font-mono font-black text-xs block mt-0.5">{indicators.satisfacao}%</span>
            </div>
          </div>

          {!isFinished ? (
            <div className="p-6 sm:p-8 space-y-6 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-lg font-black text-[var(--app-text)]">
                    Ciclo {currentCycle} de {TOTAL_CYCLES} • {selectedCourse}
                  </h4>
                  <p className="text-xs text-[var(--app-text-muted)]">
                    Selecione até 2 iniciativas alinhadas aos tópicos estudados para executar neste ciclo.
                  </p>
                </div>
              </div>

              {currentCrisis && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h5 className="font-bold text-xs sm:text-sm text-[var(--app-text)]">{currentCrisis.title}</h5>
                      <p className="text-xs text-[var(--app-text-muted)]">{currentCrisis.description}</p>
                    </div>
                  </div>
                  {!crisisResolvedFeedback ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {currentCrisis.options.map((opt, idx) => {
                        const minCost = Math.min(...currentCrisis.options.map((o) => o.cost));
                        const disabledByBudget = opt.cost > indicators.orcamento && indicators.orcamento >= minCost;
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={disabledByBudget}
                            onClick={() => handleResolveCrisisOption(opt)}
                            className="p-2.5 rounded-xl bg-[var(--app-card)] border border-[var(--app-border)] hover:border-amber-500 disabled:opacity-45 disabled:cursor-not-allowed text-left text-xs font-semibold text-[var(--app-text)] cursor-pointer transition"
                          >
                            {opt.label} {opt.cost > 0 ? `(R$ ${opt.cost})` : "(Sem custo)"}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-[var(--app-card)] border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{crisisResolvedFeedback}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {cycleProjects.map((proj) => {
                  const isSelected = selectedProjectsThisCycle.includes(proj.id);
                  const canAfford = indicators.orcamento >= proj.cost;

                  return (
                    <div
                      key={proj.id}
                      onClick={() => canAfford && handleToggleProject(proj)}
                      className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-3 ${
                        isSelected
                          ? "bg-teal-500/10 border-teal-500 shadow-md ring-2 ring-teal-500/20"
                          : canAfford
                          ? "bg-[var(--app-card-secondary)]/50 border-[var(--app-border)] hover:border-teal-500/50"
                          : "opacity-40 bg-[var(--app-card-secondary)]/30 border-[var(--app-border)] cursor-not-allowed"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-[var(--app-card)] border border-[var(--app-border)] text-[var(--app-text-muted)] truncate">
                            {proj.topicTag}
                          </span>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />}
                        </div>
                        <h5 className="font-bold text-sm text-[var(--app-text)] leading-snug">{proj.name}</h5>
                        <p className="text-xs text-[var(--app-text-muted)] line-clamp-3">{proj.description}</p>
                      </div>

                      <div className="pt-2 border-t border-[var(--app-border)]/50 space-y-1 text-[11px] font-mono">
                        <div className="flex justify-between text-[var(--app-text)]">
                          <span>Investimento:</span>
                          <strong className="text-red-500">-R$ {proj.cost.toLocaleString()}</strong>
                        </div>
                        <div className="flex flex-wrap gap-2 text-[10px] text-teal-600 dark:text-teal-400 font-bold">
                          <span>+{proj.ecoGain} {scenario.ecoMetricLabel}</span>
                          <span>+{proj.satisfactionGain} Satisfação</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <span className="text-xs text-[var(--app-text-muted)]">
                  {isCrisisPending ? (
                    <span className="text-amber-500 font-semibold">Resolva a ocorrência acima antes de avançar o ciclo.</span>
                  ) : (
                    <>
                      Iniciativas selecionadas: <strong>{selectedProjectsThisCycle.length}/2</strong>
                    </>
                  )}
                </span>
                <button
                  onClick={handleAdvanceCycle}
                  disabled={isCrisisPending}
                  className="px-6 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs shadow-md transition flex items-center gap-2 cursor-pointer"
                >
                  <span>{currentCycle < TOTAL_CYCLES ? "Concluir Ciclo & Avançar" : "Finalizar Simulação"}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 sm:p-8 space-y-6 text-center">
              <div className="w-16 h-16 rounded-3xl bg-teal-500/15 border border-teal-500/30 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto shadow-inner">
                <Award className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <h4 className="text-2xl font-black text-[var(--app-text)]">Simulação Concluída!</h4>
                <p className="text-xs sm:text-sm text-[var(--app-text-muted)]">
                  Você concluiu os {TOTAL_CYCLES} ciclos estratégicos em <strong>{selectedCourse}</strong>.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
                <div className="p-3 rounded-xl bg-[var(--app-card-secondary)] border border-[var(--app-border)]">
                  <span className="text-[10px] text-[var(--app-text-muted)] uppercase block truncate">
                    {scenario.ecoMetricLabel}
                  </span>
                  <strong className="text-emerald-500 font-mono text-sm">{indicators.ecoScore}%</strong>
                </div>
                <div className="p-3 rounded-xl bg-[var(--app-card-secondary)] border border-[var(--app-border)]">
                  <span className="text-[10px] text-[var(--app-text-muted)] uppercase block truncate">
                    {scenario.revMetricLabel}
                  </span>
                  <strong className="text-emerald-500 font-mono text-sm">{indicators.revScore}%</strong>
                </div>
                <div className="p-3 rounded-xl bg-[var(--app-card-secondary)] border border-[var(--app-border)]">
                  <span className="text-[10px] text-[var(--app-text-muted)] uppercase block">Satisfação</span>
                  <strong className="text-emerald-500 font-mono text-sm">{indicators.satisfacao}%</strong>
                </div>
              </div>

              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={() => loadScenarioForCourse(selectedCourse)}
                  className="px-4 py-2.5 rounded-xl border border-[var(--app-border)] text-xs font-bold text-[var(--app-text)] cursor-pointer"
                >
                  Nova Simulação
                </button>
                <button
                  onClick={onExit}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                >
                  Voltar ao Hub
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
