"use client";

import { motion } from "framer-motion";
import { scoreTone } from "@/lib/utils";

interface MatchRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function MatchRing({
  score,
  size = 62,
  strokeWidth = 6,
  label,
}: MatchRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const tone = scoreTone(clamped);
  const strokeColor =
    tone === "high"
      ? "var(--success)"
      : tone === "medium"
        ? "var(--accent-amber)"
        : "var(--accent-coral)";

  return (
    <div
      className="relative inline-flex shrink-0 flex-col items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`${clamped}% match${label ? ` (${label})` : ""}`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-subtle)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-display text-sm font-extrabold tabular-nums text-[var(--text-primary)]">
          {clamped}%
        </span>
        {label && (
          <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
