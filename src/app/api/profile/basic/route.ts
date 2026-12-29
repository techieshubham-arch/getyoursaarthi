import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/session";
import { handleApiError } from "@/lib/http";
import { isValidIndianPhone, sanitizeIndianPhoneDigits } from "@/lib/utils";

const basicProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  phone: z
    .string()
    .trim()
    .transform(sanitizeIndianPhoneDigits)
    .refine(
      isValidIndianPhone,
      "Enter a valid 10-digit Indian WhatsApp number (starting with 6–9)."
    )
    .transform((digits) => `+91${digits}`),
});

/**
 * Updates only safe self-editable fields (name and Indian WhatsApp number).
 * Gender, hostel, and 9-digit roll number remain locked after admin verification.
 */
export async function PATCH(req: Request) {
  try {
    const user = await requireApiAuth();
    const data = basicProfileSchema.parse(await req.json());

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: data.name,
        phone: data.phone,
      },
      select: {
        id: true,
        name: true,
        phone: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
