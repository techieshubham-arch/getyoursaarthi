import { describe, expect, it } from "vitest";
import {
  buildSharedTags,
  computeGroupMatch,
  computeOneWayScore,
  computePairMatch,
  passesGroupDealbreakers,
} from "./matching";
import {
  HIDDEN_QUESTION_KEYS,
  QUESTION_BY_KEY,
  TOTAL_WEIGHT,
  profileAnswersSchema,
  type ProfileAnswers,
} from "./questionnaire";

function makeProfile(overrides: Partial<ProfileAnswers> = {}): ProfileAnswers {
  return {
    setA: {
      sleepNormal: "mid",
      cleaning: "daily",
      lightNoise: "lamp_headphones",
      smoking: "never",
      drinking: "never",
      visitors: "rarely",
      food: "veg",
      sleepExam: "till_2am",
      studyHabit: "daily",
      year: "2nd",
      religion: "believer",
      course: "btech",
      goal: "job",
      interests: ["coding", "music"],
      outings: "weekends",
      ...overrides.setA,
    },
    setB: {
      sleepNormal: ["mid"],
      cleaning: ["daily"],
      lightNoise: "ANY",
      smoking: ["never"],
      drinking: ["never"],
      visitors: "ANY",
      food: "ANY",
      year: "ANY",
      course: "ANY",
      ...overrides.setB,
    },
    dealbreakers: overrides.dealbreakers ?? [],
  };
}

describe("questionnaire weights & validation", () => {
  it("sums all 15 question weights to exactly 100", () => {
    expect(TOTAL_WEIGHT).toBe(100);
  });

  it("rejects ANY on sleepNormal and cleaning preferences", () => {
    const badSleep = makeProfile({ setB: { ...makeProfile().setB, sleepNormal: "ANY" } });
    expect(profileAnswersSchema.safeParse(badSleep).success).toBe(false);

    const badClean = makeProfile({ setB: { ...makeProfile().setB, cleaning: "ANY" } });
    expect(profileAnswersSchema.safeParse(badClean).success).toBe(false);
  });

  it("rejects dealbreaker on a question set to ANY", () => {
    const bad = makeProfile({
      setB: { ...makeProfile().setB, food: "ANY" },
      dealbreakers: ["food"],
    });
    expect(profileAnswersSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects selecting all options on sleepNormal", () => {
    const bad = makeProfile({
      setB: { ...makeProfile().setB, sleepNormal: ["early", "mid", "late"] },
    });
    expect(profileAnswersSchema.safeParse(bad).success).toBe(false);
  });
});

describe("matching engine", () => {
  it("scores identical profiles at 100%", () => {
    const a = makeProfile();
    const b = makeProfile();
    const result = computePairMatch(a, b);
    expect(result.score).toBe(100);
    expect(result.passesBothDealbreakers).toBe(true);
  });

  it("gives half points for neighbouring ordered options (including Set B multi-select)", () => {
    const a = makeProfile({
      setB: {
        ...makeProfile().setB,
        sleepNormal: ["early"], // candidate is 'mid' (distance 1 -> half points = 6 / 12)
        cleaning: ["daily"],
        smoking: "ANY",
        drinking: "ANY",
      },
    });
    const b = makeProfile({
      setA: {
        ...makeProfile().setA,
        sleepNormal: "mid",
      },
    });
    const oneWay = computeOneWayScore(a, b);
    // Expected possible: 12 (sleep) + 12 (clean) + 6 (exam) + 6 (study) + 4 (religion) + 2 (goal) + 2 (interests) + 2 (outings) = 46
    // Lost: 6 on sleepNormal -> 40 / 46
    expect(oneWay.pointsPossible).toBe(46);
    expect(oneWay.pointsEarned).toBe(40);
  });

  it("does NOT give half points for unordered options like food", () => {
    const a = makeProfile({
      setB: {
        ...makeProfile().setB,
        smoking: "ANY",
        drinking: "ANY",
        food: ["veg"], // candidate is 'egg' -> 0 points
      },
    });
    const b = makeProfile({
      setA: { ...makeProfile().setA, food: "egg" },
    });
    const oneWay = computeOneWayScore(a, b);
    // Possible: 12+12+7+6+6+4+2+2+2 = 53, earned: 53 - 7 = 46
    expect(oneWay.pointsPossible).toBe(53);
    expect(oneWay.pointsEarned).toBe(46);
  });

  it("skips interests when EITHER student picks none", () => {
    const a = makeProfile({ setA: { ...makeProfile().setA, interests: ["coding"] } });
    const b = makeProfile({ setA: { ...makeProfile().setA, interests: [] } });
    const oneWay = computeOneWayScore(a, b);
    // With smoking & drinking active: 12+12+11+9+6+6+4+2+2 = 64 (interests 2 pts skipped)
    expect(oneWay.pointsPossible).toBe(64);
    expect(oneWay.score).toBe(100);
  });

  it("scores interests using Jaccard similarity (shared / union)", () => {
    const a = makeProfile({
      setA: { ...makeProfile().setA, interests: ["coding", "music"] },
    });
    const b = makeProfile({
      setA: { ...makeProfile().setA, interests: ["coding", "gym"] },
    });
    const oneWay = computeOneWayScore(a, b);
    // shared=1 (coding), union=3 (coding, music, gym) -> 2 * (1/3) = 0.6667 earned on interests
    // possible = 66, earned = 64 + 2/3
    expect(oneWay.pointsPossible).toBe(66);
    expect(oneWay.pointsEarned).toBeCloseTo(64 + 2 / 3, 5);
  });

  it("uses geometric mean sqrt(A->B * B->A)", () => {
    const a = makeProfile({
      setA: { ...makeProfile().setA, sleepNormal: "early", cleaning: "daily" },
      setB: { ...makeProfile().setB, sleepNormal: ["early"], cleaning: ["daily"] },
    });
    const b = makeProfile({
      setA: { ...makeProfile().setA, sleepNormal: "late", cleaning: "daily" },
      setB: { ...makeProfile().setB, sleepNormal: ["early"], cleaning: ["daily"] },
    });
    const res = computePairMatch(a, b);
    const expected = Math.sqrt(res.aToB.score * res.bToA.score);
    expect(res.exactScore).toBeCloseTo(expected, 5);
  });

  it("detects close matches missing exactly 1 of viewer's own dealbreakers", () => {
    const viewer = makeProfile({
      setB: { ...makeProfile().setB, smoking: ["never"], drinking: ["never"] },
      dealbreakers: ["smoking", "drinking"],
    });
    const missesOne = makeProfile({
      setA: { ...makeProfile().setA, smoking: "sometimes", drinking: "never" },
    });
    const missesTwo = makeProfile({
      setA: { ...makeProfile().setA, smoking: "sometimes", drinking: "sometimes" },
    });

    const r1 = computePairMatch(viewer, missesOne);
    expect(r1.passesBothDealbreakers).toBe(false);
    expect(r1.isCloseMatchForA).toBe(true);

    const r2 = computePairMatch(viewer, missesTwo);
    expect(r2.passesBothDealbreakers).toBe(false);
    expect(r2.isCloseMatchForA).toBe(false);
  });

  it("never leaks smoking, drinking, or religion in shared tags", () => {
    const a = makeProfile();
    const b = makeProfile();
    const tags = buildSharedTags(a.setA, b.setA, 10);
    const hiddenLabels = Array.from(HIDDEN_QUESTION_KEYS).flatMap((k) =>
      QUESTION_BY_KEY[k].options.flatMap((o) => [o.label, o.shortTag ?? ""])
    );
    for (const tag of tags) {
      expect(hiddenLabels).not.toContain(tag);
    }
    expect(tags.length).toBeGreaterThanOrEqual(3);
  });

  it("computes group score as the MINIMUM pair score (not average)", () => {
    const viewer = makeProfile({
      setA: { ...makeProfile().setA, sleepNormal: "early", cleaning: "daily" },
      setB: { ...makeProfile().setB, sleepNormal: ["early"], cleaning: ["daily"] },
    });
    const greatMember = makeProfile({
      setA: { ...makeProfile().setA, sleepNormal: "early", cleaning: "daily" },
      setB: { ...makeProfile().setB, sleepNormal: ["early"], cleaning: ["daily"] },
    });
    const poorMember = makeProfile({
      setA: { ...makeProfile().setA, sleepNormal: "late", cleaning: "weekly_or_less", lightNoise: "lights_speaker" },
      setB: { ...makeProfile().setB, sleepNormal: ["late"], cleaning: ["weekly_or_less"] },
    });

    const pairPoor = computePairMatch(viewer, poorMember);
    const groupRes = computeGroupMatch(viewer, [
      { userId: "1", name: "Good", answers: greatMember },
      { userId: "2", name: "Poor", answers: poorMember },
    ]);
    expect(groupRes.score).toBe(pairPoor.score);
    expect(passesGroupDealbreakers(viewer, [greatMember, poorMember])).toBe(true);
  });

  it("scores 1,000 candidates well under 2 seconds", () => {
    const viewer = makeProfile();
    const pool = Array.from({ length: 1000 }, (_, i) =>
      makeProfile({
        setA: {
          ...makeProfile().setA,
          sleepNormal: i % 3 === 0 ? "early" : i % 3 === 1 ? "mid" : "late",
          cleaning: i % 2 === 0 ? "daily" : "few_times_week",
          interests: i % 2 === 0 ? ["coding", "cricket"] : ["music", "gym"],
        },
      })
    );

    const start = performance.now();
    const results = pool.map((cand) => computePairMatch(viewer, cand));
    results.sort((x, y) => y.exactScore - x.exactScore);
    const elapsedMs = performance.now() - start;

    expect(results).toHaveLength(1000);
    expect(elapsedMs).toBeLessThan(500);
  });
});
