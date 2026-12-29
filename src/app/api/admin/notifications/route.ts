import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/session";
import { handleApiError } from "@/lib/http";

export async function GET() {
  try {
    await requireApiAdmin();

    const [pendingUsersCount, openReportsCount, pendingUsers, openReports] =
      await Promise.all([
        prisma.user.count({
          where: {
            role: "STUDENT",
            deletedAt: null,
            verificationStatus: "PENDING",
          },
        }),
        prisma.blockReport.count({
          where: {
            type: "REPORT",
            status: "OPEN",
          },
        }),
        prisma.user.findMany({
          where: {
            role: "STUDENT",
            deletedAt: null,
            verificationStatus: "PENDING",
          },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            name: true,
            rollNumber: true,
            hostel: true,
            createdAt: true,
          },
        }),
        prisma.blockReport.findMany({
          where: {
            type: "REPORT",
            status: "OPEN",
          },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            reason: true,
            createdAt: true,
            againstUser: {
              select: { name: true, deletedAt: true },
            },
          },
        }),
      ]);

    return NextResponse.json({
      totalUnread: pendingUsersCount + openReportsCount,
      pendingUsersCount,
      openReportsCount,
      pendingUsers: pendingUsers.map((u) => ({
        id: u.id,
        name: u.name,
        rollNumber: u.rollNumber,
        hostel: u.hostel,
        createdAt: u.createdAt.toISOString(),
      })),
      openReports: openReports.map((r) => ({
        id: r.id,
        reason: r.reason ?? "Safety report",
        targetName: r.againstUser.deletedAt ? "Deleted User" : r.againstUser.name,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
