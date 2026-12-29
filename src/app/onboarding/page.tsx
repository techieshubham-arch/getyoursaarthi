import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/session";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { OnboardingView } from "@/components/auth/OnboardingView";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await requirePageUser();

  if (user.role === "ADMIN") redirect("/admin");
  if (user.verified && user.verificationStatus === "APPROVED") {
    redirect(user.profile?.isComplete ? "/feed" : "/questionnaire");
  }

  return (
    <OnboardingView
      mode="live"
      cloudinaryEnabled={isCloudinaryConfigured()}
      initial={{
        name: user.name,
        email: user.email,
        phone: user.phone ?? "",
        gender: (user.gender ?? "MALE") as "MALE" | "FEMALE",
        hostel: user.hostel ?? "",
        rollNumber: user.rollNumber ?? "",
        photoUrl: user.photoUrl ?? user.image ?? null,
      }}
    />
  );
}
