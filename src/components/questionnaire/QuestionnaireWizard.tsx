"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  QUESTIONS,
  SET_B_QUESTIONS,
  profileAnswersSchema,
  type InterestValue,
  type ProfileAnswers,
  type QuestionDef,
  type SetBQuestionKey,
  type SingleQuestionKey,
} from "@/lib/questionnaire";
import {
  clearQuestionnaireDraft,
  readQuestionnaireDraft,
  readSavedProfile,
  saveMockProfile,
  saveQuestionnaireDraft,
} from "@/lib/mock-store";
import { cn } from "@/lib/utils";

interface QuizStep {
  phase: "A" | "B";
  question: QuestionDef;
}

const QUIZ_STEPS: QuizStep[] = [
  ...QUESTIONS.map((q) => ({ phase: "A" as const, question: q })),
  ...SET_B_QUESTIONS.map((q) => ({ phase: "B" as const, question: q })),
];

const EMPTY_ANSWERS: ProfileAnswers = {
  setA: {
    sleepNormal: "",
    cleaning: "",
    lightNoise: "",
    smoking: "",
    drinking: "",
    visitors: "",
    food: "",
    sleepExam: "",
    studyHabit: "",
    year: "",
    religion: "",
    course: "",
    goal: "",
    interests: [],
    outings: "",
  },
  setB: {
    sleepNormal: [],
    cleaning: [],
    lightNoise: "ANY",
    smoking: "ANY",
    drinking: "ANY",
    visitors: "ANY",
    food: "ANY",
    year: "ANY",
    course: "ANY",
  },
  dealbreakers: [],
};

interface QuestionnaireWizardProps {
  mode: "live" | "preview";
  userId?: string;
  initial: ProfileAnswers | null;
}

export function QuestionnaireWizard({
  mode,
  userId,
  initial,
}: QuestionnaireWizardProps) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<ProfileAnswers>(initial ?? EMPTY_ANSWERS);
  const [savedFlag, setSavedFlag] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const [justPickedValue, setJustPickedValue] = useState<string | null>(null);
  const [milestoneBanner, setMilestoneBanner] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  // Restore saved progress on mount (scoped per user so shared browsers never mix drafts)
  useEffect(() => {
    const draft = readQuestionnaireDraft(userId);
    if (draft?.answers) {
      setAnswers(draft.answers);
      const bounded = Math.max(0, Math.min(QUIZ_STEPS.length - 1, draft.stepIndex));
      setStepIndex(bounded);
    } else if (!initial && mode === "preview") {
      const prev = readSavedProfile();
      if (prev) setAnswers(prev);
    }
    setHydrated(true);
  }, [initial, mode, userId]);

  // Persist draft automatically after every change
  useEffect(() => {
    if (!hydrated) return;
    saveQuestionnaireDraft({ stepIndex, answers }, userId);
    setSavedFlag(true);
    const t = window.setTimeout(() => setSavedFlag(false), 1400);
    return () => window.clearTimeout(t);
  }, [hydrated, stepIndex, answers, userId]);

  const current = QUIZ_STEPS[stepIndex];
  const isPhaseA = current.phase === "A";
  const q = current.question;
  const totalSteps = QUIZ_STEPS.length;
  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  function canAdvance(): boolean {
    if (isPhaseA) {
      if (q.isMultiInterests) return true; // optional up to 3
      return Boolean(answers.setA[q.key as SingleQuestionKey]);
    }
    const key = q.key as SetBQuestionKey;
    const pref = answers.setB[key];
    if (q.requiredInSetB) {
      return Array.isArray(pref) && pref.length > 0 && pref.length < q.options.length;
    }
    return pref === "ANY" || (Array.isArray(pref) && pref.length > 0);
  }

  function triggerFeedbackPulse() {
    setPulseKey((k) => k + 1);
  }

  function handleSelectA(value: string) {
    setError(null);
    if (q.isMultiInterests) {
      const val = value as InterestValue;
      setAnswers((prev) => {
        const exists = prev.setA.interests.includes(val);
        if (exists) {
          return {
            ...prev,
            setA: {
              ...prev.setA,
              interests: prev.setA.interests.filter((x) => x !== val),
            },
          };
        }
        if (prev.setA.interests.length >= 3) return prev;
        triggerFeedbackPulse();
        return {
          ...prev,
          setA: { ...prev.setA, interests: [...prev.setA.interests, val] },
        };
      });
      return;
    }

    const key = q.key as SingleQuestionKey;
    setAnswers((prev) => ({
      ...prev,
      setA: { ...prev.setA, [key]: value },
    }));
    setJustPickedValue(value);
    triggerFeedbackPulse();

    // Auto-advance smoothly after a crisp confirmation pulse
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    if (stepIndex < totalSteps - 1) {
      advanceTimerRef.current = window.setTimeout(() => {
        setJustPickedValue(null);
        setDirection(1);
        const nextIndex = stepIndex + 1;
        if (stepIndex === QUESTIONS.length - 1 && nextIndex === QUESTIONS.length) {
          setMilestoneBanner(true);
          window.setTimeout(() => setMilestoneBanner(false), 2600);
        }
        setStepIndex(nextIndex);
      }, 280);
    } else {
      advanceTimerRef.current = window.setTimeout(() => setJustPickedValue(null), 280);
    }
  }

  function handleSelectBAny() {
    setError(null);
    const key = q.key as SetBQuestionKey;
    setAnswers((prev) => ({
      ...prev,
      setB: { ...prev.setB, [key]: "ANY" },
      dealbreakers: prev.dealbreakers.filter((k) => k !== key),
    }));
  }

  function handleToggleBOption(value: string) {
    setError(null);
    const key = q.key as SetBQuestionKey;
    const required = Boolean(q.requiredInSetB);
    const maxOpts = q.options.length;

    setAnswers((prev) => {
      const currentVal = prev.setB[key];
      const list = Array.isArray(currentVal) ? [...currentVal] : [];
      const exists = list.includes(value);
      let next: string[];

      if (exists) {
        next = list.filter((x) => x !== value);
      } else {
        if (required && list.length + 1 >= maxOpts) {
          setError(
            `${q.title} cannot be "Any" — leave at least one option unselected.`
          );
          return prev;
        }
        next = [...list, value];
      }

      if (next.length === 0) {
        if (required) {
          return {
            ...prev,
            setB: { ...prev.setB, [key]: [] },
            dealbreakers: prev.dealbreakers.filter((k) => k !== key),
          };
        }
        return {
          ...prev,
          setB: { ...prev.setB, [key]: "ANY" },
          dealbreakers: prev.dealbreakers.filter((k) => k !== key),
        };
      }

      return {
        ...prev,
        setB: { ...prev.setB, [key]: next },
      };
    });
  }

  function handleToggleMustHave() {
    const key = q.key as SetBQuestionKey;
    const pref = answers.setB[key];
    if (pref === "ANY" || !Array.isArray(pref) || pref.length === 0) return;

    setAnswers((prev) => ({
      ...prev,
      dealbreakers: prev.dealbreakers.includes(key)
        ? prev.dealbreakers.filter((k) => k !== key)
        : [...prev.dealbreakers, key],
    }));
  }

  function goBack() {
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    setJustPickedValue(null);
    if (stepIndex === 0) return;
    setError(null);
    setDirection(-1);
    setStepIndex((i) => Math.max(0, i - 1));
  }

  async function goNext() {
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    setJustPickedValue(null);
    setError(null);
    if (!canAdvance()) {
      setError(
        q.requiredInSetB && !isPhaseA
          ? `Pick at least one option for ${q.title} (cannot be "Any").`
          : "Choose an answer to continue."
      );
      return;
    }

    if (stepIndex < totalSteps - 1) {
      triggerFeedbackPulse();
      setDirection(1);
      const nextIndex = stepIndex + 1;
      if (stepIndex === QUESTIONS.length - 1 && nextIndex === QUESTIONS.length) {
        setMilestoneBanner(true);
        window.setTimeout(() => setMilestoneBanner(false), 2600);
      }
      setStepIndex(nextIndex);
      return;
    }

    // Final submit
    const parsed = profileAnswersSchema.safeParse(answers);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please review your answers.");
      return;
    }

    setCelebrating(true);
    setSaving(true);
    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 700));
        saveMockProfile(parsed.data);
        clearQuestionnaireDraft(userId);
        router.push("/feed");
        return;
      }

      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save your answers.");
      await new Promise((r) => window.setTimeout(r, 550));
      clearQuestionnaireDraft(userId);
      router.push("/feed");
      router.refresh();
    } catch (err) {
      setCelebrating(false);
      setError(err instanceof Error ? err.message : "Could not save your answers.");
    } finally {
      setSaving(false);
    }
  }

  const setBKey = q.key as SetBQuestionKey;
  const setBVal = answers.setB[setBKey];
  const isSetBAny = !isPhaseA && setBVal === "ANY";
  const setBSelected = !isPhaseA && Array.isArray(setBVal) ? setBVal : [];
  const isMustHave = !isPhaseA && answers.dealbreakers.includes(setBKey);

  return (
    <div className="space-y-5">
      {/* Top progress strip */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "rounded-full px-2.5 py-1",
                isPhaseA
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "bg-[var(--accent-coral)] text-white dark:text-[#121226]"
              )}
            >
              {isPhaseA ? "Part 1 · About me" : "Part 2 · What I'm looking for"}
            </span>
            <span className="tabular-nums text-[var(--text-muted)]">
              {stepIndex + 1} / {totalSteps}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!isPhaseA && answers.dealbreakers.length >= 3 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--warning)]">
                <ShieldAlert className="h-3 w-3" />
                {answers.dealbreakers.length} must-haves on
              </span>
            )}
            <AnimatePresence mode="wait">
              {pulseKey > 0 && (
                <motion.span
                  key={pulseKey}
                  initial={{ opacity: 0, y: 6, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.9 }}
                  transition={{ type: "spring", stiffness: 450, damping: 24 }}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--success)]"
                >
                  <Check className="h-3 w-3" /> Got it!
                </motion.span>
              )}
            </AnimatePresence>
            <span className="text-[var(--text-muted)]">
              {savedFlag ? "Progress saved ✓" : "Auto-saves as you go"}
            </span>
          </div>
        </div>

        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)] border border-[var(--border)]"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Questionnaire progress"
        >
          <motion.div
            className="h-full rounded-full bg-[var(--accent-amber)]"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: "spring", stiffness: 180, damping: 24 }}
          />
        </div>

        {/* Part 1 -> Part 2 milestone celebration pill */}
        <AnimatePresence>
          {milestoneBanner && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              className="flex items-center justify-center gap-2 rounded-xl border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] px-4 py-2 text-xs font-bold text-[var(--accent-amber)]"
            >
              <Sparkles className="h-4 w-4" />
              Part 1 complete! Now pick what you want in a roommate.
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Centered single question card */}
      <div className="relative mx-auto w-full max-w-2xl">
        {/* Final sparkle burst on submit */}
        <AnimatePresence>
          {celebrating && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
                const rad = (angle * Math.PI) / 180;
                const tx = Math.cos(rad) * 110;
                const ty = Math.sin(rad) * 85;
                return (
                  <motion.span
                    key={angle}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
                    animate={{ x: tx, y: ty, opacity: 0, scale: 1.4 }}
                    transition={{ duration: 0.65, ease: "easeOut" }}
                    className="absolute h-3 w-3 rounded-full"
                    style={{
                      backgroundColor:
                        i % 2 === 0 ? "var(--accent-coral)" : "var(--accent-amber)",
                    }}
                  />
                );
              })}
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={`${current.phase}-${q.key}`}
              initial={{ opacity: 0, x: direction * 28, scale: 0.985 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: direction * -28, scale: 0.985 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="saarthi-card p-6 sm:p-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-coral)]">
                    Q{q.id} · Weight {q.weight}
                    {!isPhaseA && q.requiredInSetB ? " · Required" : ""}
                  </span>
                  <h1 className="mt-1 font-display text-2xl font-extrabold leading-tight">
                    {q.title}
                  </h1>
                  <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                    {isPhaseA ? q.promptA : q.promptB}
                  </p>
                </div>

                {q.hiddenFromOthers && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-purple-soft)] px-2.5 py-1 text-[11px] font-bold text-[#7e57c2] dark:text-[#c4b5fd]">
                    <Lock className="h-3 w-3" />
                    Never shown to others
                  </span>
                )}
              </div>

              {/* Options */}
              {isPhaseA && q.isMultiInterests ? (
                <div className="mt-6">
                  <div className="flex flex-wrap gap-2.5">
                    {q.options.map((opt) => {
                      const selected = answers.setA.interests.includes(
                        opt.value as InterestValue
                      );
                      const disabled =
                        !selected && answers.setA.interests.length >= 3;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={disabled}
                          aria-pressed={selected}
                          onClick={() => handleSelectA(opt.value)}
                          className={cn(
                            "rounded-full border-2 px-4 py-2 text-sm font-bold transition disabled:opacity-40",
                            selected
                              ? "border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--accent-amber)]"
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-xs text-[var(--text-muted)]">
                    {answers.setA.interests.length}/3 picked (optional — skipped
                    if either student picks none)
                  </p>
                </div>
              ) : isPhaseA ? (
                <div className="mt-6 space-y-2.5" role="radiogroup" aria-label={q.title}>
                  {q.options.map((opt) => {
                    const selected =
                      answers.setA[q.key as SingleQuestionKey] === opt.value;
                    const confirming = justPickedValue === opt.value;
                    return (
                      <motion.button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        whileTap={{ scale: 0.98 }}
                        animate={
                          confirming
                            ? { scale: [1, 1.025, 1] }
                            : { scale: 1 }
                        }
                        transition={{ duration: 0.24 }}
                        onClick={() => handleSelectA(opt.value)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-sm font-bold transition-colors",
                          confirming
                            ? "border-[var(--success)] bg-[var(--success-soft)] text-[var(--text-primary)] shadow-xs"
                            : selected
                              ? "border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--text-primary)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                            confirming
                              ? "border-[var(--success)] bg-[var(--success)] text-white"
                              : selected
                                ? "border-[var(--accent-amber)] bg-[var(--accent-amber)] text-white dark:text-[#121226]"
                                : "border-[var(--border-strong)]"
                          )}
                        >
                          {selected && (
                            <motion.span
                              initial={{ scale: 0, rotate: -20 }}
                              animate={{ scale: 1, rotate: 0 }}
                              transition={{ type: "spring", stiffness: 500, damping: 20 }}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </motion.span>
                          )}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  <div className="space-y-2.5">
                    {q.options.map((opt) => {
                      const selected = setBSelected.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleToggleBOption(opt.value)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-sm font-bold transition",
                            selected
                              ? "border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--text-primary)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                          )}
                        >
                          <span>{opt.label}</span>
                          <span
                            className={cn(
                              "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2",
                              selected
                                ? "border-[var(--accent-coral)] bg-[var(--accent-coral)] text-white dark:text-[#121226]"
                                : "border-[var(--border-strong)]"
                            )}
                          >
                            {selected && <Check className="h-3.5 w-3.5" />}
                          </span>
                        </button>
                      );
                    })}

                    {!q.requiredInSetB && (
                      <button
                        type="button"
                        aria-pressed={isSetBAny}
                        onClick={handleSelectBAny}
                        className={cn(
                          "flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold transition",
                          isSetBAny
                            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                            : "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)] hover:border-[var(--border-strong)]"
                        )}
                      >
                        <span>Any — no preference</span>
                        {isSetBAny && <Check className="h-4 w-4" />}
                      </button>
                    )}
                  </div>

                  {/* Must-have toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-bold">
                        <ShieldAlert
                          className={cn(
                            "h-4 w-4",
                            isMustHave
                              ? "text-[var(--danger)]"
                              : "text-[var(--text-muted)]"
                          )}
                        />
                        Must-have (dealbreaker)
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {isSetBAny || setBSelected.length === 0
                          ? "Pick at least one option above to turn this on."
                          : "Only match with roommates who fit this preference."}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isMustHave}
                      disabled={isSetBAny || setBSelected.length === 0}
                      onClick={handleToggleMustHave}
                      className={cn(
                        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-40",
                        isMustHave
                          ? "bg-[var(--danger)]"
                          : "bg-[var(--border-strong)]"
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform",
                          isMustHave ? "translate-x-6" : "translate-x-1"
                        )}
                      />
                    </button>
                  </div>

                  {q.requiredInSetB && (
                    <p className="text-xs text-[var(--text-muted)]">
                      Sleep and cleanliness cannot be &ldquo;Any&rdquo; so every
                      match respects your daily basics.
                    </p>
                  )}
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]"
                >
                  {error}
                </p>
              )}

              {/* Navigation actions */}
              <div className="mt-7 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
                <button
                  type="button"
                  disabled={stepIndex === 0 || saving}
                  onClick={goBack}
                  className="saarthi-btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>

                {stepIndex === totalSteps - 1 ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={goNext}
                    className="saarthi-btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    {saving ? "Finding matches..." : "See my matches"}
                  </button>
                ) : !isPhaseA || q.isMultiInterests ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={goNext}
                    className="saarthi-btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm disabled:opacity-60"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </motion.section>
          </AnimatePresence>
      </div>
    </div>
  );
}
