import { prisma } from "@/lib/prisma";
import { requirePageAdmin } from "@/lib/session";
import { AdminView } from "@/components/admin/AdminView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requirePageAdmin();

  const [users, reports] = await Promise.all([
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
  ]);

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
    />
  );
}
