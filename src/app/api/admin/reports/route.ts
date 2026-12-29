import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/session";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireApiAdmin();

    const reports = await prisma.blockReport.findMany({
      where: { type: "REPORT" },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        byUser: {
          select: { id: true, name: true, rollNumber: true, hostel: true, deletedAt: true },
        },
        againstUser: {
          select: {
            id: true,
            name: true,
            rollNumber: true,
            hostel: true,
            verified: true,
            deletedAt: true,
          },
        },
      },
    });

    return NextResponse.json({ reports });
  } catch (error) {
    return handleApiError(error);
  }
}
