import React, { useEffect, useState } from "react";
import { BookOpen, ShieldCheck, ChevronDown, AlertTriangle, Sparkles } from "lucide-react";
import { IfesCourse } from "../../../types";
import {
  getStudentCoursesWithContent,
  getTopicsForCourse,
  AcademicTopicDefinition,
} from "../services/academicGameBankService";
import { getInterpretedSubjectPack, CurriculumSourceMode } from "../services/curriculumStore";

interface AcademicTopicSelectorBarProps {
  selectedSubject: string;
  onSubjectChange: (newSubject: string) => void;
  selectedTopic: string;
  onTopicChange: (newTopic: string) => void;
  className?: string;
  compact?: boolean;
}

function getSourceBadgeMeta(mode?: CurriculumSourceMode) {
  switch (mode) {
    case "ava_ai_interpreted":
      return {
        label: "AVA + IA Interpretado",
        cls: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
      };
    case "materials_ai_interpreted":
      return {
        label: "Materiais + IA",
        cls: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
      };
    case "ava_structured":
      return {
        label: "AVA IFES Sincronizado",
        cls: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
      };
    case "insufficient_content":
      return {
        label: "Sem Conteúdo Suficiente",
        cls: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25",
      };
    default:
      return {
        label: "Ementa Oficial IFES",
        cls: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
      };
  }
}

export const AcademicTopicSelectorBar: React.FC<AcademicTopicSelectorBarProps> = ({
  selectedSubject,
  onSubjectChange,
  selectedTopic,
  onTopicChange,
  className = "",
  compact = false,
}) => {
  const [, setRefreshTick] = useState<number>(0);

  useEffect(() => {
    const handleRefresh = () => setRefreshTick((t) => t + 1);
    window.addEventListener("brain_studio:curriculum_interpreted", handleRefresh);
    window.addEventListener("brain_studio:study_materials_updated", handleRefresh);
    window.addEventListener("brain_studio:course_contents_cached", handleRefresh);
    return () => {
      window.removeEventListener("brain_studio:curriculum_interpreted", handleRefresh);
      window.removeEventListener("brain_studio:study_materials_updated", handleRefresh);
      window.removeEventListener("brain_studio:course_contents_cached", handleRefresh);
    };
  }, []);

  const courses: IfesCourse[] = getStudentCoursesWithContent();
  const topics: AcademicTopicDefinition[] = getTopicsForCourse(selectedSubject);
  const pack = getInterpretedSubjectPack(selectedSubject);
  const badge = getSourceBadgeMeta(pack?.sourceMode);

  const activeTopicObj = topics.find((t) => t.name === selectedTopic) || topics[0];
  const rawItemsTotal =
    (pack?.rawSourcesSummary?.avaItemsCount || 0) +
    (pack?.rawSourcesSummary?.materialsCount || 0) +
    (pack?.rawSourcesSummary?.assignmentsCount || 0) +
    (pack?.rawSourcesSummary?.tracksCount || 0);

  const handleSubjectSelect = (newSubject: string) => {
    onSubjectChange(newSubject);
    const newTopics = getTopicsForCourse(newSubject);
    if (newTopics.length > 0) {
      onTopicChange(newTopics[0].name);
    } else {
      onTopicChange("");
    }
  };

  return (
    <div
      className={`rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)]/90 backdrop-blur-md p-3 sm:p-4 shadow-sm select-none transition-all ${className}`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Lado Esquerdo: Identificação de Proveniência Curricular do AVA IFES */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 border ${
              pack?.insufficientContent
                ? "bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400"
                : "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {pack?.insufficientContent ? (
              <AlertTriangle className="w-4.5 h-4.5" />
            ) : (
              <BookOpen className="w-4.5 h-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-[10px] uppercase font-mono font-bold tracking-wider px-2 py-0.5 rounded-md border flex items-center gap-1 ${badge.cls}`}
              >
                {pack?.sourceMode?.includes("ai") && <Sparkles className="w-2.5 h-2.5" />}
                {badge.label}
              </span>
              {rawItemsTotal > 0 && (
                <span className="text-[10px] text-[var(--app-text-muted)] font-mono">
                  • {rawItemsTotal} fonte{rawItemsTotal > 1 ? "s" : ""} lida{rawItemsTotal > 1 ? "s" : ""}
                </span>
              )}
              {activeTopicObj?.unitName && (
                <span className="text-[10px] text-[var(--app-text-muted)] font-medium truncate">
                  • {activeTopicObj.unitName}
                </span>
              )}
            </div>
            <p className="text-xs font-bold text-[var(--app-text)] truncate mt-0.5">
              {selectedSubject}
            </p>
          </div>
        </div>

        {/* Lado Direito: Seletores Integrados de Matéria e Tópico */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Seletor de Matéria */}
          <div className="relative min-w-[200px]">
            <select
              value={selectedSubject}
              onChange={(e) => handleSubjectSelect(e.target.value)}
              className="w-full pl-3 pr-8 py-2 rounded-xl text-xs font-bold bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-[var(--app-text)] focus:ring-2 focus:ring-[var(--app-primary)] focus:outline-none cursor-pointer appearance-none truncate"
              aria-label="Selecionar Matéria do AVA IFES"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[var(--app-text-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Seletor de Tópico / Unidade */}
          {topics.length > 0 && (
            <div className="relative min-w-[220px]">
              <select
                value={selectedTopic || topics[0]?.name}
                onChange={(e) => onTopicChange(e.target.value)}
                className="w-full pl-3 pr-8 py-2 rounded-xl text-xs font-bold bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-[var(--app-text)] focus:ring-2 focus:ring-[var(--app-primary)] focus:outline-none cursor-pointer appearance-none truncate"
                aria-label="Selecionar Tópico Curricular"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[var(--app-text-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}
        </div>
      </div>

      {/* Aviso transparente quando a matéria personalizada não possui conteúdo suficiente */}
      {pack?.insufficientContent && (
        <div className="mt-2.5 pt-2 border-t border-amber-500/20 flex items-center gap-2 text-[11px] text-amber-600 dark:text-amber-400">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            Ainda não há conteúdos do AVA ou materiais enviados para <strong>{selectedSubject}</strong>. Sincronize o AVA ou envie PDFs/anotações na aba Estudar.
          </span>
        </div>
      )}

      {/* Faixa Inferior com Resumo do Conteúdo em Execução (se não compacto) */}
      {!compact && !pack?.insufficientContent && activeTopicObj && (
        <div className="mt-2.5 pt-2 border-t border-[var(--app-border)]/60 flex items-center justify-between text-[11px] text-[var(--app-text-muted)]">
          <div className="flex items-center gap-1.5 truncate">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate">
              <strong>Assunto Oficial:</strong> {activeTopicObj.description}
            </span>
          </div>
          <span className="font-mono text-[10px] shrink-0 ml-2 text-indigo-500 font-bold">
            {activeTopicObj.difficulty}
          </span>
        </div>
      )}
    </div>
  );
};
