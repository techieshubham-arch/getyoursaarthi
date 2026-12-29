"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, ShieldAlert, Sparkles } from "lucide-react";
import {
  QUESTIONS,
  SET_B_QUESTIONS,
  type InterestValue,
  type ProfileAnswers,
  type SetBQuestionKey,
  type SingleQuestionKey,
} from "@/lib/questionnaire";
import { cn } from "@/lib/utils";

interface QuestionnaireFormProps {
  initial: ProfileAnswers | null;
}

const DEFAULT_SET_A: ProfileAnswers["setA"] = {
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
};

const DEFAULT_SET_B: ProfileAnswers["setB"] = {
  sleepNormal: [],
  cleaning: [],
  lightNoise: "ANY",
  smoking: "ANY",
  drinking: "ANY",
  visitors: "ANY",
  food: "ANY",
  year: "ANY",
  course: "ANY",
};

export function QuestionnaireForm({ initial }: QuestionnaireFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<"A" | "B">("A");
  const [setA, setSetA] = useState<ProfileAnswers["setA"]>(
    initial?.setA ?? DEFAULT_SET_A
  );
  const [setB, setSetB] = useState<ProfileAnswers["setB"]>(
    initial?.setB ?? DEFAULT_SET_B
  );
  const [dealbreakers, setDealbreakers] = useState<SetBQuestionKey[]>(
    initial?.dealbreakers ?? []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const singleKeysComplete = QUESTIONS.filter((q) => !q.isMultiInterests).every(
    (q) => Boolean(setA[q.key as SingleQuestionKey])
  );

  function toggleInterest(val: InterestValue) {
    setSetA((prev) => {
      const exists = prev.interests.includes(val);
      if (exists) {
        return { ...prev, interests: prev.interests.filter((x) => x !== val) };
      }
      if (prev.interests.length >= 3) return prev;
      return { ...prev, interests: [...prev.interests, val] };
    });
  }

  function setBAny(key: SetBQuestionKey) {
    setSetB((prev) => ({ ...prev, [key]: "ANY" }));
    setDealbreakers((prev) => prev.filter((k) => k !== key));
  }

  function toggleSetBOption(key: SetBQuestionKey, value: string, maxOptions: number, required: boolean) {
    setSetB((prev) => {
      const current = prev[key];
      const list = Array.isArray(current) ? [...current] : [];
      const exists = list.includes(value);
      let next: string[];
      if (exists) {
        next = list.filter((x) => x !== value);
      } else {
        if (required && list.length + 1 >= maxOptions) {
          // Prevent selecting every option on required sleep/cleanliness
          return prev;
        }
        next = [...list, value];
      }
      if (next.length === 0) {
        if (required) return { ...prev, [key]: [] };
        setDealbreakers((d) => d.filter((k) => k !== key));
        return { ...prev, [key]: "ANY" };
      }
      return { ...prev, [key]: next };
    });
  }

  function toggleDealbreaker(key: SetBQuestionKey) {
    const pref = setB[key];
    if (pref === "ANY" || !Array.isArray(pref) || pref.length === 0) return;
    setDealbreakers((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setA, setB, dealbreakers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save questionnaire.");
      router.push("/feed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save form.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-1.5 shadow-xs border border-[var(--color-border)]">
        <button
          type="button"
          onClick={() => setStep("A")}
          className={cn(
            "rounded-xl py-2.5 text-sm font-extrabold transition",
            step === "A"
              ? "bg-[var(--color-navy)] text-white"
              : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]"
          )}
        >
          1. Set A — About Me (15)
        </button>
        <button
          type="button"
          onClick={() => {
            if (!singleKeysComplete) {
              setError("Please answer all required questions in Set A first.");
              return;
            }
            setError(null);
            setStep("B");
          }}
          className={cn(
            "rounded-xl py-2.5 text-sm font-extrabold transition",
            step === "B"
              ? "bg-[var(--color-coral)] text-white"
              : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]"
          )}
        >
          2. Set B — What I Want (9)
        </button>
      </div>

      {step === "A" ? (
        <div className="space-y-4">
          {QUESTIONS.map((q) => (
            <section key={q.key} className="saarthi-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-coral)]">
                    Q{q.id} · Weight {q.weight}
                  </span>
                  <h2 className="mt-0.5 font-display text-lg font-extrabold text-[var(--color-navy)]">
                    {q.title}
                  </h2>
                  <p className="text-sm text-[var(--color-text-muted)]">{q.promptA}</p>
                </div>

                {q.hiddenFromOthers && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-purple-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--color-purple)]">
                    <Lock className="h-3 w-3" />
                    Private · Never shown
                  </span>
                )}
              </div>

              {q.isMultiInterests ? (
                <div className="mt-4">
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => {
                      const selected = setA.interests.includes(opt.value as InterestValue);
                      const disabled = !selected && setA.interests.length >= 3;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={disabled}
                          onClick={() => toggleInterest(opt.value as InterestValue)}
                          className={cn(
                            "rounded-full border-2 px-3.5 py-1.5 text-sm font-semibold transition",
                            selected
                              ? "border-[var(--color-coral)] bg-[var(--color-coral-soft)] text-[var(--color-coral-hover)]"
                              : "border-[var(--color-border)] bg-white text-[var(--color-navy)] hover:border-[var(--color-border-strong)] disabled:opacity-45"
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    {setA.interests.length}/3 selected (optional — skipped if either student picks none)
                  </p>
                </div>
              ) : (
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  {q.options.map((opt) => {
                    const key = q.key as SingleQuestionKey;
                    const selected = setA[key] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setSetA((prev) => ({ ...prev, [key]: opt.value }))
                        }
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm font-semibold transition",
                          selected
                            ? "border-[var(--color-navy)] bg-[var(--color-navy)] text-white"
                            : "border-[var(--color-border)] bg-white text-[var(--color-navy)] hover:border-[var(--color-border-strong)]"
                        )}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          ))}

          {error && (
            <p className="rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (!singleKeysComplete) {
                  setError("Please answer all 14 required questions (interests are optional).");
                  return;
                }
                setError(null);
                setStep("B");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="saarthi-btn-primary px-7 py-3 text-sm"
            >
              Continue to Set B (Preferences)
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-sky-soft)] p-4 text-sm text-[var(--color-navy)]">
            <strong>Pick what you’re okay living with.</strong> Select one or
            more options, or choose <strong>Any</strong> (except sleep &
            cleanliness, which are required). Toggle <strong>Dealbreaker</strong>{" "}
            for strict must-haves.
          </div>

          {SET_B_QUESTIONS.map((q) => {
            const key = q.key as SetBQuestionKey;
            const current = setB[key];
            const isAny = current === "ANY";
            const selectedArr = Array.isArray(current) ? current : [];
            const isDealbreaker = dealbreakers.includes(key);
            const required = Boolean(q.requiredInSetB);

            return (
              <section key={key} className="saarthi-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--color-coral)]">
                      Q{q.id} · Weight {q.weight} {required ? "· Required" : ""}
                    </span>
                    <h2 className="mt-0.5 font-display text-lg font-extrabold text-[var(--color-navy)]">
                      {q.title}
                    </h2>
                    <p className="text-sm text-[var(--color-text-muted)]">{q.promptB}</p>
                  </div>

                  <button
                    type="button"
                    disabled={isAny || selectedArr.length === 0}
                    onClick={() => toggleDealbreaker(key)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-extrabold transition disabled:opacity-40",
                      isDealbreaker
                        ? "border-[var(--color-danger)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                        : "border-[var(--color-border)] bg-white text-[var(--color-text-muted)] hover:border-[var(--color-danger)]"
                    )}
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {isDealbreaker ? "Dealbreaker ON" : "Mark dealbreaker"}
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {q.options.map((opt) => {
                    const selected = selectedArr.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          toggleSetBOption(key, opt.value, q.options.length, required)
                        }
                        className={cn(
                          "rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition",
                          selected
                            ? "border-[var(--color-coral)] bg-[var(--color-coral-soft)] text-[var(--color-coral-hover)]"
                            : "border-[var(--color-border)] bg-white text-[var(--color-navy)] hover:border-[var(--color-border-strong)]"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}

                  {!required && (
                    <button
                      type="button"
                      onClick={() => setBAny(key)}
                      className={cn(
                        "rounded-xl border-2 px-3.5 py-2 text-sm font-bold transition",
                        isAny
                          ? "border-[var(--color-navy)] bg-[var(--color-navy)] text-white"
                          : "border-[var(--color-border)] bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
                      )}
                    >
                      Any
                    </button>
                  )}
                </div>

                {required && (
                  <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                    Sleep and cleanliness preferences cannot be &ldquo;Any&rdquo; (pick at least 1, leave at least 1 unselected).
                  </p>
                )}
              </section>
            );
          })}

          {error && (
            <p className="rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep("A")}
              className="saarthi-btn-secondary px-5 py-3 text-sm"
            >
              Back to Set A
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="saarthi-btn-primary inline-flex items-center gap-2 px-7 py-3 text-sm disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {saving ? "Saving..." : "Save & View Matches"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
