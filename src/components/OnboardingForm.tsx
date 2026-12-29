"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { HOSTELS_BY_GENDER } from "@/lib/constants";
import { Avatar } from "./Avatar";

interface OnboardingFormProps {
  initial: {
    name: string;
    phone: string;
    gender: "MALE" | "FEMALE";
    hostel: string;
    rollNumber: string;
    photoUrl: string | null;
  };
  cloudinaryEnabled: boolean;
}

export function OnboardingForm({ initial, cloudinaryEnabled }: OnboardingFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [phone, setPhone] = useState(initial.phone);
  const [gender, setGender] = useState<"MALE" | "FEMALE">(initial.gender);
  const [hostel, setHostel] = useState(
    initial.hostel || HOSTELS_BY_GENDER[initial.gender][0]
  );
  const [rollNumber, setRollNumber] = useState(initial.rollNumber);
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial.photoUrl);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleGenderChange(next: "MALE" | "FEMALE") {
    setGender(next);
    const list = HOSTELS_BY_GENDER[next] as readonly string[];
    if (!list.includes(hostel)) {
      setHostel(list[0]);
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 4 * 1024 * 1024) {
      setError("Upload an image smaller than 4 MB.");
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const sigRes = await fetch("/api/cloudinary/sign", { method: "POST" });
      const sig = await sigRes.json();
      if (!sigRes.ok) throw new Error(sig.error || "Upload unavailable.");

      const form = new FormData();
      form.append("file", file);
      form.append("api_key", sig.apiKey);
      form.append("timestamp", String(sig.timestamp));
      form.append("signature", sig.signature);
      form.append("folder", sig.folder);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
        { method: "POST", body: form }
      );
      const uploaded = await uploadRes.json();
      if (!uploadRes.ok || !uploaded.secure_url) {
        throw new Error("Could not upload photo.");
      }
      setPhotoUrl(uploaded.secure_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          gender,
          hostel,
          rollNumber,
          photoUrl: photoUrl || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save details.");
      router.push("/pending");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center gap-4">
        <Avatar name={name || "Student"} photoUrl={photoUrl} size="lg" />
        <div>
          <p className="text-sm font-bold text-[var(--color-navy)]">
            Profile photo <span className="font-normal text-[var(--color-text-muted)]">(optional)</span>
          </p>
          {cloudinaryEnabled ? (
            <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border-strong)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-navy)] hover:bg-[var(--color-surface-muted)]">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Uploading..." : "Upload photo"}
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
                disabled={uploading}
              />
            </label>
          ) : (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Initials avatar will be used until Cloudinary is configured.
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
            Full name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Aarav Sharma"
            className="saarthi-input"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
            Phone number
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit mobile number"
            className="saarthi-input"
          />
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
            Hidden until everyone in a match accepts.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
            Roll number
          </label>
          <input
            type="text"
            required
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            placeholder="e.g., 23BCS1042"
            className="saarthi-input uppercase"
          />
          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
            Checked by admin against college records.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
            Gender group
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(["MALE", "FEMALE"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => handleGenderChange(g)}
                className={`rounded-xl border-2 py-2.5 text-sm font-bold transition ${
                  gender === g
                    ? "border-[var(--color-coral)] bg-[var(--color-coral-soft)] text-[var(--color-coral-hover)]"
                    : "border-[var(--color-border)] bg-white text-[var(--color-text-muted)]"
                }`}
              >
                {g === "MALE" ? "Boys" : "Girls"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
            Hostel
          </label>
          <select
            value={hostel}
            onChange={(e) => setHostel(e.target.value)}
            className="saarthi-input"
          >
            {HOSTELS_BY_GENDER[gender].map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-danger)]">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading || uploading}
        className="saarthi-btn-primary w-full py-3.5 text-sm disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit for Admin Approval"}
      </button>
    </form>
  );
}
