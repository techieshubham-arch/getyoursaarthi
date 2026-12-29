import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { PendingView } from "@/components/auth/PendingView";

export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const user = await getCurrentUser();

  if (user) {
    if (user.role === "ADMIN") redirect("/admin");
    if (!user.phone || !user.gender || !user.hostel || !user.rollNumber) {
      redirect("/onboarding");
    }
    if (user.verified && user.verificationStatus === "APPROVED") {
      redirect(user.profile?.isComplete ? "/feed" : "/questionnaire");
    }

    return (
      <PendingView
        mode="live"
        initial={{
          name: user.name,
          phone: user.phone,
          hostel: user.hostel,
          rollNumber: user.rollNumber,
          verificationStatus: user.verificationStatus,
          rejectionReason: user.rejectionReason,
        }}
      />
    );
  }

  return <PendingView mode="preview" />;
}
