import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function sanitizeRollDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, 9);
}

export function normalizeRollNumber(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidRollNumber(value: string): boolean {
  return /^\d{9}$/.test(value);
}

export function sanitizeIndianPhoneDigits(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function isValidIndianPhone(digits: string): boolean {
  return /^[6-9]\d{9}$/.test(digits);
}

export function normalizePhone(value: string): string {
  const digits = sanitizeIndianPhoneDigits(value);
  return isValidIndianPhone(digits) ? `+91${digits}` : digits;
}

export function formatInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function scoreTone(score: number): "high" | "medium" | "low" {
  if (score >= 80) return "high";
  if (score >= 60) return "medium";
  return "low";
}
