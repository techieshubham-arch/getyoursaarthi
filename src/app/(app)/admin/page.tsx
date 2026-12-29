import { prisma } from "@/lib/prisma";
import { requirePageAdmin } from "@/lib/session";
import { AdminView, type AdminHistoryDTO } from "@/components/admin/AdminView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requirePageAdmin();

  const [users, reports, allAccounts] = await Promise.all([
    prisma.user.findMany({
      where: { role: "STUDENT", deletedAt: null },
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
        profile: { select: { isComplete: true } },
      },
    }),
    prisma.blockReport.findMany({
      where: { type: "REPORT" },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        byUser: {
          select: { id: true, name: true, rollNumber: true, deletedAt: true },
        },
        againstUser: {
          select: {
            id: true,
            name: true,
            rollNumber: true,
            verified: true,
            deletedAt: true,
          },
        },
      },
    }),
    prisma.user.findMany({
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
    }),
  ]);

  const initialHistory: AdminHistoryDTO[] = allAccounts.map((u) => ({
    id: u.id,
    name: u.deletedAt ? "Deleted User" : u.name,
    rollNumber: u.deletedAt ? null : u.rollNumber,
    hostel: u.deletedAt ? null : u.hostel,
    accountStatus: u.deletedAt ? "DELETED" : "ACTIVE",
    verificationStatus: u.verificationStatus,
    joinedAt: u.createdAt.toISOString(),
    deletedAt: u.deletedAt?.toISOString() ?? null,
  }));

  return (
    <AdminView
      mode="live"
      initialUsers={users.map((u) => ({ ...u, gender: u.gender }))}
      initialReports={reports.map((r) => ({
        id: r.id,
        reason: r.reason,
        status: r.status,
        adminNote: r.adminNote,
        createdAt: r.createdAt.toISOString(),
        byUser: {
          ...r.byUser,
          deletedAt: r.byUser.deletedAt?.toISOString() ?? null,
        },
        againstUser: {
          ...r.againstUser,
          deletedAt: r.againstUser.deletedAt?.toISOString() ?? null,
        },
      }))}
      initialHistory={initialHistory}
    />
  );
}
