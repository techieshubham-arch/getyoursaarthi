import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { AdminView } from "@/components/admin/AdminView";
import type { AdminReportDTO, AdminUserDTO } from "@/components/AdminClient";

export const dynamic = "force-dynamic";

const PREVIEW_USERS: AdminUserDTO[] = [
  {
    id: "adm-u1",
    name: "Neha Kulkarni",
    email: "neha.k@gmail.com",
    phone: "+919822011223",
    gender: "FEMALE",
    hostel: "NandaDevi",
    rollNumber: "230201029",
    verified: false,
    verificationStatus: "PENDING",
    rejectionReason: null,
    profile: { isComplete: false },
  },
  {
    id: "adm-u2",
    name: "Vikram Deshmukh",
    email: "vikram.d@gmail.com",
    phone: "+919811044556",
    gender: "MALE",
    hostel: "Panchachuli",
    rollNumber: "220102071",
    verified: false,
    verificationStatus: "PENDING",
    rejectionReason: null,
    profile: { isComplete: true },
  },
  {
    id: "adm-u3",
    name: "Rohan Verma",
    email: "rohan.v@gmail.com",
    phone: "+919811100001",
    gender: "MALE",
    hostel: "Neelkanth",
    rollNumber: "230101011",
    verified: true,
    verificationStatus: "APPROVED",
    rejectionReason: null,
    profile: { isComplete: true },
  },
];

const PREVIEW_REPORTS: AdminReportDTO[] = [
  {
    id: "adm-r1",
    reason: "Spam or repeated unwanted requests: kept sending requests after decline.",
    status: "OPEN",
    adminNote: null,
    createdAt: new Date().toISOString(),
    byUser: { id: "adm-u3", name: "Rohan Verma", rollNumber: "230101011", deletedAt: null },
    againstUser: {
      id: "adm-u2",
      name: "Vikram Deshmukh",
      rollNumber: "220102071",
      verified: false,
      deletedAt: null,
    },
  },
];

export default async function AdminPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <AdminView
        mode="preview"
        initialUsers={PREVIEW_USERS}
        initialReports={PREVIEW_REPORTS}
      />
    );
  }

  if (user.role !== "ADMIN") redirect("/feed");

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
