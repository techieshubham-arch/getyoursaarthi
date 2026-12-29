import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { QuestionnaireWizard } from "@/components/questionnaire/QuestionnaireWizard";
import type { ProfileAnswers } from "@/lib/questionnaire";

export const dynamic = "force-dynamic";

export default async function QuestionnairePage() {
  const user = await getCurrentUser();

  if (user) {
    if (user.role !== "ADMIN") {
      if (!user.phone || !user.gender || !user.hostel || !user.rollNumber) {
        redirect("/onboarding");
      }
      if (!user.verified || user.verificationStatus !== "APPROVED") {
        redirect("/pending");
      }
    }

    const initial: ProfileAnswers | null = user.profile?.isComplete
      ? {
          setA: user.profile.setA as ProfileAnswers["setA"],
          setB: user.profile.setB as ProfileAnswers["setB"],
          dealbreakers: (Array.isArray(user.profile.dealbreakers)
            ? user.profile.dealbreakers
            : []) as ProfileAnswers["dealbreakers"],
        }
      : null;

    return <QuestionnaireWizard mode="live" initial={initial} />;
  }

  return <QuestionnaireWizard mode="preview" initial={null} />;
}
