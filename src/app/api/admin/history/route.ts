import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/session";
import { handleApiError } from "@/lib/http";

/**
 * Returns full account lifecycle history (active + deleted students).
 * Deleted accounts remain anonymized ("Deleted User") with exact joined & deleted timestamps.
 */
export async function GET() {
  try {
    await requireApiAdmin();

    const accounts = await prisma.user.findMany({
      where: { role: "STUDENT" },
      orderBy: [{ deletedAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        rollNumber: true,
        hostel: true,
        verificationStatus: true,
        createdAt: true,
        deletedAt: true,
      },
    });

    return NextResponse.json({
      history: accounts.map((u) => ({
        id: u.id,
        name: u.deletedAt ? "Deleted User" : u.name,
        rollNumber: u.deletedAt ? null : u.rollNumber,
        hostel: u.deletedAt ? null : u.hostel,
        accountStatus: u.deletedAt ? ("DELETED" as const) : ("ACTIVE" as const),
        verificationStatus: u.verificationStatus,
        joinedAt: u.createdAt.toISOString(),
        deletedAt: u.deletedAt?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
