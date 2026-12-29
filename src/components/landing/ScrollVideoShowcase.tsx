"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";

/**
 * Full-screen pinned scroll-scrubbed video showcase:
 * - Video stays pinned solidly in the viewport (`sticky top-0 h-[100dvh]`) from 0% to 100%.
 * - Every pixel of scroll maps linearly across the FULL duration of /videos/saarthi-story.mp4.
 * - Uses `object-contain` on a matched dark canvas so zero video text is ever cropped.
 * - Guards against `video.seeking` so scrubbing forward and backward stays buttery smooth.
 */
export function ScrollVideoShowcase() {
  const trackRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const targetTimeRef = useRef(0);
  const durationRef = useRef(8);
  const rafRef = useRef<number | null>(null);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Catch cached MP4 metadata that already loaded before mount
  useEffect(() => {
    const v = videoRef.current;
    if (v && v.readyState >= 1) {
      if (Number.isFinite(v.duration) && v.duration > 0) {
        durationRef.current = v.duration;
      }
      setVideoReady(true);
    }
  }, []);

  // Reliable window-scroll -> linear 0..1 progress -> full video duration scrub
  useEffect(() => {
    if (reducedMotion) return;

    const updateProgress = () => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
      const raw = -rect.top / scrollable;
      const clamped = Math.max(0, Math.min(1, raw));
      const safeMax = Math.max(0.1, durationRef.current - 0.02);
      targetTimeRef.current = clamped * safeMax;
      setProgress(clamped);
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);

    const tick = () => {
      const video = videoRef.current;
      if (
        video &&
        video.readyState >= 2 &&
        !video.seeking &&
        Number.isFinite(video.duration)
      ) {
        const diff = targetTimeRef.current - video.currentTime;
        if (Math.abs(diff) > 0.02) {
          // Smooth lerp for silky scrubbing, capped cleanly inside [0, duration]
          const next = video.currentTime + diff * 0.35;
          video.currentTime = Math.max(0, Math.min(durationRef.current - 0.02, next));
        }
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [reducedMotion]);

  function markReady(e: React.SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget;
    if (Number.isFinite(v.duration) && v.duration > 0) {
      durationRef.current = v.duration;
    }
    setVideoReady(true);
  }

  if (reducedMotion) {
    return (
      <section className="relative flex h-[100dvh] w-full items-center justify-center bg-[var(--bg)] pt-16 transition-colors duration-200">
        <video
          src="/videos/saarthi-story.mp4"
          controls
          playsInline
          muted
          onLoadedMetadata={markReady}
          className="h-full w-full object-contain"
        />
      </section>
    );
  }

  const pct = Math.round(progress * 100);
  const showStartHint = progress < 0.08;
  const showEndCta = progress > 0.88;

  return (
    <section
      ref={trackRef}
      aria-label="Full-screen scroll-driven video"
      className="relative h-[420vh] w-full bg-[var(--bg)] transition-colors duration-200"
    >
      {/* Stays pinned solidly at the top of the screen while scrolling through 0% -> 100% */}
      <div className="sticky top-0 flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[var(--bg)] pt-16 transition-colors duration-200">
        <video
          ref={videoRef}
          src="/videos/saarthi-story.mp4"
          muted
          playsInline
          preload="auto"
          onLoadedMetadata={markReady}
          onLoadedData={markReady}
          onCanPlay={markReady}
          className="h-full w-full object-contain"
        />

        {/* Subtle start scroll hint */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-7 flex justify-center transition-opacity duration-300 ${
            showStartHint ? "opacity-100" : "opacity-0"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/90 px-4 py-1.5 text-xs font-bold text-[var(--text-primary)] shadow-md backdrop-blur-md">
            Scroll down to play video
            <ArrowDown className="h-3.5 w-3.5 animate-bounce text-[var(--accent-amber)]" />
          </span>
        </div>

        {/* Clean CTA when the video reaches the end */}
        <div
          className={`absolute inset-x-4 bottom-8 flex justify-center transition-all duration-300 ${
            showEndCta
              ? "translate-y-0 opacity-100"
              : "pointer-events-none translate-y-4 opacity-0"
          }`}
        >
          <Link
            href="/sign-in"
            className="saarthi-btn-primary inline-flex items-center gap-2 px-7 py-3.5 text-sm shadow-2xl sm:text-base"
          >
            Find my Saarthi
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Corner progress indicator */}
        <div className="pointer-events-none absolute right-4 top-20 sm:right-6">
          <span className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/85 px-2.5 py-1 text-[11px] font-bold tabular-nums text-[var(--text-primary)] shadow-xs backdrop-blur-sm">
            {videoReady ? `${pct}%` : "Loading..."}
          </span>
        </div>

        {/* Bottom scrubbing progress bar */}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-[var(--border)]">
          <div
            className="h-full bg-gradient-to-r from-[var(--accent-amber)] to-[var(--accent-coral)] transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </section>
  );
}
