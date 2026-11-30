import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Volume2,
  VolumeX,
  Delete,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { AnagramWord, SecretTermWord } from "../../data/wordMasterData";
import { gameAudio } from "../../audio";
import { SessionResultPayload } from "../../services/gamesService";
import { getEnrolledAcademicCourses } from "../../services/avaGameContentService";
import { fetchAcademicWordMasterTerms, AcademicTerm } from "../../services/challengeIaService";
import {
  getCoherentWordTerms,
  markAcademicItemAsPresented,
} from "../../services/academicGameBankService";
import { AcademicTopicSelectorBar } from "../AcademicTopicSelectorBar";

interface WordMasterGameProps {
  userId: string;
  userName: string;
  sessionToken: string;
  initialCourse?: string;
  initialTopic?: string;
  onFinishGame: (payload: SessionResultPayload) => void;
  onExit: () => void;
}

type WordMode = "SECRET_TERM" | "ANAGRAM" | "WORD_SEARCH";

interface WordSearchTarget {
  word: string;
  hint: string;
}

interface GeneratedWordSearch {
  title: string;
  gridLetters: string[][];
  targetWords: WordSearchTarget[];
}

function generateDynamicWordSearch(
  terms: AcademicTerm[],
  subjectName: string
): GeneratedWordSearch {
  const SIZE = 10;
  const grid: string[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => "")
  );

  const candidates = terms
    .map((t) => ({
      word: (t.word || "")
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Z]/g, ""),
      hint: t.hint || subjectName,
    }))
    .filter((t) => t.word.length >= 4 && t.word.length <= SIZE);

  const placed: WordSearchTarget[] = [];

  for (const cand of candidates) {
    if (placed.length >= 5) break;
    if (placed.some((p) => p.word === cand.word)) continue;

    let didPlace = false;
    // Alterna horizontal e vertical para variedade na matriz 10x10
    const preferVertical = placed.length % 2 === 1;
    const dirs: Array<[number, number]> = preferVertical
      ? [
          [1, 0],
          [0, 1],
        ]
      : [
          [0, 1],
          [1, 0],
        ];

    for (const [dr, dc] of dirs) {
      if (didPlace) break;
      const maxR = dr === 0 ? SIZE - 1 : SIZE - cand.word.length;
      const maxC = dc === 0 ? SIZE - 1 : SIZE - cand.word.length;
      if (maxR < 0 || maxC < 0) continue;

      for (let attempt = 0; attempt < 40; attempt++) {
        const r0 = Math.floor(Math.random() * (maxR + 1));
        const c0 = Math.floor(Math.random() * (maxC + 1));

        let fits = true;
        for (let k = 0; k < cand.word.length; k++) {
          const r = r0 + dr * k;
          const c = c0 + dc * k;
          const existing = grid[r][c];
          if (existing !== "" && existing !== cand.word[k]) {
            fits = false;
            break;
          }
        }

        if (fits) {
          for (let k = 0; k < cand.word.length; k++) {
            grid[r0 + dr * k][c0 + dc * k] = cand.word[k];
          }
          placed.push(cand);
          didPlace = true;
          break;
        }
      }
    }
  }

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!grid[r][c]) {
        grid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
      }
    }
  }

  return {
    title: `Caça-Palavras Curricular • ${subjectName}`,
    gridLetters: grid,
    targetWords: placed,
  };
}

export const WordMasterGame: React.FC<WordMasterGameProps> = ({
  userId,
  sessionToken,
  initialCourse,
  initialTopic,
  onFinishGame,
  onExit,
}) => {
  const enrolledCourses = getEnrolledAcademicCourses();
  const [selectedSubject, setSelectedSubject] = useState<string>(
    initialCourse || enrolledCourses[0]?.name || "Teoria Geral da Administração II"
  );
  const [selectedTopic, setSelectedTopic] = useState<string>(initialTopic || "");

  const [mode, setMode] = useState<WordMode>("SECRET_TERM");
  const [score, setScore] = useState<number>(0);
  const [solvedCount, setSolvedCount] = useState<number>(0);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(gameAudio.getMuted());
  const [isLoadingTerms, setIsLoadingTerms] = useState<boolean>(false);
  const [insufficientNotice, setInsufficientNotice] = useState<string | null>(null);

  const [loadedTerms, setLoadedTerms] = useState<AcademicTerm[]>([]);
  const [termCursor, setTermCursor] = useState<number>(0);

  // Estado para Anagramas
  const [anagramItem, setAnagramItem] = useState<(AnagramWord & { explanation?: string }) | null>(null);
  const [anagramScrambled, setAnagramScrambled] = useState<string[]>([]);
  const [anagramSelected, setAnagramSelected] = useState<number[]>([]);
  const [anagramSuccess, setAnagramSuccess] = useState<boolean>(false);

  // Estado para Termo Secreto (Wordle Acadêmico)
  const [secretItem, setSecretItem] = useState<(SecretTermWord & { explanation?: string }) | null>(null);
  const [secretGuesses, setSecretGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState<string>("");
  const [isSecretWon, setIsSecretWon] = useState<boolean>(false);
  const [isSecretGameOver, setIsSecretGameOver] = useState<boolean>(false);

  // Estado para Caça-Palavras Dinâmico da Matéria
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [foundCellKeys, setFoundCellKeys] = useState<string[]>([]);
  const [wordSearchData, setWordSearchData] = useState<GeneratedWordSearch>({
    title: "",
    gridLetters: [],
    targetWords: [],
  });
  const [selectedWordSearchPath, setSelectedWordSearchPath] = useState<[number, number][]>([]);
  const [isSessionSaved, setIsSessionSaved] = useState<boolean>(false);

  const applyTermToAnagramAndSecret = (terms: AcademicTerm[], idx: number, subject: string) => {
    if (terms.length === 0) return;
    const tAna = terms[idx % terms.length];
    const cleanAna = (tAna.word || "")
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Z]/g, "");

    if (cleanAna.length >= 3) {
      setAnagramItem({
        id: tAna.id,
        word: cleanAna,
        hint: tAna.hint,
        category: subject as any,
        explanation: tAna.explanation,
      });
      const letters = cleanAna.split("");
      const hasMultipleDistinct = new Set(letters).size > 1;
      let scrambled = [...letters].sort(() => Math.random() - 0.5);
      for (let attempt = 0; attempt < 8 && hasMultipleDistinct && scrambled.join("") === cleanAna; attempt++) {
        scrambled = [...letters].sort(() => Math.random() - 0.5);
      }
      if (hasMultipleDistinct && scrambled.join("") === cleanAna) {
        scrambled = [...letters.slice(1), letters[0]];
      }
      setAnagramScrambled(scrambled);
      setAnagramSelected([]);
      setAnagramSuccess(false);
    }

    const tSec = terms[(idx + 1) % terms.length] || tAna;
    const cleanSec = (tSec.word || "")
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Z]/g, "");

    if (cleanSec.length >= 3) {
      setSecretItem({
        id: tSec.id,
        word: cleanSec,
        displayWord: cleanSec,
        clue: tSec.hint,
        context: tSec.explanation,
        category: subject as any,
        explanation: tSec.explanation,
      });
      setSecretGuesses([]);
      setCurrentGuess("");
      setIsSecretWon(false);
      setIsSecretGameOver(false);
    }
  };

  // Inicializa Termos estritamente a partir da Disciplina & Tópico do Aluno
  const loadDynamicTermsForSubject = async (subject = selectedSubject, topic = selectedTopic) => {
    setIsLoadingTerms(true);
    setInsufficientNotice(null);

    let terms: AcademicTerm[] = [];
    try {
      terms = await fetchAcademicWordMasterTerms({
        userId,
        subject,
        topic,
        count: 6,
      });
    } catch {
      terms = [];
    }

    if (!terms || terms.length === 0) {
      const coherent = getCoherentWordTerms(subject, 6, topic);
      terms = coherent.map((c) => ({
        id: c.id,
        word: c.word,
        hint: c.hint,
        explanation: c.explanation,
      }));
    }

    setIsLoadingTerms(false);

    if (!terms || terms.length === 0) {
      setLoadedTerms([]);
      setAnagramItem(null);
      setSecretItem(null);
      setWordSearchData({ title: "", gridLetters: [], targetWords: [] });
      setInsufficientNotice(
        `Ainda não há termos conceituais suficientes para "${subject}". Sincronize o AVA ou envie materiais de estudo na aba Estudar.`
      );
      return;
    }

    setLoadedTerms(terms);
    setTermCursor(0);
    applyTermToAnagramAndSecret(terms, 0, subject);

    const generatedWs = generateDynamicWordSearch(terms, subject);
    setWordSearchData(generatedWs);
    setFoundWords([]);
    setFoundCellKeys([]);
    setSelectedWordSearchPath([]);
    setIsSessionSaved(false);
  };

  useEffect(() => {
    loadDynamicTermsForSubject(selectedSubject, selectedTopic);
  }, [selectedSubject, selectedTopic]);

  const advanceNextWord = () => {
    if (loadedTerms.length === 0) {
      loadDynamicTermsForSubject(selectedSubject, selectedTopic);
      return;
    }
    const nextIdx = (termCursor + 1) % loadedTerms.length;
    setTermCursor(nextIdx);
    applyTermToAnagramAndSecret(loadedTerms, nextIdx, selectedSubject);
  };

  // --- Handlers Anagrama ---
  const handleSelectScrambledLetter = (idx: number) => {
    if (!anagramItem || anagramSuccess) return;
    if (anagramSelected.includes(idx)) return;
    gameAudio.playClick();
    const nextSelected = [...anagramSelected, idx];
    setAnagramSelected(nextSelected);

    const formedWord = nextSelected.map((i) => anagramScrambled[i]).join("");
    if (formedWord === anagramItem.word) {
      gameAudio.playCorrect();
      setAnagramSuccess(true);
      setIsSessionSaved(false);
      markAcademicItemAsPresented(userId, selectedSubject, selectedTopic, "word", anagramItem.word);
      setScore((prev) => prev + 120);
      setSolvedCount((prev) => prev + 1);
    } else if (formedWord.length === anagramItem.word.length) {
      gameAudio.playWrong();
      setTimeout(() => setAnagramSelected([]), 600);
    }
  };

  const handleBackspaceAnagram = () => {
    if (anagramSelected.length === 0 || anagramSuccess) return;
    gameAudio.playClick();
    setAnagramSelected((prev) => prev.slice(0, -1));
  };

  // --- Handlers Termo Secreto ---
  const handleVirtualKeyPress = (letter: string) => {
    if (!secretItem || isSecretWon || isSecretGameOver) return;
    if (currentGuess.length < secretItem.word.length) {
      gameAudio.playClick();
      setCurrentGuess((prev) => prev + letter);
    }
  };

  const handleDeleteLetter = () => {
    if (currentGuess.length > 0) {
      gameAudio.playClick();
      setCurrentGuess((prev) => prev.slice(0, -1));
    }
  };

  const handleSubmitGuess = () => {
    if (!secretItem || currentGuess.length !== secretItem.word.length) return;

    const newGuesses = [...secretGuesses, currentGuess];
    setSecretGuesses(newGuesses);
    setCurrentGuess("");

    if (currentGuess === secretItem.word) {
      gameAudio.playVictory();
      setIsSecretWon(true);
      setIsSessionSaved(false);
      markAcademicItemAsPresented(userId, selectedSubject, selectedTopic, "word", secretItem.word);
      const points = 150 - (newGuesses.length - 1) * 20;
      setScore((prev) => prev + points);
      setSolvedCount((prev) => prev + 1);
    } else if (newGuesses.length >= 6) {
      gameAudio.playWrong();
      setIsSecretGameOver(true);
    } else {
      gameAudio.playCardFlip();
    }
  };

  const getRowLetterStatuses = (guess: string, target: string): Array<"correct" | "present" | "absent"> => {
    const result: Array<"correct" | "present" | "absent"> = Array(target.length).fill("absent");
    const remaining: Record<string, number> = {};

    for (let i = 0; i < target.length; i++) {
      if (guess[i] === target[i]) {
        result[i] = "correct";
      } else {
        remaining[target[i]] = (remaining[target[i]] || 0) + 1;
      }
    }

    for (let i = 0; i < target.length; i++) {
      if (result[i] === "correct") continue;
      const ch = guess[i];
      if (ch && (remaining[ch] || 0) > 0) {
        result[i] = "present";
        remaining[ch] -= 1;
      }
    }

    return result;
  };

  // Suporte a teclado físico no Desktop
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["input", "textarea", "select"].includes((e.target as HTMLElement)?.tagName?.toLowerCase() || "")) {
        return;
      }

      if (mode === "SECRET_TERM" && secretItem) {
        if (e.key === "Enter") {
          e.preventDefault();
          if (isSecretWon || isSecretGameOver) {
            advanceNextWord();
          } else {
            handleSubmitGuess();
          }
        } else if (e.key === "Backspace") {
          e.preventDefault();
          handleDeleteLetter();
        } else if (/^[a-zA-ZçÇáàãâéêíóôõúüÁÀÃÂÉÊÍÓÔÕÚÜ]$/.test(e.key)) {
          e.preventDefault();
          const normalized = e.key.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
          handleVirtualKeyPress(normalized);
        }
      } else if (mode === "ANAGRAM" && anagramItem) {
        if (e.key === "Backspace") {
          e.preventDefault();
          handleBackspaceAnagram();
        } else if (/^[a-zA-ZçÇáàãâéêíóôõúüÁÀÃÂÉÊÍÓÔÕÚÜ]$/.test(e.key)) {
          const normalized = e.key.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
          const availableIdx = anagramScrambled.findIndex(
            (l, idx) => l === normalized && !anagramSelected.includes(idx)
          );
          if (availableIdx !== -1) {
            e.preventDefault();
            handleSelectScrambledLetter(availableIdx);
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    mode,
    currentGuess,
    secretItem,
    isSecretWon,
    isSecretGameOver,
    secretGuesses,
    anagramScrambled,
    anagramSelected,
    anagramSuccess,
    anagramItem,
  ]);

  // --- Handlers Caça-Palavras Dinâmico ---
  const handleGridCellClick = (r: number, c: number) => {
    if (!wordSearchData.gridLetters[r]) return;
    const existingIdx = selectedWordSearchPath.findIndex(([row, col]) => row === r && col === c);
    if (existingIdx !== -1) {
      // Clicar na última célula selecionada desfaz o último passo
      if (existingIdx === selectedWordSearchPath.length - 1) {
        gameAudio.playClick();
        setSelectedWordSearchPath((prev) => prev.slice(0, -1));
      }
      return;
    }

    gameAudio.playClick();
    const newPath: [number, number][] = [...selectedWordSearchPath, [r, c]];
    setSelectedWordSearchPath(newPath);

    const formed = newPath.map(([row, col]) => wordSearchData.gridLetters[row][col]).join("");
    const matched = wordSearchData.targetWords.find((tw) => tw.word === formed);

    if (matched && !foundWords.includes(matched.word)) {
      gameAudio.playCorrect();
      setFoundWords((prev) => [...prev, matched.word]);
      setFoundCellKeys((prev) => [...prev, ...newPath.map(([row, col]) => `${row}_${col}`)]);
      setSelectedWordSearchPath([]);
      setIsSessionSaved(false);
      setScore((prev) => prev + 80);
      setSolvedCount((prev) => prev + 1);
      markAcademicItemAsPresented(userId, selectedSubject, selectedTopic, "word", matched.word);
    } else if (newPath.length >= 10) {
      setSelectedWordSearchPath([]);
    }
  };

  const handleFinishSession = () => {
    if (isSessionSaved) return;
    setIsSessionSaved(true);
    gameAudio.playVictory();
    onFinishGame({
      sessionToken,
      gameId: "word_master",
      score,
      phasesCompleted: solvedCount,
      extraNote: `Palavras resolvidas em ${selectedSubject}: ${solvedCount} (${mode})`,
    });
  };

  return (
    <div className="w-full max-w-3xl mx-auto bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl shadow-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--app-border)] bg-[var(--app-card-secondary)]/50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-pink-500/15 border border-pink-500/30 text-pink-500 flex items-center justify-center font-bold">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-[var(--app-text)] leading-tight">Word Master • AVA IFES</h3>
            <span className="text-xs text-[var(--app-text-muted)]">Termos conceituais de {selectedSubject}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const muted = gameAudio.toggleMute();
              setIsAudioMuted(muted);
            }}
            className="p-2 rounded-xl text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-border)]/50 transition cursor-pointer"
            title={isAudioMuted ? "Ativar som" : "Desativar som"}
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

      {/* Seletor Curricular Integrado do AVA IFES */}
      <div className="p-3 sm:p-4 border-b border-[var(--app-border)] bg-[var(--app-card-secondary)]/30">
        <AcademicTopicSelectorBar
          selectedSubject={selectedSubject}
          onSubjectChange={(subj) => {
            setSelectedSubject(subj);
            setSelectedTopic("");
          }}
          selectedTopic={selectedTopic}
          onTopicChange={(top) => setSelectedTopic(top)}
          compact
        />
      </div>

      {/* Seletor de Modo e Pontuação */}
      <div className="px-6 py-3 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3 bg-[var(--app-bg)]/40 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setMode("SECRET_TERM")}
            className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
              mode === "SECRET_TERM"
                ? "bg-pink-600 text-white shadow-xs"
                : "bg-[var(--app-card-secondary)] text-[var(--app-text-muted)]"
            }`}
          >
            Termo Secreto
          </button>
          <button
            onClick={() => setMode("ANAGRAM")}
            className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
              mode === "ANAGRAM"
                ? "bg-pink-600 text-white shadow-xs"
                : "bg-[var(--app-card-secondary)] text-[var(--app-text-muted)]"
            }`}
          >
            Anagrama
          </button>
          <button
            onClick={() => setMode("WORD_SEARCH")}
            className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
              mode === "WORD_SEARCH"
                ? "bg-pink-600 text-white shadow-xs"
                : "bg-[var(--app-card-secondary)] text-[var(--app-text-muted)]"
            }`}
          >
            Caça-Palavras
          </button>
        </div>

        <div className="flex items-center gap-4 font-mono font-bold">
          <span className="text-pink-500">Pontos: {score}</span>
          <span className="text-emerald-500">Resolvidos: {solvedCount}</span>
        </div>
      </div>

      {isLoadingTerms && (
        <div className="p-6 text-center text-xs text-[var(--app-text-muted)] flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-pink-500 border-t-transparent rounded-full animate-spin" />
          <span>Interpretando vocabulário acadêmico de {selectedSubject}...</span>
        </div>
      )}

      {insufficientNotice && !isLoadingTerms && (
        <div className="p-8 text-center space-y-3">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300 max-w-md mx-auto flex items-start gap-2.5 text-left">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{insufficientNotice}</span>
          </div>
        </div>
      )}

      {/* CORPO DO MODO SELECIONADO */}
      {!isLoadingTerms && !insufficientNotice && (
        <div className="p-6 sm:p-8 flex-1">
          {/* MODO 1: TERMO SECRETO */}
          {mode === "SECRET_TERM" && secretItem && (
            <div className="space-y-6 max-w-md mx-auto">
              <div className="text-center space-y-1">
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-pink-500/10 border border-pink-500/30 text-pink-500 font-semibold">
                  {secretItem.category}
                </span>
                <p className="text-xs sm:text-sm text-[var(--app-text-muted)] mt-1">
                  <strong>Dica:</strong> {secretItem.clue}
                </p>
              </div>

              <div className="space-y-2">
                {[0, 1, 2, 3, 4, 5].map((rowIdx) => {
                  const guess = secretGuesses[rowIdx] || (rowIdx === secretGuesses.length ? currentGuess : "");
                  const isGuessedRow = rowIdx < secretGuesses.length;
                  const rowStatuses = isGuessedRow ? getRowLetterStatuses(guess, secretItem.word) : [];

                  return (
                    <div key={rowIdx} className="flex justify-center gap-1.5 sm:gap-2">
                      {Array.from({ length: secretItem.word.length }).map((_, colIdx) => {
                        const letter = guess[colIdx] || "";
                        let styleClass =
                          "border-[var(--app-border)] bg-[var(--app-card-secondary)]/50 text-[var(--app-text)]";

                        if (isGuessedRow) {
                          const status = rowStatuses[colIdx];
                          if (status === "correct") {
                            styleClass = "bg-emerald-500 border-emerald-600 text-white font-black";
                          } else if (status === "present") {
                            styleClass = "bg-amber-500 border-amber-600 text-white font-black";
                          } else {
                            styleClass = "bg-[var(--app-border)] text-[var(--app-text-muted)] border-transparent";
                          }
                        }

                        return (
                          <div
                            key={colIdx}
                            className={`w-9 sm:w-11 h-11 sm:h-12 rounded-xl border-2 flex items-center justify-center font-mono font-black text-base sm:text-lg select-none transition-all duration-200 ${styleClass}`}
                          >
                            {letter}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {!isSecretWon && !isSecretGameOver && (
                <div className="space-y-1.5 pt-2">
                  {[
                    ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
                    ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
                    ["Z", "X", "C", "V", "B", "N", "M"],
                  ].map((row, rIdx) => (
                    <div key={rIdx} className="flex justify-center gap-1">
                      {rIdx === 2 && (
                        <button
                          onClick={handleSubmitGuess}
                          className="px-3 py-2 rounded-lg bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs cursor-pointer"
                        >
                          ENTER
                        </button>
                      )}
                      {row.map((char) => (
                        <button
                          key={char}
                          onClick={() => handleVirtualKeyPress(char)}
                          className="w-8 sm:w-9 h-10 rounded-lg bg-[var(--app-card-secondary)] hover:bg-[var(--app-border)] border border-[var(--app-border)] font-bold text-xs text-[var(--app-text)] flex items-center justify-center cursor-pointer active:scale-95 transition"
                        >
                          {char}
                        </button>
                      ))}
                      {rIdx === 2 && (
                        <button
                          onClick={handleDeleteLetter}
                          className="px-2.5 py-2 rounded-lg bg-[var(--app-border)] hover:bg-[var(--app-border)]/80 text-[var(--app-text)] font-bold text-xs cursor-pointer flex items-center justify-center"
                        >
                          <Delete className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {(isSecretWon || isSecretGameOver) && (
                <div className="p-4 rounded-2xl bg-[var(--app-card-secondary)] border border-[var(--app-border)] text-center space-y-3 animate-fade-in">
                  <p className="text-sm font-bold text-[var(--app-text)]">
                    {isSecretWon ? "Parabéns, você descobriu a palavra!" : "Fim das tentativas!"}
                  </p>
                  <p className="text-xs text-[var(--app-text-muted)]">
                    A palavra era <strong className="text-pink-500 font-mono text-sm">{secretItem.displayWord}</strong>.{" "}
                    {secretItem.context}
                  </p>
                  <div className="flex justify-center gap-3">
                    <button
                      onClick={advanceNextWord}
                      className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs cursor-pointer"
                    >
                      Próxima Palavra
                    </button>
                    <button
                      onClick={handleFinishSession}
                      disabled={isSessionSaved}
                      className="px-4 py-2 rounded-xl border border-[var(--app-border)] text-[var(--app-text)] font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      {isSessionSaved ? "Pontuação Salva" : "Salvar e Concluir"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODO 2: ANAGRAMA */}
          {mode === "ANAGRAM" && anagramItem && (
            <div className="space-y-6 max-w-md mx-auto text-center">
              <div className="space-y-1">
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-pink-500/10 border border-pink-500/30 text-pink-500 font-semibold">
                  {anagramItem.category}
                </span>
                <p className="text-xs sm:text-sm text-[var(--app-text-muted)] mt-1">
                  <strong>Dica:</strong> {anagramItem.hint}
                </p>
              </div>

              <div className="flex justify-center flex-wrap gap-2 min-h-[50px] items-center">
                {anagramSelected.map((origIdx, pos) => (
                  <div
                    key={pos}
                    className={`w-10 sm:w-11 h-11 sm:h-12 rounded-xl border-2 flex items-center justify-center font-mono font-black text-base sm:text-lg select-none transition ${
                      anagramSuccess
                        ? "bg-emerald-500 border-emerald-600 text-white"
                        : "bg-pink-500/20 border-pink-500 text-pink-500"
                    }`}
                  >
                    {anagramScrambled[origIdx]}
                  </div>
                ))}
                {Array.from({ length: Math.max(0, anagramItem.word.length - anagramSelected.length) }).map((_, i) => (
                  <div
                    key={i}
                    className="w-10 sm:w-11 h-11 sm:h-12 rounded-xl border-2 border-dashed border-[var(--app-border)] flex items-center justify-center text-[var(--app-text-muted)]"
                  >
                    _
                  </div>
                ))}
              </div>

              <div className="flex justify-center flex-wrap gap-2 pt-4">
                {anagramScrambled.map((char, idx) => {
                  const isUsed = anagramSelected.includes(idx);
                  return (
                    <button
                      key={idx}
                      disabled={isUsed || anagramSuccess}
                      onClick={() => handleSelectScrambledLetter(idx)}
                      className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border font-mono font-black text-lg transition cursor-pointer ${
                        isUsed
                          ? "opacity-20 border-[var(--app-border)] bg-[var(--app-card-secondary)] text-[var(--app-text-muted)]"
                          : "bg-[var(--app-card-secondary)] border-[var(--app-border)] hover:border-pink-500 text-[var(--app-text)] hover:scale-105 active:scale-95"
                      }`}
                    >
                      {char}
                    </button>
                  );
                })}
              </div>

              {anagramSuccess && anagramItem.explanation && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-[var(--app-text)] flex items-center gap-2 text-left">
                  <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{anagramItem.explanation}</span>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  onClick={handleBackspaceAnagram}
                  disabled={anagramSelected.length === 0 || anagramSuccess}
                  className="px-4 py-2 rounded-xl border border-[var(--app-border)] hover:bg-[var(--app-card-secondary)] text-xs font-bold text-[var(--app-text-muted)] hover:text-[var(--app-text)] cursor-pointer disabled:opacity-40"
                >
                  Apagar Letra
                </button>
                {anagramSuccess && (
                  <button
                    onClick={advanceNextWord}
                    className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Próximo Anagrama
                  </button>
                )}
                <button
                  onClick={handleFinishSession}
                  disabled={isSessionSaved || score === 0}
                  className="px-4 py-2 rounded-xl border border-[var(--app-border)] hover:bg-[var(--app-card-secondary)] text-xs font-bold text-[var(--app-text)] cursor-pointer disabled:opacity-40"
                >
                  {isSessionSaved ? "Pontuação Salva" : "Finalizar e Registrar Pontuação"}
                </button>
              </div>
            </div>
          )}

          {/* MODO 3: CAÇA-PALAVRAS DINÂMICO DA MATÉRIA */}
          {mode === "WORD_SEARCH" && (
            <div className="space-y-6 flex flex-col items-center">
              <div className="text-center space-y-1">
                <h5 className="font-bold text-sm text-[var(--app-text)]">{wordSearchData.title}</h5>
                <p className="text-xs text-[var(--app-text-muted)]">
                  Clique nas letras em sequência para encontrar os conceitos de {selectedSubject}.
                </p>
              </div>

              {wordSearchData.targetWords.length === 0 ? (
                <p className="text-xs text-[var(--app-text-muted)]">
                  Não há termos de 4 a 10 letras suficientes neste tópico para montar a grade.
                </p>
              ) : (
                <>
                  <div className="p-3 rounded-2xl bg-[var(--app-card-secondary)]/50 border border-[var(--app-border)] inline-block select-none">
                    <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
                      {wordSearchData.gridLetters.map((row, rIdx) =>
                        row.map((cell, cIdx) => {
                          const isSelected = selectedWordSearchPath.some(([r, c]) => r === rIdx && c === cIdx);
                          const isFoundCell = foundCellKeys.includes(`${rIdx}_${cIdx}`);
                          return (
                            <button
                              key={`${rIdx}_${cIdx}`}
                              onClick={() => handleGridCellClick(rIdx, cIdx)}
                              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg font-mono font-bold text-xs sm:text-sm flex items-center justify-center transition cursor-pointer ${
                                isSelected
                                  ? "bg-pink-600 text-white shadow-xs"
                                  : isFoundCell
                                  ? "bg-emerald-500/20 border border-emerald-500/50 text-emerald-600 dark:text-emerald-400"
                                  : "bg-[var(--app-card)] border border-[var(--app-border)]/50 text-[var(--app-text)] hover:border-pink-500/50"
                              }`}
                            >
                              {cell}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {selectedWordSearchPath.length > 0 && (
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-mono font-bold text-pink-500">
                        {selectedWordSearchPath.map(([r, c]) => wordSearchData.gridLetters[r]?.[c]).join("")}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedWordSearchPath([])}
                        className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] text-[var(--app-text-muted)] hover:text-[var(--app-text)] cursor-pointer"
                      >
                        Limpar seleção
                      </button>
                    </div>
                  )}

                  {foundWords.length > 0 && foundWords.length === wordSearchData.targetWords.length && (
                    <div className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                      Todas as palavras encontradas! Registre sua pontuação abaixo.
                    </div>
                  )}

                  <div className="w-full max-w-md space-y-2">
                    <span className="text-xs font-bold text-[var(--app-text-muted)] block text-center">
                      Palavras para encontrar ({foundWords.length}/{wordSearchData.targetWords.length}):
                    </span>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {wordSearchData.targetWords.map((tw) => {
                        const isFound = foundWords.includes(tw.word);
                        return (
                          <span
                            key={tw.word}
                            title={tw.hint}
                            className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border transition ${
                              isFound
                                ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-500 line-through"
                                : "bg-[var(--app-card-secondary)] border-[var(--app-border)] text-[var(--app-text-muted)]"
                            }`}
                          >
                            {tw.word}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <button
                onClick={handleFinishSession}
                disabled={isSessionSaved}
                className="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer shadow-sm"
              >
                {isSessionSaved ? "Pontuação Salva" : "Finalizar e Registrar Pontuação"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
