import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/session";
import { handleApiError } from "@/lib/http";

export async function GET(req: Request) {
  try {
    await requireApiAdmin();
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status"); // PENDING | APPROVED | REJECTED | ALL
    const q = searchParams.get("q")?.trim();

    const users = await prisma.user.findMany({
      where: {
        role: "STUDENT",
        deletedAt: null,
        ...(status && ["PENDING", "APPROVED", "REJECTED"].includes(status)
          ? { verificationStatus: status as "PENDING" | "APPROVED" | "REJECTED" }
          : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { rollNumber: { contains: q, mode: "insensitive" } },
                { phone: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ verificationStatus: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        gender: true,
        hostel: true,
        rollNumber: true,
        verified: true,
        verificationStatus: true,
        rejectionReason: true,
        photoUrl: true,
        createdAt: true,
        profile: { select: { isComplete: true } },
        groupMember: {
          select: {
            group: { select: { status: true } },
          },
        },
      },
    });

    return NextResponse.json({ users });
  } catch (error) {
    return handleApiError(error);
  }
}
