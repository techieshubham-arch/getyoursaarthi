"use client";

import type { ProfileAnswers } from "./questionnaire";

export interface DemoStudentDetails {
  name: string;
  email: string;
  phone: string;
  gender: "MALE" | "FEMALE";
  hostel: string;
  rollNumber: string;
  photoUrl: string | null;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  submittedAt: string;
}

const KEYS = {
  demoUser: "getyoursaarthi-demo-user",
  onboardingDraft: "getyoursaarthi-onboarding-draft",
  questionnaireDraft: "getyoursaarthi-questionnaire-draft",
  savedProfile: "getyoursaarthi-saved-profile",
} as const;

export function readDemoUser(): DemoStudentDetails | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEYS.demoUser);
    return raw ? (JSON.parse(raw) as DemoStudentDetails) : null;
  } catch {
    return null;
  }
}

export function saveDemoUser(user: DemoStudentDetails) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEYS.demoUser, JSON.stringify(user));
    window.dispatchEvent(new Event("saarthi-demo-updated"));
  } catch {
    // ignore storage quota errors
  }
}

export function clearDemoUser() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEYS.demoUser);
    window.dispatchEvent(new Event("saarthi-demo-updated"));
  } catch {
    // ignore
  }
}

export interface OnboardingDraft {
  name: string;
  phone: string;
  gender: "MALE" | "FEMALE";
  hostel: string;
  rollNumber: string;
}

export function readOnboardingDraft(): OnboardingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEYS.onboardingDraft);
    return raw ? (JSON.parse(raw) as OnboardingDraft) : null;
  } catch {
    return null;
  }
}

export function saveOnboardingDraft(draft: OnboardingDraft) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEYS.onboardingDraft, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export function clearOnboardingDraft() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEYS.onboardingDraft);
  } catch {
    // ignore
  }
}

export interface QuestionnaireDraft {
  stepIndex: number;
  answers: ProfileAnswers;
}

function questionnaireDraftKey(userId?: string): string {
  return userId ? `${KEYS.questionnaireDraft}:${userId}` : KEYS.questionnaireDraft;
}

export function readQuestionnaireDraft(userId?: string): QuestionnaireDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(questionnaireDraftKey(userId));
    return raw ? (JSON.parse(raw) as QuestionnaireDraft) : null;
  } catch {
    return null;
  }
}

export function saveQuestionnaireDraft(draft: QuestionnaireDraft, userId?: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(questionnaireDraftKey(userId), JSON.stringify(draft));
  } catch {
    // ignore
  }
}

export function clearQuestionnaireDraft(userId?: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(questionnaireDraftKey(userId));
    // Also clean legacy unscoped key if present
    window.localStorage.removeItem(KEYS.questionnaireDraft);
  } catch {
    // ignore
  }
}

export function readSavedProfile(): ProfileAnswers | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEYS.savedProfile);
    return raw ? (JSON.parse(raw) as ProfileAnswers) : null;
  } catch {
    return null;
  }
}

export function saveMockProfile(answers: ProfileAnswers) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEYS.savedProfile, JSON.stringify(answers));
  } catch {
    // ignore
  }
}
