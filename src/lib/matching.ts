import {
  HIDDEN_QUESTION_KEYS,
  QUESTION_BY_KEY,
  QUESTIONS,
  type ProfileAnswers,
  type QuestionKey,
  type SetAAnswers,
  type SetBQuestionKey,
  type SetBValue,
  getOptionLabel,
  getOptionShortTag,
} from "./questionnaire";

export interface OneWayScoreResult {
  pointsEarned: number;
  pointsPossible: number;
  score: number; // 0..100
}

export interface PairMatchResult {
  score: number; // rounded integer 0..100
  exactScore: number; // float 0..100
  aToB: OneWayScoreResult;
  bToA: OneWayScoreResult;
  aDealbreakersFailed: SetBQuestionKey[]; // A's dealbreakers failed by B
  bDealbreakersFailed: SetBQuestionKey[]; // B's dealbreakers failed by A
  passesBothDealbreakers: boolean;
  isCloseMatchForA: boolean; // passes B's dealbreakers, misses exactly 1 of A's own dealbreakers
  sharedTags: string[]; // strictly excludes smoking, drinking, religion
}

export interface GroupMatchResult {
  score: number; // min(pair scores) rounded
  exactScore: number;
  pairScores: { userId: string; name: string; score: number }[];
  passesAllDealbreakers: boolean;
  isCloseMatchForViewer: boolean; // misses exactly 1 of viewer's own dealbreakers across the group, passes all members' dealbreakers
  sharedTags: string[]; // strictly safe tags
}

function getOptionIndex(key: QuestionKey, value: string): number {
  return QUESTION_BY_KEY[key].options.findIndex((o) => o.value === value);
}

function isSetBSkipped(key: SetBQuestionKey, pref: SetBValue): boolean {
  if (pref === "ANY") return true;
  if (!Array.isArray(pref) || pref.length === 0) return true;
  return pref.length >= QUESTION_BY_KEY[key].options.length;
}

/**
 * Checks which of `evaluator`'s dealbreakers are violated by `candidate`'s Set A answers.
 */
export function getFailedDealbreakers(
  evaluator: ProfileAnswers,
  candidateSetA: SetAAnswers
): SetBQuestionKey[] {
  const failed: SetBQuestionKey[] = [];
  for (const key of evaluator.dealbreakers) {
    const pref = evaluator.setB[key];
    if (isSetBSkipped(key, pref)) continue;
    const candidateAns = candidateSetA[key];
    if (!(pref as string[]).includes(candidateAns)) {
      failed.push(key);
    }
  }
  return failed;
}

/**
 * Calculates the one-way compatibility score: how well `candidate` satisfies `evaluator`.
 */
export function computeOneWayScore(
  evaluator: ProfileAnswers,
  candidate: ProfileAnswers
): OneWayScoreResult {
  let pointsEarned = 0;
  let pointsPossible = 0;

  for (const q of QUESTIONS) {
    if (q.isMultiInterests) {
      const aInt = evaluator.setA.interests;
      const bInt = candidate.setA.interests;
      // PDR: skip interests if either student picks none
      if (!aInt.length || !bInt.length) continue;

      const setA = new Set(aInt);
      const setB = new Set(bInt);
      let shared = 0;
      for (const item of setA) {
        if (setB.has(item)) shared += 1;
      }
      const union = setA.size + setB.size - shared;
      if (union > 0) {
        pointsPossible += q.weight;
        pointsEarned += q.weight * (shared / union);
      }
      continue;
    }

    if (q.setB) {
      const key = q.key as SetBQuestionKey;
      const pref = evaluator.setB[key];
      if (isSetBSkipped(key, pref)) continue;

      const choices = pref as string[];
      const candVal = candidate.setA[key];
      pointsPossible += q.weight;

      if (choices.includes(candVal)) {
        pointsEarned += q.weight;
      } else if (q.ordered) {
        const candIdx = getOptionIndex(key, candVal);
        if (candIdx >= 0) {
          const isNeighbour = choices.some((choice) => {
            const cIdx = getOptionIndex(key, choice);
            return cIdx >= 0 && Math.abs(cIdx - candIdx) === 1;
          });
          if (isNeighbour) {
            pointsEarned += q.weight * 0.5;
          }
        }
      }
      continue;
    }

    // Set A only question: compare both students' Set A answers
    const key = q.key as Exclude<QuestionKey, "interests">;
    const evalVal = evaluator.setA[key];
    const candVal = candidate.setA[key];
    pointsPossible += q.weight;

    if (evalVal === candVal) {
      pointsEarned += q.weight;
    } else if (q.ordered) {
      const evalIdx = getOptionIndex(key, evalVal);
      const candIdx = getOptionIndex(key, candVal);
      if (evalIdx >= 0 && candIdx >= 0 && Math.abs(evalIdx - candIdx) === 1) {
        pointsEarned += q.weight * 0.5;
      }
    }
  }

  const score = pointsPossible > 0 ? (pointsEarned / pointsPossible) * 100 : 100;
  return { pointsEarned, pointsPossible, score };
}

/**
 * Picks 2–3 safe shared tags strictly excluding smoking, drinking, and religion.
 */
export function buildSharedTags(a: SetAAnswers, b: SetAAnswers, maxTags = 3): string[] {
  const tags: { weight: number; label: string }[] = [];

  for (const q of QUESTIONS) {
    if (HIDDEN_QUESTION_KEYS.has(q.key)) continue;

    if (q.isMultiInterests) {
      const setB = new Set(b.interests);
      const shared = a.interests.filter((item) => setB.has(item));
      for (const item of shared) {
        tags.push({ weight: q.weight + 0.5, label: getOptionLabel("interests", item) });
      }
      continue;
    }

    const key = q.key as Exclude<QuestionKey, "interests">;
    if (a[key] === b[key]) {
      tags.push({ weight: q.weight, label: getOptionShortTag(key, a[key]) });
    }
  }

  // Sort by highest importance first, then keep unique labels up to maxTags
  tags.sort((x, y) => y.weight - x.weight);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const t of tags) {
    if (seen.has(t.label)) continue;
    seen.add(t.label);
    result.push(t.label);
    if (result.length >= maxTags) break;
  }
  return result;
}

/**
 * Computes mutual compatibility between student A (viewer) and student B (candidate).
 */
export function computePairMatch(a: ProfileAnswers, b: ProfileAnswers): PairMatchResult {
  const aToB = computeOneWayScore(a, b);
  const bToA = computeOneWayScore(b, a);
  const exactScore = Math.sqrt(aToB.score * bToA.score);
  const score = Math.round(exactScore);

  const aDealbreakersFailed = getFailedDealbreakers(a, b.setA);
  const bDealbreakersFailed = getFailedDealbreakers(b, a.setA);
  const passesBothDealbreakers =
    aDealbreakersFailed.length === 0 && bDealbreakersFailed.length === 0;
  // PDR: close matches miss exactly 1 of your own dealbreakers
  const isCloseMatchForA =
    bDealbreakersFailed.length === 0 && aDealbreakersFailed.length === 1;

  const sharedTags = buildSharedTags(a.setA, b.setA, 3);

  return {
    score,
    exactScore,
    aToB,
    bToA,
    aDealbreakersFailed,
    bDealbreakersFailed,
    passesBothDealbreakers,
    isCloseMatchForA,
    sharedTags,
  };
}

/**
 * Computes compatibility between a solo viewer and an open 2/3 group.
 * Group match % is the LOWEST of the pair scores (min), so a poor fit isn't hidden.
 */
export function computeGroupMatch(
  viewer: ProfileAnswers,
  members: { userId: string; name: string; answers: ProfileAnswers }[]
): GroupMatchResult {
  if (members.length === 0) {
    return {
      score: 0,
      exactScore: 0,
      pairScores: [],
      passesAllDealbreakers: false,
      isCloseMatchForViewer: false,
      sharedTags: [],
    };
  }

  let minExact = Infinity;
  let allMembersPassViewer = true;
  const viewerFailedUnique = new Set<SetBQuestionKey>();
  const pairScores: { userId: string; name: string; score: number }[] = [];
  const tagCounts = new Map<string, number>();

  for (const m of members) {
    const pair = computePairMatch(viewer, m.answers);
    pairScores.push({ userId: m.userId, name: m.name, score: pair.score });
    if (pair.exactScore < minExact) {
      minExact = pair.exactScore;
    }
    if (pair.bDealbreakersFailed.length > 0) {
      allMembersPassViewer = false;
    }
    for (const key of pair.aDealbreakersFailed) {
      viewerFailedUnique.add(key);
    }
    for (const tag of pair.sharedTags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }

  // Prefer tags shared across all members first
  const sharedTags = Array.from(tagCounts.entries())
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3)
    .map(([tag]) => tag);

  const passesAllDealbreakers = allMembersPassViewer && viewerFailedUnique.size === 0;
  const isCloseMatchForViewer = allMembersPassViewer && viewerFailedUnique.size === 1;

  const exactScore = Number.isFinite(minExact) ? minExact : 0;
  return {
    score: Math.round(exactScore),
    exactScore,
    pairScores,
    passesAllDealbreakers,
    isCloseMatchForViewer,
    sharedTags,
  };
}

/**
 * Checks whether a candidate C can legally join group members {A, B}
 * based on mutual dealbreakers (both ways with every member).
 */
export function passesGroupDealbreakers(
  candidate: ProfileAnswers,
  members: ProfileAnswers[]
): boolean {
  for (const member of members) {
    if (getFailedDealbreakers(candidate, member.setA).length > 0) return false;
    if (getFailedDealbreakers(member, candidate.setA).length > 0) return false;
  }
  return true;
}
