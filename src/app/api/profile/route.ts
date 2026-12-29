import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiApproved } from "@/lib/session";
import { handleApiError } from "@/lib/http";
import { profileAnswersSchema } from "@/lib/questionnaire";

export async function GET() {
  try {
    const user = await requireApiApproved();
    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
    });
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: Request) {
  try {
    const user = await requireApiApproved();
    const body = await req.json();
    const parsed = profileAnswersSchema.parse(body);

    const profile = await prisma.profile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        setA: parsed.setA,
        setB: parsed.setB,
        dealbreakers: parsed.dealbreakers,
        isComplete: true,
      },
      update: {
        setA: parsed.setA,
        setB: parsed.setB,
        dealbreakers: parsed.dealbreakers,
        isComplete: true,
      },
    });

    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error);
  }
}
