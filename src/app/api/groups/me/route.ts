import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiApproved } from "@/lib/session";
import { handleApiError } from "@/lib/http";
import { computePairMatch } from "@/lib/matching";
import { QUESTION_BY_KEY, type ProfileAnswers } from "@/lib/questionnaire";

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

export async function GET() {
  try {
    const user = await requireApiApproved();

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
                    phone: true, // Revealed strictly because all members have mutually accepted
                    photoUrl: true,
                    image: true,
                    rollNumber: true,
                    hostel: true,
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
      return NextResponse.json({ group: null });
    }

    const group = membership.group;
    const members = group.members.map((m) => {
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
    });

    // Compute pairwise scores (still without exposing hidden answers)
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

    const lowestScore =
      pairs.length > 0 ? Math.min(...pairs.map((p) => p.score)) : null;

    return NextResponse.json({
      group: {
        id: group.id,
        status: group.status,
        hostel: group.hostel,
        memberCount: group.members.length,
        lowestScore,
        pairs,
        members,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
