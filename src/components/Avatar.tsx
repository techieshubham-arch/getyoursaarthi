import Image from "next/image";
import { cn, formatInitials } from "@/lib/utils";

const BG_PALETTES = [
  "bg-[#FFE6DC] text-[#B84523]",
  "bg-[#E3F2FD] text-[#1565C0]",
  "bg-[#F3E5F5] text-[#6A1B9A]",
  "bg-[#FFF8E1] text-[#A16207]",
  "bg-[#E8F5E9] text-[#2E7D32]",
];

function pickPalette(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % BG_PALETTES.length;
  }
  return BG_PALETTES[Math.abs(hash) % BG_PALETTES.length];
}

export function Avatar({
  name,
  photoUrl,
  size = "md",
  className,
}: {
  name: string;
  photoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims =
    size === "sm"
      ? "h-9 w-9 text-xs"
      : size === "lg"
        ? "h-16 w-16 text-xl"
        : "h-12 w-12 text-sm";

  const px = size === "sm" ? 36 : size === "lg" ? 64 : 48;

  if (photoUrl) {
    return (
      <Image
        src={photoUrl}
        alt={name}
        width={px}
        height={px}
        unoptimized={photoUrl.startsWith("data:")}
        className={cn(
          "shrink-0 rounded-2xl border border-[var(--color-border)] object-cover",
          dims,
          className
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-2xl font-display font-extrabold",
        pickPalette(name),
        dims,
        className
      )}
    >
      {formatInitials(name) || "GS"}
    </div>
  );
}
