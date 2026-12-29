import { redirect } from "next/navigation";
import { getCurrentUser, isGoogleAuthConfigured } from "@/lib/session";
import { SignInView } from "@/components/auth/SignInView";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const user = await getCurrentUser();
  if (user) {
    if (user.role === "ADMIN") redirect("/admin");
    if (!user.phone || !user.gender || !user.hostel || !user.rollNumber) {
      redirect("/onboarding");
    }
    if (!user.verified) redirect("/pending");
    redirect("/feed");
  }

  return <SignInView googleConfigured={isGoogleAuthConfigured()} />;
}
