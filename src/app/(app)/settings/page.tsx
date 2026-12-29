import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { SettingsView } from "@/components/settings/SettingsView";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <SettingsView
        mode="preview"
        initialUser={{
          name: "Aarav Sharma",
          email: "aarav.demo@gmail.com",
          phone: "+919876543210",
          rollNumber: "230101042",
          hostel: "Neelkanth",
          verificationStatus: "APPROVED",
        }}
        initialBlocks={[]}
      />
    );
  }

  if (!user.phone || !user.gender || !user.hostel || !user.rollNumber) {
    redirect("/onboarding");
  }

  const blocks = await prisma.blockReport.findMany({
    where: {
      byUserId: user.id,
      type: "BLOCK",
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      againstUserId: true,
      againstUser: {
        select: { name: true, deletedAt: true },
      },
    },
  });

  return (
    <SettingsView
      mode="live"
      initialUser={{
        name: user.name,
        email: user.email,
        phone: user.phone,
        rollNumber: user.rollNumber,
        hostel: user.hostel,
        verificationStatus: user.verificationStatus,
      }}
      initialBlocks={blocks.map((b) => ({
        id: b.id,
        againstUserId: b.againstUserId,
        name: b.againstUser.deletedAt ? "Deleted User" : b.againstUser.name,
      }))}
    />
  );
}
