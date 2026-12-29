import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import {
  isValidIndianPhone,
  isValidRollNumber,
  sanitizeIndianPhoneDigits,
  normalizeRollNumber,
} from "@/lib/utils";
import { HOSTELS_BY_GENDER } from "@/lib/constants";
import { notifyAdminNewRegistration } from "@/lib/notifications";

const ALLOWED_PHOTO_HOSTS = new Set([
  "res.cloudinary.com",
  "lh3.googleusercontent.com",
]);

function isAllowedPhotoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" && ALLOWED_PHOTO_HOSTS.has(parsed.hostname)
    );
  } catch {
    return false;
  }
}

const onboardingSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  phone: z
    .string()
    .trim()
    .transform(sanitizeIndianPhoneDigits)
    .refine(
      isValidIndianPhone,
      "Enter a valid 10-digit Indian WhatsApp number (starting with 6–9)"
    )
    .transform((digits) => `+91${digits}`),
  gender: z.enum(["MALE", "FEMALE"]),
  hostel: z.string().trim().min(1, "Select your hostel"),
  rollNumber: z
    .string()
    .trim()
    .transform(normalizeRollNumber)
    .refine(isValidRollNumber, "Roll number must be exactly 9 digits"),
  photoUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .or(z.literal(""))
    .refine(
      (val) => !val || isAllowedPhotoUrl(val),
      "Photo must be uploaded via Cloudinary or Google."
    ),
});

export async function POST(req: Request) {
  try {
    const user = await requireApiAuth();
    const raw = await req.json();
    const data = onboardingSchema.parse(raw);

    const allowedHostels = HOSTELS_BY_GENDER[data.gender] as readonly string[];
    if (!allowedHostels.includes(data.hostel)) {
      throw new AppError("Selected hostel does not match the selected gender group.", 400);
    }

    // Check unique roll number among active accounts
    const existing = await prisma.user.findFirst({
      where: {
        rollNumber: data.rollNumber,
        id: { not: user.id },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (existing) {
      throw new AppError("This roll number is already registered with another account.", 409);
    }

    // Once approved, prevent students from self-changing gender/hostel/roll number
    if (user.verified && user.role !== "ADMIN") {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: {
          name: data.name,
          phone: data.phone,
          photoUrl: data.photoUrl || user.photoUrl,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          gender: true,
          hostel: true,
          rollNumber: true,
          verified: true,
          verificationStatus: true,
          photoUrl: true,
        },
      });
      return NextResponse.json({ user: updated });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: data.name,
        phone: data.phone,
        gender: data.gender,
        hostel: data.hostel,
        rollNumber: data.rollNumber,
        photoUrl: data.photoUrl || null,
        verified: false,
        verificationStatus: "PENDING",
        rejectionReason: null,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        gender: true,
        hostel: true,
        rollNumber: true,
        verified: true,
        verificationStatus: true,
        photoUrl: true,
      },
    });

    // Non-blocking admin email notification (no-op if RESEND_API_KEY isn't set)
    void notifyAdminNewRegistration({
      name: data.name,
      email: user.email,
      phone: data.phone,
      rollNumber: data.rollNumber,
      gender: data.gender,
      hostel: data.hostel,
    }).catch(() => {});

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
