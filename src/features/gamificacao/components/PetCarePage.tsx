import React, { useState, useEffect, useMemo } from "react";
import {
  Heart,
  Sparkles,
  Utensils,
  Moon,
  BookOpen,
  Gamepad2,
  Pencil,
  Check,
  X,
  Coins,
  Zap,
  Award,
  Shield,
  ArrowRight,
  Lock,
} from "lucide-react";
import confetti from "canvas-confetti";
import { UserProfile, UserPet, PetType } from "../../../types";
import { Pet3DView } from "../../../components/pet3d/Pet3DView";
import {
  OFFICIAL_PET_CATALOG,
  DEFAULT_PET_DEFINITION,
  getPetDefinition,
} from "../petCatalog";
import { getPetStageInfo } from "../../../utils/petEvolution";
import { useAccessibility } from "../../../lib/accessibility";
import { Button } from "../../../components/ui/Button";
import { ProgressBar } from "../../../components/ui/ProgressBar";
import { HorizontalScrollMenu } from "../../../components/ui/HorizontalScrollMenu";

export type PetCareSection = "cuidar" | "mascotes" | "evolucao";

export interface PetCarePageProps {
  user: UserProfile;
  initialSubView?: string;
  onUpdatePet: (pet: UserPet) => void;
  onConsumeCoins?: (
    amount: number,
    origem?: "loja" | "cosmetico" | "cidade" | "fidelidade" | "assinatura" | "admin",
    descricao?: string,
    refId?: string
  ) => void;
  onRewardXp?: (xp: number) => void;
  onNavigate?: (target: string, subView?: string) => void;
}

interface MealOption {
  id: string;
  name: string;
  subtitle: string;
  cost: number;
  hungerGain: number;
  happinessGain: number;
  energyGain: number;
  petExpGain: number;
}

const MEAL_OPTIONS: MealOption[] = [
  {
    id: "snack_fruta",
    name: "Fruta da Cantina",
    subtitle: "+15 Saciedade · +5 Felicidade · +10 EXP",
    cost: 0,
    hungerGain: 15,
    happinessGain: 5,
    energyGain: 0,
    petExpGain: 10,
  },
  {
    id: "cenoura_horta",
    name: "Cenoura Fresca da Horta",
    subtitle: "+25 Saciedade · +12 Felicidade · +25 EXP",
    cost: 10,
    hungerGain: 25,
    happinessGain: 12,
    energyGain: 5,
    petExpGain: 25,
  },
  {
    id: "racao_especial",
    name: "Ração Nutritiva IFES",
    subtitle: "+50 Saciedade · +20 Felicidade · +65 EXP",
    cost: 25,
    hungerGain: 50,
    happinessGain: 20,
    energyGain: 15,
    petExpGain: 65,
  },
  {
    id: "banquete_sabio",
    name: "Banquete do Conhecimento",
    subtitle: "Restaura 100% Saciedade & Energia · +150 EXP",
    cost: 50,
    hungerGain: 100,
    happinessGain: 35,
    energyGain: 100,
    petExpGain: 150,
  },
];

const ACCESSORIES: Array<{
  id: NonNullable<UserPet["customAccessory"]>;
  label: string;
}> = [
  { id: "none", label: "Sem acessório" },
  { id: "glasses", label: "Óculos de Leitura" },
  { id: "cap", label: "Boné Acadêmico" },
  { id: "crown", label: "Coroa do Saber" },
  { id: "aura", label: "Aura Brilhante" },
  { id: "badge", label: "Insígnia IFES" },
];

export const PetCarePage: React.FC<PetCarePageProps> = ({
  user,
  initialSubView,
  onUpdatePet,
  onConsumeCoins,
  onRewardXp,
  onNavigate,
}) => {
  const { isReducedMotion } = useAccessibility();

  const [activeSection, setActiveSection] = useState<PetCareSection>(() => {
    if (initialSubView === "mascotes" || initialSubView === "galeria" || initialSubView === "adotar") {
      return "mascotes";
    }
    if (initialSubView === "evolucao" || initialSubView === "estagios") {
      return "evolucao";
    }
    return "cuidar";
  });

  useEffect(() => {
    if (!initialSubView) return;
    if (initialSubView === "mascotes" || initialSubView === "galeria" || initialSubView === "adotar") {
      setActiveSection("mascotes");
    } else if (initialSubView === "evolucao" || initialSubView === "estagios") {
      setActiveSection("evolucao");
    } else if (initialSubView === "cuidar") {
      setActiveSection("cuidar");
    }
  }, [initialSubView]);

  // Pet ativo normalizado com fallback seguro
  const currentPet: UserPet = useMemo(() => {
    if (user.pet) {
      return {
        ...user.pet,
        hunger: typeof user.pet.hunger === "number" ? user.pet.hunger : 80,
        happiness: typeof user.pet.happiness === "number" ? user.pet.happiness : 85,
        energy: typeof user.pet.energy === "number" ? user.pet.energy : 90,
        level: user.pet.level || 1,
        exp: user.pet.exp || 0,
        maxExp: user.pet.maxExp || 100,
        unlockedPets: Array.isArray(user.pet.unlockedPets) && user.pet.unlockedPets.length > 0
          ? user.pet.unlockedPets
          : ["bunny", "coruja"],
      };
    }
    return {
      id: DEFAULT_PET_DEFINITION.id,
      type: DEFAULT_PET_DEFINITION.id as PetType,
      name: DEFAULT_PET_DEFINITION.nome,
      level: 1,
      exp: 0,
      maxExp: 100,
      happiness: 85,
      hunger: 80,
      energy: 90,
      totalMeals: 0,
      unlockedPets: [DEFAULT_PET_DEFINITION.id as PetType],
      customSpeciesName: DEFAULT_PET_DEFINITION.nome,
      customSpeciesEmoji: DEFAULT_PET_DEFINITION.emoji,
      activePetId: DEFAULT_PET_DEFINITION.id,
      customAccessory: "none",
    };
  }, [user.pet]);

  const activeSpeciesId = currentPet.activePetId || currentPet.type || DEFAULT_PET_DEFINITION.id;
  const activeDef = getPetDefinition(activeSpeciesId);
  const stageInfo = getPetStageInfo((currentPet.type || activeSpeciesId) as PetType, currentPet.level);

  const [isJoyful, setIsJoyful] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; tone: "ok" | "warn" } | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(currentPet.name);
  const [freeSnackCooldownUntil, setFreeSnackCooldownUntil] = useState<number>(0);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    setDraftName(currentPet.name);
  }, [currentPet.name]);

  useEffect(() => {
    if (freeSnackCooldownUntil <= Date.now()) return;
    const timer = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [freeSnackCooldownUntil]);

  const triggerFeedback = (text: string, tone: "ok" | "warn" = "ok", joyful = false) => {
    setFeedback({ text, tone });
    if (joyful) {
      setIsJoyful(true);
      setTimeout(() => setIsJoyful(false), 1800);
    }
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const applyPetExpAndSave = (
    basePet: UserPet,
    petExpGain: number,
    celebrateOnLevelUp = true
  ): { leveledUp: boolean; newLevel: number } => {
    let level = basePet.level || 1;
    let maxExp = basePet.maxExp || 100;
    let exp = (basePet.exp || 0) + petExpGain;
    let leveledUp = false;

    while (exp >= maxExp) {
      exp -= maxExp;
      level += 1;
      maxExp = Math.round(maxExp * 1.35);
      leveledUp = true;
    }

    onUpdatePet({
      ...basePet,
      level,
      exp,
      maxExp,
    });

    if (leveledUp && celebrateOnLevelUp && !isReducedMotion) {
      try {
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
      } catch {}
    }

    return { leveledUp, newLevel: level };
  };

  const handlePlayWithPet = () => {
    const currentEnergy = currentPet.energy ?? 90;
    if (currentEnergy < 10) {
      triggerFeedback(
        `${currentPet.name} está com pouca energia. Deixe o mascote descansar primeiro!`,
        "warn"
      );
      return;
    }

    const updated: UserPet = {
      ...currentPet,
      happiness: Math.min(100, (currentPet.happiness ?? 80) + 12),
      energy: Math.max(0, currentEnergy - 5),
    };

    const { leveledUp, newLevel } = applyPetExpAndSave(updated, 8);
    if (leveledUp) {
      triggerFeedback(
        `${currentPet.name} evoluiu para o Nível ${newLevel} durante a brincadeira!`,
        "ok",
        true
      );
    } else {
      triggerFeedback(`${currentPet.name} ficou super feliz com a atenção! (+12% Felicidade)`, "ok", true);
    }
  };

  const handleRestPet = () => {
    const currentEnergy = currentPet.energy ?? 90;
    if (currentEnergy >= 100) {
      triggerFeedback(`${currentPet.name} já está com a energia totalmente carregada!`, "ok");
      return;
    }
    onUpdatePet({
      ...currentPet,
      energy: Math.min(100, currentEnergy + 35),
      happiness: Math.min(100, (currentPet.happiness ?? 80) + 5),
    });
    triggerFeedback(`${currentPet.name} tirou uma soneca revigorante (+35% Energia).`, "ok", true);
  };

  const handleFeedMeal = (meal: MealOption) => {
    const userCoins = user.coins ?? 0;

    if (meal.cost === 0) {
      if (nowTs < freeSnackCooldownUntil) {
        const secs = Math.ceil((freeSnackCooldownUntil - nowTs) / 1000);
        triggerFeedback(`Aguarde ${secs}s para oferecer outra fruta gratuita.`, "warn");
        return;
      }
      if ((currentPet.hunger ?? 80) >= 100) {
        triggerFeedback(`${currentPet.name} já está completamente satisfeito agora.`, "ok");
        return;
      }
      setFreeSnackCooldownUntil(Date.now() + 25000);
      setNowTs(Date.now());
    } else {
      if (userCoins < meal.cost) {
        triggerFeedback(`Você precisa de ${meal.cost} IF Coins para comprar ${meal.name}.`, "warn");
        return;
      }
      if (onConsumeCoins) {
        onConsumeCoins(meal.cost, "cosmetico", `Alimento para Mascote: ${meal.name}`, meal.id);
      }
    }

    const updated: UserPet = {
      ...currentPet,
      hunger: Math.min(100, (currentPet.hunger ?? 80) + meal.hungerGain),
      happiness: Math.min(100, (currentPet.happiness ?? 85) + meal.happinessGain),
      energy: Math.min(100, (currentPet.energy ?? 90) + meal.energyGain),
      totalMeals: (currentPet.totalMeals || 0) + 1,
      lastFed: new Date().toISOString(),
      lastFedTimestamp: new Date().toISOString(),
    };

    const { leveledUp, newLevel } = applyPetExpAndSave(updated, meal.petExpGain);
    if (onRewardXp && meal.cost > 0) {
      onRewardXp(5);
    }

    if (leveledUp) {
      triggerFeedback(`${currentPet.name} adorou ${meal.name} e alcançou o Nível ${newLevel}!`, "ok", true);
    } else {
      triggerFeedback(`${currentPet.name} saboreou ${meal.name} (+${meal.petExpGain} EXP).`, "ok", true);
    }
  };

  const handleSaveName = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = draftName.trim();
    if (!cleaned) {
      triggerFeedback("Escolha um nome com pelo menos 1 letra.", "warn");
      return;
    }
    onUpdatePet({
      ...currentPet,
      name: cleaned.slice(0, 28),
    });
    setIsRenaming(false);
    triggerFeedback(`Nome atualizado para "${cleaned.slice(0, 28)}".`, "ok", true);
  };

  const handleSelectAccessory = (acc: NonNullable<UserPet["customAccessory"]>) => {
    onUpdatePet({
      ...currentPet,
      customAccessory: acc,
    });
    const label = ACCESSORIES.find((a) => a.id === acc)?.label || "Acessório";
    triggerFeedback(`Visual atualizado: ${label}.`, "ok", true);
  };

  const handleEquipSpecies = (petId: string) => {
    const def = getPetDefinition(petId);
    onUpdatePet({
      ...currentPet,
      id: def.id,
      type: def.id as PetType,
      activePetId: def.id,
      customSpeciesName: def.nome,
      customSpeciesEmoji: def.emoji,
    });
    triggerFeedback(`Companheiro ativo alterado para ${def.nome}.`, "ok", true);
  };

  const handleAdoptSpecies = (petId: string, cost: number) => {
    const userCoins = user.coins ?? 0;
    if (userCoins < cost) {
      triggerFeedback(`Faltam ${cost - userCoins} IF Coins para adotar esta espécie.`, "warn");
      return;
    }
    const def = getPetDefinition(petId);
    if (onConsumeCoins) {
      onConsumeCoins(cost, "cosmetico", `Adoção de Mascote: ${def.nome}`, def.id);
    }
    const unlocked = Array.isArray(currentPet.unlockedPets) ? [...currentPet.unlockedPets] : [];
    if (!unlocked.includes(def.id as PetType)) {
      unlocked.push(def.id as PetType);
    }
    onUpdatePet({
      ...currentPet,
      id: def.id,
      type: def.id as PetType,
      activePetId: def.id,
      customSpeciesName: def.nome,
      customSpeciesEmoji: def.emoji,
      unlockedPets: unlocked,
    });
    if (!isReducedMotion) {
      try {
        confetti({ particleCount: 60, spread: 65, origin: { y: 0.6 } });
      } catch {}
    }
    triggerFeedback(`${def.nome} adotado e equipado com sucesso!`, "ok", true);
  };

  const hunger = Math.round(currentPet.hunger ?? 80);
  const happiness = Math.round(currentPet.happiness ?? 85);
  const energy = Math.round(currentPet.energy ?? 90);
  const expPercent = Math.min(100, Math.round(((currentPet.exp || 0) / (currentPet.maxExp || 100)) * 100));

  const moodText =
    hunger < 30
      ? "Com fome — precisa de um lanche"
      : energy < 25
      ? "Cansado — hora de descansar"
      : happiness < 45
      ? "Querendo atenção e carinho"
      : "Radiante e pronto para estudar";

  const remainingSnackSeconds = Math.max(0, Math.ceil((freeSnackCooldownUntil - nowTs) / 1000));

  const evolutionMilestones = useMemo(() => {
    return [1, 4, 8, 15].map((minLevel) =>
      getPetStageInfo((currentPet.type || activeSpeciesId) as PetType, minLevel)
    );
  }, [currentPet.type, activeSpeciesId]);

  return (
    <div className="min-h-full pb-12">
      {/* Cabeçalho da Página */}
      <div className="bg-[var(--app-card)] border-b border-[var(--app-border)] px-4 sm:px-8 py-4 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--app-primary)]">
              Companheiro de Estudos · Nível {currentPet.level}
            </p>
            <h1 className="text-xl sm:text-2xl font-black text-[var(--app-text)] tracking-tight">
              Cuidados com o Mascote
            </h1>
          </div>

          <HorizontalScrollMenu
            className="w-full sm:w-auto min-w-0"
            innerClassName="flex items-center gap-1.5"
            ariaLabel="Seções de cuidados com o mascote"
          >
            {[
              { id: "cuidar" as PetCareSection, label: "Cuidar & Status", icon: Heart },
              { id: "mascotes" as PetCareSection, label: "Trocar & Adotar", icon: Sparkles },
              { id: "evolucao" as PetCareSection, label: "Evolução & Bônus", icon: Award },
            ].map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer shrink-0 border ${
                    isSelected
                      ? "bg-[var(--app-primary)] text-white border-[var(--app-primary)]"
                      : "bg-[var(--app-card-secondary)]/50 text-[var(--app-text-muted)] hover:text-[var(--app-text)] border-[var(--app-border)]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </HorizontalScrollMenu>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {/* Feedback de Ação */}
        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`px-4 py-3 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
              feedback.tone === "warn"
                ? "bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400"
                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* SEÇÃO 1: CUIDAR & STATUS */}
        {activeSection === "cuidar" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Palco Interativo 3D (Âncora Visual Dominante) */}
            <section className="lg:col-span-5 bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl p-6 flex flex-col items-center text-center space-y-5">
              {/* Nome & Edição */}
              <div className="w-full flex items-center justify-between gap-2 pb-3 border-b border-[var(--app-border)]">
                {isRenaming ? (
                  <form onSubmit={handleSaveName} className="flex items-center gap-2 w-full">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      maxLength={28}
                      autoFocus
                      placeholder="Nome do mascote"
                      className="flex-1 min-h-[44px] px-3 rounded-xl bg-[var(--app-bg)] border border-[var(--app-primary)] text-sm font-bold text-[var(--app-text)] outline-none"
                    />
                    <button
                      type="submit"
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--app-primary)] text-white flex items-center justify-center cursor-pointer"
                      aria-label="Salvar nome"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsRenaming(false);
                        setDraftName(currentPet.name);
                      }}
                      className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--app-border)] text-[var(--app-text-muted)] flex items-center justify-center cursor-pointer"
                      aria-label="Cancelar"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="text-left min-w-0">
                      <h2 className="text-xl font-black text-[var(--app-text)] truncate">
                        {currentPet.name}
                      </h2>
                      <p className="text-xs text-[var(--app-text-muted)] truncate">
                        {activeDef.nome} · {stageInfo.stageName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsRenaming(true)}
                      className="min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] hover:bg-[var(--app-card-secondary)] text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5 shrink-0 cursor-pointer"
                      title="Renomear mascote"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Renomear</span>
                    </button>
                  </>
                )}
              </div>

              {/* Palco 3D com clique interativo */}
              <div
                onClick={handlePlayWithPet}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handlePlayWithPet();
                  }
                }}
                aria-label={`Fazer carinho em ${currentPet.name}`}
                className="w-full py-4 rounded-3xl bg-[radial-gradient(circle_at_center,rgba(232,93,4,0.12),transparent_70%)] border border-[var(--app-border)]/70 flex flex-col items-center justify-center cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]"
              >
                <Pet3DView
                  pet={currentPet}
                  size="hero"
                  isJoyful={isJoyful}
                  onPetClick={handlePlayWithPet}
                />
                <span className="text-[11px] font-semibold text-[var(--app-text-muted)] mt-2">
                  Toque no mascote para fazer carinho
                </span>
              </div>

              {/* Humor e Barra de EXP */}
              <div className="w-full space-y-3 pt-1 text-left">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[var(--app-text)]">Estado atual</span>
                  <span className="text-[var(--app-text-muted)] font-medium">{moodText}</span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[var(--app-text)]">
                      Evolução · Nível {currentPet.level}
                    </span>
                    <span className="font-mono text-[var(--app-primary)]">
                      {currentPet.exp || 0} / {currentPet.maxExp || 100} EXP
                    </span>
                  </div>
                  <ProgressBar value={expPercent} variant="primary" />
                </div>

                <p className="text-xs text-[var(--app-text-muted)] pt-1 border-t border-[var(--app-border)]">
                  <strong className="text-[var(--app-text)]">Habilidade ativa:</strong>{" "}
                  {activeDef.habilidadePassiva}
                </p>
              </div>
            </section>

            {/* Painel de Vitais, Ações e Alimentação */}
            <div className="lg:col-span-7 space-y-6">
              {/* Indicadores Vitais + Ações Rápidas */}
              <section className="bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--app-border)]">
                  <div>
                    <h3 className="text-base font-black text-[var(--app-text)]">
                      Saúde e Bem-Estar
                    </h3>
                    <p className="text-xs text-[var(--app-text-muted)]">
                      Mantenha seu companheiro nutrido, descansado e motivado.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-500">
                    <Coins className="w-4 h-4" />
                    <span>{user.coins ?? 0} IF Coins</span>
                  </div>
                </div>

                {/* 3 Barras Vitais */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-[var(--app-bg)] border border-[var(--app-border)] space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5 text-[var(--app-text)]">
                        <Utensils className="w-3.5 h-3.5 text-amber-500" />
                        Saciedade
                      </span>
                      <span className="font-mono text-[var(--app-text)]">{hunger}%</span>
                    </div>
                    <ProgressBar value={hunger} variant={hunger < 35 ? "amber" : "success"} size="sm" />
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--app-bg)] border border-[var(--app-border)] space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5 text-[var(--app-text)]">
                        <Heart className="w-3.5 h-3.5 text-rose-500" />
                        Felicidade
                      </span>
                      <span className="font-mono text-[var(--app-text)]">{happiness}%</span>
                    </div>
                    <ProgressBar value={happiness} variant="primary" size="sm" />
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--app-bg)] border border-[var(--app-border)] space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5 text-[var(--app-text)]">
                        <Zap className="w-3.5 h-3.5 text-blue-500" />
                        Energia
                      </span>
                      <span className="font-mono text-[var(--app-text)]">{energy}%</span>
                    </div>
                    <ProgressBar value={energy} variant={energy < 30 ? "amber" : "primary"} size="sm" />
                  </div>
                </div>

                {/* Botões Principais de Cuidado */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Button
                    variant="primary"
                    onClick={handlePlayWithPet}
                    leftIcon={<Heart className="w-4 h-4" />}
                  >
                    Brincar (+Felicidade)
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={handleRestPet}
                    leftIcon={<Moon className="w-4 h-4" />}
                  >
                    Descansar (+Energia)
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleFeedMeal(MEAL_OPTIONS[0])}
                    disabled={remainingSnackSeconds > 0 || hunger >= 100}
                    leftIcon={<Utensils className="w-4 h-4" />}
                  >
                    {remainingSnackSeconds > 0
                      ? `Fruta (${remainingSnackSeconds}s)`
                      : "Fruta Grátis"}
                  </Button>
                </div>
              </section>

              {/* Refeições e Nutrição */}
              <section className="bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--app-border)]">
                  <div>
                    <h3 className="text-base font-black text-[var(--app-text)]">
                      Alimentação & Treino de EXP
                    </h3>
                    <p className="text-xs text-[var(--app-text-muted)]">
                      Refeições nutritivas aceleram o ganho de EXP para desbloquear novos estágios.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[var(--app-text-muted)]">
                    {currentPet.totalMeals || 0} refeições
                  </span>
                </div>

                <div className="divide-y divide-[var(--app-border)]">
                  {MEAL_OPTIONS.map((meal) => {
                    const isFreeOnCooldown = meal.cost === 0 && remainingSnackSeconds > 0;
                    const cantAfford = meal.cost > 0 && (user.coins ?? 0) < meal.cost;

                    return (
                      <div
                        key={meal.id}
                        className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-[var(--app-text)]">{meal.name}</h4>
                          <p className="text-xs text-[var(--app-text-muted)]">{meal.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleFeedMeal(meal)}
                          disabled={isFreeOnCooldown || cantAfford}
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black transition shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            meal.cost === 0
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                              : "bg-amber-500 hover:bg-amber-600 text-slate-950"
                          }`}
                        >
                          {meal.cost === 0
                            ? isFreeOnCooldown
                              ? `Aguarde ${remainingSnackSeconds}s`
                              : "Oferecer Grátis"
                            : `Servir · ${meal.cost} IF Coins`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Acessórios & Estudar Juntos */}
              <section className="bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl p-6 space-y-4">
                <div className="space-y-2">
                  <h3 className="text-sm font-black text-[var(--app-text)]">
                    Estilo do Mascote
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {ACCESSORIES.map((acc) => {
                      const isCurrent = (currentPet.customAccessory || "none") === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => handleSelectAccessory(acc.id)}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            isCurrent
                              ? "bg-[var(--app-primary)] text-white border-[var(--app-primary)]"
                              : "bg-[var(--app-bg)] text-[var(--app-text)] border-[var(--app-border)] hover:bg-[var(--app-card-secondary)]"
                          }`}
                        >
                          {acc.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {onNavigate && (
                  <div className="pt-4 border-t border-[var(--app-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-[var(--app-text-muted)]">
                      Ganhe mais IF Coins e evolua junto com {currentPet.name} estudando nas suas disciplinas.
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onNavigate("estudar", "materias")}
                        leftIcon={<BookOpen className="w-3.5 h-3.5" />}
                      >
                        Estudar Agora
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onNavigate("games", "quiz_battle")}
                        leftIcon={<Gamepad2 className="w-3.5 h-3.5" />}
                      >
                        Jogar Quiz
                      </Button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* SEÇÃO 2: TROCAR & ADOTAR MASCOTES */}
        {activeSection === "mascotes" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--app-border)]">
              <div>
                <h2 className="text-lg font-black text-[var(--app-text)]">
                  Berçário Oficial de Mascotes 3D
                </h2>
                <p className="text-xs text-[var(--app-text-muted)]">
                  Cada espécie concede uma habilidade passiva exclusiva para sua jornada de estudos.
                </p>
              </div>
              <div className="text-xs font-mono font-bold text-amber-500 flex items-center gap-1.5">
                <Coins className="w-4 h-4" />
                <span>Saldo disponível: {user.coins ?? 0} IF Coins</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {OFFICIAL_PET_CATALOG.map((item) => {
                const isActive = activeSpeciesId === item.id;
                const isUnlocked =
                  item.custoMoedas === 0 ||
                  currentPet.unlockedPets?.includes(item.id as PetType);

                return (
                  <div
                    key={item.id}
                    className={`p-5 rounded-3xl border flex flex-col justify-between space-y-4 transition ${
                      isActive
                        ? "bg-[var(--app-primary)]/5 border-[var(--app-primary)]"
                        : "bg-[var(--app-card)] border-[var(--app-border)]"
                    }`}
                  >
                    <div className="space-y-3 text-center">
                      <div className="w-28 h-28 mx-auto rounded-2xl bg-[var(--app-bg)] border border-[var(--app-border)] flex items-center justify-center overflow-hidden">
                        <Pet3DView
                          petType={item.id}
                          petName={item.nome}
                          size="sm"
                          className="w-full h-full"
                        />
                      </div>

                      <div>
                        <p className="text-[11px] font-bold text-[var(--app-primary)]">
                          {item.tituloBadge}
                        </p>
                        <h3 className="text-base font-black text-[var(--app-text)]">{item.nome}</h3>
                      </div>

                      <p className="text-xs text-[var(--app-text-muted)] leading-relaxed">
                        {item.descricao}
                      </p>

                      <p className="text-[11px] font-semibold text-[var(--app-text)] pt-2 border-t border-[var(--app-border)]">
                        {item.habilidadePassiva}
                      </p>
                    </div>

                    {isActive ? (
                      <div className="min-h-[44px] rounded-xl bg-[var(--app-primary)]/15 text-[var(--app-primary)] text-xs font-black flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" />
                        <span>Companheiro Ativo</span>
                      </div>
                    ) : isUnlocked ? (
                      <Button
                        variant="primary"
                        fullWidth
                        onClick={() => handleEquipSpecies(item.id)}
                      >
                        Equipar Mascote
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        fullWidth
                        disabled={(user.coins ?? 0) < item.custoMoedas}
                        onClick={() => handleAdoptSpecies(item.id, item.custoMoedas)}
                      >
                        Adotar · {item.custoMoedas} IF Coins
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SEÇÃO 3: EVOLUÇÃO & BÔNUS */}
        {activeSection === "evolucao" && (
          <div className="space-y-6">
            <div className="bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[var(--app-primary)]">
                  Estágio {stageInfo.stageNumber} de 4 · {activeDef.nome}
                </p>
                <h2 className="text-xl font-black text-[var(--app-text)]">
                  {currentPet.name} — {stageInfo.stageName}
                </h2>
                <p className="text-xs text-[var(--app-text-muted)]">
                  Bônus ativo: {stageInfo.buffDescription}
                </p>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <span className="text-xs text-[var(--app-text-muted)] block">Nível Atual</span>
                <span className="text-2xl font-black font-mono text-[var(--app-primary)]">
                  Nível {currentPet.level}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {evolutionMilestones.map((stage) => {
                const unlocked = currentPet.level >= stage.minLevel;
                const isCurrent = stageInfo.stageNumber === stage.stageNumber;

                return (
                  <div
                    key={stage.stageNumber}
                    className={`p-5 rounded-3xl border space-y-2.5 ${
                      isCurrent
                        ? "bg-[var(--app-primary)]/5 border-[var(--app-primary)]"
                        : unlocked
                        ? "bg-[var(--app-card)] border-[var(--app-border)]"
                        : "bg-[var(--app-card-secondary)]/40 border-[var(--app-border)] opacity-75"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-[var(--app-primary)]">
                        Estágio {stage.stageNumber} · Nível {stage.minLevel}+
                      </span>
                      {unlocked ? (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <Shield className="w-3.5 h-3.5" />
                          {isCurrent ? "Estágio Atual" : "Desbloqueado"}
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-[var(--app-text-muted)] flex items-center gap-1">
                          <Lock className="w-3.5 h-3.5" />
                          Faltam {stage.minLevel - currentPet.level} níveis
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-3xl" aria-hidden="true">
                        {stage.avatarEmoji}
                      </span>
                      <div>
                        <h3 className="text-base font-black text-[var(--app-text)]">
                          {stage.stageName}
                        </h3>
                        <p className="text-xs text-[var(--app-text-muted)]">
                          {stage.buffDescription}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-[var(--app-card)] border border-[var(--app-border)] rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[var(--app-text-muted)]">
                Alimente, brinque com seu mascote ou acesse o berçário para equipar espécies com outras habilidades.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveSection("cuidar")}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Voltar aos Cuidados
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
