export default function RootLoading() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text-primary)]"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-[var(--border)] border-t-[var(--accent-coral)]" />
        <p className="text-xs font-semibold text-[var(--text-muted)]">Loading...</p>
      </div>
    </div>
  );
}
