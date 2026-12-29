import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { computePairMatch } from "@/lib/matching";
import { QUESTION_BY_KEY, type ProfileAnswers } from "@/lib/questionnaire";
import { GroupView, type GroupViewData } from "@/components/group/GroupView";

export const dynamic = "force-dynamic";

function parseAnswers(profile: {
  setA: unknown;
  setB: unknown;
  dealbreakers: unknown;
}): ProfileAnswers {
  return {
    setA: profile.setA as ProfileAnswers["setA"],
    setB: profile.setB as ProfileAnswers["setB"],
    dealbreakers: (Array.isArray(profile.dealbreakers)
      ? profile.dealbreakers
      : []) as ProfileAnswers["dealbreakers"],
  };
}

export default async function GroupPage() {
  const user = await getCurrentUser();

  if (!user) {
    return <GroupView mode="preview" initialGroup={null} />;
  }

  if (user.role !== "ADMIN") {
    if (!user.phone || !user.gender || !user.hostel || !user.rollNumber) {
      redirect("/onboarding");
    }
    if (!user.verified || user.verificationStatus !== "APPROVED") {
      redirect("/pending");
    }
  }

  const membership = await prisma.groupMember.findUnique({
    where: { userId: user.id },
    include: {
      group: {
        include: {
          members: {
            orderBy: { joinedAt: "asc" },
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  phone: true,
                  photoUrl: true,
                  image: true,
                  profile: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!membership || membership.group.status === "DISSOLVED") {
    return (
      <GroupView
        mode="live"
        initialGroup={{
          id: "solo",
          status: "OPEN",
          hostel: user.hostel ?? "Hostel",
          memberCount: 1,
          lowestScore: null,
          pairs: [],
          members: [
            {
              userId: user.id,
              name: user.name,
              phone: user.phone,
              photoUrl: user.photoUrl ?? user.image ?? null,
              course: null,
              year: null,
              isMe: true,
            },
          ],
        }}
      />
    );
  }

  const group = membership.group;
  const pairs: { a: string; b: string; score: number }[] = [];
  for (let i = 0; i < group.members.length; i += 1) {
    for (let j = i + 1; j < group.members.length; j += 1) {
      const m1 = group.members[i];
      const m2 = group.members[j];
      if (m1.user.profile?.isComplete && m2.user.profile?.isComplete) {
        const res = computePairMatch(
          parseAnswers(m1.user.profile),
          parseAnswers(m2.user.profile)
        );
        pairs.push({ a: m1.user.name, b: m2.user.name, score: res.score });
      }
    }
  }

  const data: GroupViewData = {
    id: group.id,
    status: group.status === "FULL" ? "FULL" : "OPEN",
    hostel: group.hostel,
    memberCount: group.members.length,
    lowestScore: pairs.length > 0 ? Math.min(...pairs.map((p) => p.score)) : null,
    pairs,
    members: group.members.map((m) => {
      const ans = m.user.profile?.isComplete ? parseAnswers(m.user.profile) : null;
      return {
        userId: m.user.id,
        name: m.user.name,
        phone: m.user.phone,
        photoUrl: m.user.photoUrl ?? m.user.image ?? null,
        course: ans
          ? QUESTION_BY_KEY.course.options.find((o) => o.value === ans.setA.course)?.label ??
            ans.setA.course
          : null,
        year: ans
          ? QUESTION_BY_KEY.year.options.find((o) => o.value === ans.setA.year)?.label ??
            ans.setA.year
          : null,
        isMe: m.user.id === user.id,
      };
    }),
  };

  return <GroupView mode="live" initialGroup={data} />;
}
