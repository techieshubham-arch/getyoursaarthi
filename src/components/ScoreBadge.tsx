import { cn, scoreTone } from "@/lib/utils";

export function ScoreBadge({
  score,
  label,
  className,
}: {
  score: number;
  label?: string;
  className?: string;
}) {
  const tone = scoreTone(score);
  return (
    <div
      className={cn(
        "inline-flex flex-col items-center justify-center rounded-2xl px-3 py-1.5 font-display font-extrabold leading-none",
        tone === "high" && "bg-[var(--color-success-soft)] text-[var(--color-success)]",
        tone === "medium" && "bg-[var(--color-coral-soft)] text-[var(--color-coral-hover)]",
        tone === "low" && "bg-[var(--color-warning-soft)] text-[var(--color-warning)]",
        className
      )}
    >
      <span className="text-lg">{score}%</span>
      {label && <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wide opacity-80">{label}</span>}
    </div>
  );
}
