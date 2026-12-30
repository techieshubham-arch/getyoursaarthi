import { prisma } from "./prisma";
import { getBlockedUserIdsForUsers } from "./moderation";
import { computeGroupMatch, computePairMatch } from "./matching";
import {
  HIDDEN_QUESTION_KEYS,
  QUESTION_BY_KEY,
  type ProfileAnswers,
  type QuestionKey,
} from "./questionnaire";

function safeMissedLabel(key: QuestionKey): string {
  return HIDDEN_QUESTION_KEYS.has(key)
    ? "a private preference"
    : QUESTION_BY_KEY[key].title;
}

export type FeedItem =
  | {
      type: "SOLO";
      id: string; // target userId
      name: string;
      photoUrl: string | null;
      course: string;
      year: string;
      score: number;
      sharedTags: string[];
      missedDealbreakerLabel?: string;
      pendingRequestId: string | null;
      pendingRequestDirection: "OUTGOING" | "INCOMING" | null;
    }
  | {
      type: "GROUP";
      id: string; // target groupId
      memberCount: number;
      members: {
        userId: string;
        name: string;
        photoUrl: string | null;
        course: string;
        year: string;
        pairScore: number;
      }[];
      score: number; // min(pair scores)
      sharedTags: string[];
      missedDealbreakerLabel?: string;
      pendingRequestId: string | null;
      pendingRequestDirection: "OUTGOING" | "INCOMING" | null;
    };

export interface FeedResponse {
  viewerState: "SOLO" | "OPEN_GROUP" | "FULL_GROUP" | "NEEDS_PROFILE";
  page: number;
  pageSize: number;
  totalMatches: number;
  totalPages: number;
  items: FeedItem[];
  closeMatches: FeedItem[];
  eligiblePoolCount?: number;
  dealbreakerFilteredCount?: number;
  viewerDealbreakerCount?: number;
}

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

function shortCourse(value: string): string {
  return QUESTION_BY_KEY.course.options.find((o) => o.value === value)?.label ?? value;
}

function shortYear(value: string): string {
  return QUESTION_BY_KEY.year.options.find((o) => o.value === value)?.label ?? value;
}

/**
 * Computes the live ranked match feed for an approved student.
 * Strictly enforces:
 * - Same gender & hostel group
 * - Approved, non-deleted, complete-profile users only
 * - Bidirectional block exclusion (union of all members for groups)
 * - No full groups (3/3)
 * - No group merges (2/3 groups see ONLY solo students)
 * - Never exposes smoking, drinking, religion, or phone numbers
 */
export async function getMatchFeedForUser(
  userId: string,
  page = 1,
  pageSize = 20
): Promise<FeedResponse> {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.min(20, Math.max(1, Math.floor(pageSize)));

  const viewer = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      groupMember: {
        include: {
          group: {
            include: {
              members: {
                include: {
                  user: {
                    include: { profile: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!viewer || !viewer.gender || !viewer.hostel) {
    throw new Error("Viewer profile incomplete");
  }

  const activeGroup =
    viewer.groupMember && viewer.groupMember.group.status !== "DISSOLVED"
      ? viewer.groupMember.group
      : null;

  if (activeGroup && (activeGroup.status === "FULL" || activeGroup.members.length >= 3)) {
    return {
      viewerState: "FULL_GROUP",
      page: safePage,
      pageSize: safeSize,
      totalMatches: 0,
      totalPages: 0,
      items: [],
      closeMatches: [],
    };
  }

  if (!viewer.profile?.isComplete) {
    return {
      viewerState: "NEEDS_PROFILE",
      page: safePage,
      pageSize: safeSize,
      totalMatches: 0,
      totalPages: 0,
      items: [],
      closeMatches: [],
    };
  }

  const isGroupViewer = Boolean(activeGroup && activeGroup.members.length === 2);
  const viewerMemberIds = isGroupViewer
    ? activeGroup!.members.map((m) => m.userId)
    : [viewer.id];

  const viewerMemberProfiles = isGroupViewer
    ? activeGroup!.members
        .filter((m) => m.user.profile?.isComplete)
        .map((m) => ({
          userId: m.userId,
          name: m.user.name,
          answers: parseAnswers(m.user.profile!),
        }))
    : [
        {
          userId: viewer.id,
          name: viewer.name,
          answers: parseAnswers(viewer.profile),
        },
      ];

  // 1) Block exclusion (union of all viewer group member IDs)
  const blockedIds = await getBlockedUserIdsForUsers(viewerMemberIds);
  const excludeIds = new Set<string>([...viewerMemberIds, ...blockedIds]);

  // 2) Single indexed DB fetch for eligible pool in the same gender & hostel group
  const [candidates, pendingRequests] = await Promise.all([
    prisma.user.findMany({
      where: {
        gender: viewer.gender,
        hostel: viewer.hostel,
        verified: true,
        verificationStatus: "APPROVED",
        deletedAt: null,
        role: "STUDENT",
        id: { notIn: Array.from(excludeIds) },
        profile: { isComplete: true },
      },
      select: {
        id: true,
        name: true,
        photoUrl: true,
        image: true,
        profile: {
          select: {
            setA: true,
            setB: true,
            dealbreakers: true,
            isComplete: true,
          },
        },
        groupMember: {
          select: {
            groupId: true,
            group: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        },
      },
    }),
    prisma.request.findMany({
      where: {
        status: "PENDING",
        OR: [
          { fromUserId: { in: viewerMemberIds } },
          { targetUserId: { in: viewerMemberIds } },
          ...(activeGroup ? [{ targetGroupId: activeGroup.id }] : []),
        ],
      },
      select: {
        id: true,
        kind: true,
        fromUserId: true,
        targetUserId: true,
        targetGroupId: true,
      },
    }),
  ]);

  // Build quick lookup for pending requests
  const pendingByUserId = new Map<string, { id: string; dir: "OUTGOING" | "INCOMING" }>();
  const pendingByGroupId = new Map<string, { id: string; dir: "OUTGOING" | "INCOMING" }>();

  const viewerSet = new Set(viewerMemberIds);
  for (const r of pendingRequests) {
    if (r.kind === "SOLO_TO_SOLO") {
      if (viewerSet.has(r.fromUserId) && r.targetUserId) {
        pendingByUserId.set(r.targetUserId, { id: r.id, dir: "OUTGOING" });
      } else if (r.targetUserId && viewerSet.has(r.targetUserId)) {
        pendingByUserId.set(r.fromUserId, { id: r.id, dir: "INCOMING" });
      }
    } else if (r.kind === "SOLO_TO_GROUP") {
      if (!isGroupViewer && r.targetGroupId && r.fromUserId === viewer.id) {
        pendingByGroupId.set(r.targetGroupId, { id: r.id, dir: "OUTGOING" });
      } else if (isGroupViewer && r.targetGroupId === activeGroup?.id) {
        pendingByUserId.set(r.fromUserId, { id: r.id, dir: "INCOMING" });
      }
    } else if (r.kind === "GROUP_TO_SOLO") {
      if (isGroupViewer && r.targetGroupId === activeGroup?.id && r.targetUserId) {
        pendingByUserId.set(r.targetUserId, { id: r.id, dir: "OUTGOING" });
      } else if (!isGroupViewer && r.targetUserId === viewer.id && r.targetGroupId) {
        pendingByGroupId.set(r.targetGroupId, { id: r.id, dir: "INCOMING" });
      }
    }
  }

  // Partition candidates into solo students vs open 2/3 groups
  const soloCandidates: typeof candidates = [];
  const openGroupMap = new Map<string, typeof candidates>();

  for (const cand of candidates) {
    if (!cand.groupMember || cand.groupMember.group.status === "DISSOLVED") {
      soloCandidates.push(cand);
    } else if (!isGroupViewer && cand.groupMember.group.status === "OPEN") {
      const list = openGroupMap.get(cand.groupMember.groupId) ?? [];
      list.push(cand);
      openGroupMap.set(cand.groupMember.groupId, list);
    }
    // FULL groups and groups when viewer is already in a 2/3 group are intentionally skipped
  }

  const strictEntries: { sortScore: number; item: FeedItem }[] = [];
  const closeEntries: { sortScore: number; item: FeedItem }[] = [];
  let eligiblePoolCount = 0;
  let dealbreakerFilteredCount = 0;
  const viewerDealbreakerCount = Array.isArray(viewer.profile.dealbreakers)
    ? viewer.profile.dealbreakers.length
    : 0;

  // Score solo candidates
  for (const cand of soloCandidates) {
    if (!cand.profile) continue;
    eligiblePoolCount += 1;
    const candAnswers = parseAnswers(cand.profile);
    const pending = pendingByUserId.get(cand.id) ?? null;

    if (!isGroupViewer) {
      const viewerAnswers = viewerMemberProfiles[0].answers;
      const match = computePairMatch(viewerAnswers, candAnswers);

      const item: FeedItem = {
        type: "SOLO",
        id: cand.id,
        name: cand.name,
        photoUrl: cand.photoUrl ?? cand.image ?? null,
        course: shortCourse(candAnswers.setA.course),
        year: shortYear(candAnswers.setA.year),
        score: match.score,
        sharedTags: match.sharedTags,
        pendingRequestId: pending?.id ?? null,
        pendingRequestDirection: pending?.dir ?? null,
      };

      if (match.passesBothDealbreakers) {
        strictEntries.push({ sortScore: match.exactScore, item });
      } else {
        dealbreakerFilteredCount += 1;
        if (match.isCloseMatchForA) {
          const missedKey = match.aDealbreakersFailed[0];
          closeEntries.push({
            sortScore: match.exactScore,
            item: {
              ...item,
              missedDealbreakerLabel: safeMissedLabel(missedKey),
            },
          });
        }
      }
    } else {
      // Group viewer (2/3) evaluating solo candidate C:
      // Lowest pair score with both members; mutual dealbreakers with both members.
      const match = computeGroupMatch(candAnswers, viewerMemberProfiles);
      const item: FeedItem = {
        type: "SOLO",
        id: cand.id,
        name: cand.name,
        photoUrl: cand.photoUrl ?? cand.image ?? null,
        course: shortCourse(candAnswers.setA.course),
        year: shortYear(candAnswers.setA.year),
        score: match.score,
        sharedTags: match.sharedTags,
        pendingRequestId: pending?.id ?? null,
        pendingRequestDirection: pending?.dir ?? null,
      };

      if (match.passesAllDealbreakers) {
        strictEntries.push({ sortScore: match.exactScore, item });
      } else {
        dealbreakerFilteredCount += 1;
        // Check if C misses at most 1 of the group's dealbreakers while passing C's own
        const ownMemberProfile = viewerMemberProfiles.find((m) => m.userId === viewer.id);
        if (ownMemberProfile) {
          const ownPair = computePairMatch(ownMemberProfile.answers, candAnswers);
          const otherMember = viewerMemberProfiles.find((m) => m.userId !== viewer.id);
          const otherPasses = otherMember
            ? computePairMatch(otherMember.answers, candAnswers).passesBothDealbreakers
            : true;
          if (otherPasses && ownPair.isCloseMatchForA) {
            closeEntries.push({
              sortScore: match.exactScore,
              item: {
                ...item,
                missedDealbreakerLabel: safeMissedLabel(ownPair.aDealbreakersFailed[0]),
              },
            });
          }
        }
      }
    }
  }

  // Score open 2/3 groups (only visible to solo viewers)
  if (!isGroupViewer) {
    const viewerAnswers = viewerMemberProfiles[0].answers;
    // Fetch member counts for each group so we skip groups where a member was blocked
    const groupIds = Array.from(openGroupMap.keys());
    const trueMemberCounts =
      groupIds.length > 0
        ? await prisma.groupMember.groupBy({
            by: ["groupId"],
            where: { groupId: { in: groupIds } },
            _count: { _all: true },
          })
        : [];
    const countMap = new Map(trueMemberCounts.map((g) => [g.groupId, g._count._all]));

    for (const [groupId, members] of openGroupMap.entries()) {
      const trueCount = countMap.get(groupId) ?? 0;
      // Skip if incomplete (e.g. one member is blocked by viewer or deleted) or already full
      if (trueCount !== 2 || members.length !== 2) continue;
      eligiblePoolCount += 1;

      const memberInputs = members.map((m) => ({
        userId: m.id,
        name: m.name,
        answers: parseAnswers(m.profile!),
      }));

      const match = computeGroupMatch(viewerAnswers, memberInputs);
      const pending = pendingByGroupId.get(groupId) ?? null;

      const item: FeedItem = {
        type: "GROUP",
        id: groupId,
        memberCount: members.length,
        members: members.map((m) => {
          const ans = parseAnswers(m.profile!);
          const pairScore =
            match.pairScores.find((p) => p.userId === m.id)?.score ?? match.score;
          return {
            userId: m.id,
            name: m.name,
            photoUrl: m.photoUrl ?? m.image ?? null,
            course: shortCourse(ans.setA.course),
            year: shortYear(ans.setA.year),
            pairScore,
          };
        }),
        score: match.score,
        sharedTags: match.sharedTags,
        pendingRequestId: pending?.id ?? null,
        pendingRequestDirection: pending?.dir ?? null,
      };

      if (match.passesAllDealbreakers) {
        strictEntries.push({ sortScore: match.exactScore, item });
      } else {
        dealbreakerFilteredCount += 1;
        if (match.isCloseMatchForViewer) {
          closeEntries.push({
            sortScore: match.exactScore,
            item: {
              ...item,
              missedDealbreakerLabel: "1 dealbreaker",
            },
          });
        }
      }
    }
  }

  strictEntries.sort((a, b) => b.sortScore - a.sortScore);
  closeEntries.sort((a, b) => b.sortScore - a.sortScore);

  const totalMatches = strictEntries.length;
  const totalPages = Math.ceil(totalMatches / safeSize);
  const start = (safePage - 1) * safeSize;
  const items = strictEntries.slice(start, start + safeSize).map((e) => e.item);

  // PDR: if fewer than 5 matches, show close matches separately
  const closeMatches =
    totalMatches < 5 ? closeEntries.slice(0, 10).map((e) => e.item) : [];

  return {
    viewerState: isGroupViewer ? "OPEN_GROUP" : "SOLO",
    page: safePage,
    pageSize: safeSize,
    totalMatches,
    totalPages,
    items,
    closeMatches,
    eligiblePoolCount,
    dealbreakerFilteredCount,
    viewerDealbreakerCount,
  };
}
