import { z } from "zod";

export const SINGLE_QUESTION_KEYS = [
  "sleepNormal",
  "cleaning",
  "lightNoise",
  "smoking",
  "drinking",
  "visitors",
  "food",
  "sleepExam",
  "studyHabit",
  "year",
  "religion",
  "course",
  "goal",
  "outings",
] as const;

export const SET_B_QUESTION_KEYS = [
  "sleepNormal",
  "cleaning",
  "lightNoise",
  "smoking",
  "drinking",
  "visitors",
  "food",
  "year",
  "course",
] as const;

export type SingleQuestionKey = (typeof SINGLE_QUESTION_KEYS)[number];
export type SetBQuestionKey = (typeof SET_B_QUESTION_KEYS)[number];
export type QuestionKey = SingleQuestionKey | "interests";

export interface QuestionOption {
  value: string;
  label: string;
  shortTag?: string;
}

export interface QuestionDef {
  id: number;
  key: QuestionKey;
  title: string;
  promptA: string;
  promptB?: string;
  weight: number;
  setB: boolean;
  ordered: boolean;
  requiredInSetB?: boolean;
  hiddenFromOthers: boolean;
  isMultiInterests?: boolean;
  options: readonly QuestionOption[];
}

export const INTEREST_OPTIONS = [
  { value: "cricket", label: "Cricket" },
  { value: "football", label: "Football" },
  { value: "badminton", label: "Badminton" },
  { value: "gym", label: "Gym" },
  { value: "music", label: "Music" },
  { value: "gaming", label: "Gaming" },
  { value: "reading", label: "Reading" },
  { value: "movies", label: "Movies" },
  { value: "art", label: "Art" },
  { value: "coding", label: "Coding" },
] as const;

export type InterestValue = (typeof INTEREST_OPTIONS)[number]["value"];

export const QUESTIONS: readonly QuestionDef[] = [
  {
    id: 1,
    key: "sleepNormal",
    title: "Sleep (normal days)",
    promptA: "When do you usually sleep and wake up on normal days?",
    promptB: "Which sleep schedules are you okay living with?",
    weight: 12,
    setB: true,
    ordered: true,
    requiredInSetB: true,
    hiddenFromOthers: false,
    options: [
      { value: "early", label: "Before 11 pm, up before 7", shortTag: "Early sleeper" },
      { value: "mid", label: "11 pm to 1 am, up 7 to 9", shortTag: "11 pm–1 am sleeper" },
      { value: "late", label: "After 1 am, up after 9", shortTag: "Night owl" },
    ],
  },
  {
    id: 2,
    key: "cleaning",
    title: "Cleaning room & bathroom",
    promptA: "How often do you clean the room and bathroom?",
    promptB: "What cleaning habit do you expect from a roommate?",
    weight: 12,
    setB: true,
    ordered: true,
    requiredInSetB: true,
    hiddenFromOthers: false,
    options: [
      { value: "daily", label: "Daily", shortTag: "Cleans daily" },
      { value: "few_times_week", label: "2–3 times a week", shortTag: "Cleans 2–3×/wk" },
      { value: "weekly_or_less", label: "Weekly or less", shortTag: "Relaxed cleaning" },
    ],
  },
  {
    id: 3,
    key: "lightNoise",
    title: "Light & noise at night",
    promptA: "What night-time room environment do you need?",
    promptB: "Which night-time habits are okay for you?",
    weight: 11,
    setB: true,
    ordered: true,
    hiddenFromOthers: false,
    options: [
      { value: "dark_quiet", label: "Dark and quiet", shortTag: "Dark & quiet" },
      { value: "lamp_headphones", label: "Lamp and headphones are fine", shortTag: "Lamp & headphones" },
      { value: "lights_speaker", label: "Lights and speaker are fine", shortTag: "Lights & speaker ok" },
    ],
  },
  {
    id: 4,
    key: "smoking",
    title: "Smoking",
    promptA: "Do you smoke?",
    promptB: "Which smoking habits are you comfortable with?",
    weight: 11,
    setB: true,
    ordered: true,
    hiddenFromOthers: true,
    options: [
      { value: "never", label: "Never" },
      { value: "sometimes", label: "Sometimes" },
      { value: "regularly", label: "Regularly" },
    ],
  },
  {
    id: 5,
    key: "drinking",
    title: "Drinking",
    promptA: "Do you drink alcohol?",
    promptB: "Which drinking habits are you comfortable with?",
    weight: 9,
    setB: true,
    ordered: true,
    hiddenFromOthers: true,
    options: [
      { value: "never", label: "Never" },
      { value: "sometimes", label: "Sometimes" },
      { value: "regularly", label: "Regularly" },
    ],
  },
  {
    id: 6,
    key: "visitors",
    title: "Visitors in the room",
    promptA: "How often do you have friends over in the room?",
    promptB: "How often are visitors okay in the room?",
    weight: 9,
    setB: true,
    ordered: true,
    hiddenFromOthers: false,
    options: [
      { value: "rarely", label: "Rarely", shortTag: "Quiet room" },
      { value: "weekly", label: "1–2 times a week", shortTag: "Occasional visitors" },
      { value: "daily", label: "Almost daily", shortTag: "Frequent visitors" },
    ],
  },
  {
    id: 7,
    key: "food",
    title: "Food preference",
    promptA: "What is your food habit?",
    promptB: "Which food habits are you okay sharing a room with?",
    weight: 7,
    setB: true,
    ordered: false,
    hiddenFromOthers: false,
    options: [
      { value: "veg", label: "Veg", shortTag: "Veg" },
      { value: "egg", label: "Egg but no meat", shortTag: "Eggetarian" },
      { value: "non_veg", label: "Non-veg", shortTag: "Non-veg" },
    ],
  },
  {
    id: 8,
    key: "sleepExam",
    title: "Sleep (exam days)",
    promptA: "How do you sleep and study during exams?",
    weight: 6,
    setB: false,
    ordered: true,
    hiddenFromOthers: false,
    options: [
      { value: "early_morning", label: "Sleep early, study in the morning", shortTag: "Morning exam prep" },
      { value: "till_2am", label: "Study till about 2 am", shortTag: "Exam prep till 2 am" },
      { value: "all_night", label: "Study most of the night", shortTag: "Exam all-nighters" },
    ],
  },
  {
    id: 9,
    key: "studyHabit",
    title: "Study habit",
    promptA: "How regularly do you study?",
    weight: 6,
    setB: false,
    ordered: true,
    hiddenFromOthers: false,
    options: [
      { value: "daily", label: "2 hours daily", shortTag: "Studies daily" },
      { value: "few_times_week", label: "A few times a week", shortTag: "Steady studier" },
      { value: "exams_only", label: "Only on exam days", shortTag: "Exam-time studier" },
    ],
  },
  {
    id: 10,
    key: "year",
    title: "Year",
    promptA: "Which year are you in?",
    promptB: "Which years would you prefer to room with?",
    weight: 4,
    setB: true,
    ordered: false,
    hiddenFromOthers: false,
    options: [
      { value: "1st", label: "1st", shortTag: "1st Year" },
      { value: "2nd", label: "2nd", shortTag: "2nd Year" },
      { value: "3rd", label: "3rd", shortTag: "3rd Year" },
      { value: "4th", label: "4th", shortTag: "4th Year" },
    ],
  },
  {
    id: 11,
    key: "religion",
    title: "Religious practice",
    promptA: "How would you describe your religious practice?",
    weight: 4,
    setB: false,
    ordered: true,
    hiddenFromOthers: true,
    options: [
      { value: "daily_prayer", label: "Daily puja or prayer" },
      { value: "believer", label: "Believer" },
      { value: "atheist", label: "Atheist" },
    ],
  },
  {
    id: 12,
    key: "course",
    title: "Course",
    promptA: "Which course are you pursuing?",
    promptB: "Which courses would you prefer to room with?",
    weight: 3,
    setB: true,
    ordered: false,
    hiddenFromOthers: false,
    options: [
      { value: "btech", label: "BTech", shortTag: "BTech" },
      { value: "bca", label: "BCA", shortTag: "BCA" },
      { value: "bsc_nursing", label: "BSc Nursing", shortTag: "BSc Nursing" },
      { value: "bcom", label: "BCom", shortTag: "BCom" },
    ],
  },
  {
    id: 13,
    key: "goal",
    title: "Goal after college",
    promptA: "What is your main goal after college?",
    weight: 2,
    setB: false,
    ordered: false,
    hiddenFromOthers: false,
    options: [
      { value: "job", label: "Job", shortTag: "Job focused" },
      { value: "higher_studies", label: "Higher studies", shortTag: "Higher studies" },
      { value: "govt_exam", label: "Government exam", shortTag: "Govt exam prep" },
      { value: "business", label: "Business", shortTag: "Startup/Business" },
      { value: "not_sure", label: "Not sure", shortTag: "Exploring" },
    ],
  },
  {
    id: 14,
    key: "interests",
    title: "Interests (pick up to 3)",
    promptA: "Pick up to 3 interests you enjoy.",
    weight: 2,
    setB: false,
    ordered: false,
    hiddenFromOthers: false,
    isMultiInterests: true,
    options: INTEREST_OPTIONS,
  },
  {
    id: 15,
    key: "outings",
    title: "Outings",
    promptA: "How often do you go out with friends?",
    weight: 2,
    setB: false,
    ordered: true,
    hiddenFromOthers: false,
    options: [
      { value: "rarely", label: "Rarely", shortTag: "Homebody" },
      { value: "weekends", label: "Weekends", shortTag: "Weekend outings" },
      { value: "very_often", label: "Very often", shortTag: "Loves going out" },
    ],
  },
] as const;

export const QUESTION_BY_KEY: Record<QuestionKey, QuestionDef> = Object.fromEntries(
  QUESTIONS.map((q) => [q.key, q])
) as Record<QuestionKey, QuestionDef>;

export const TOTAL_WEIGHT = QUESTIONS.reduce((sum, q) => sum + q.weight, 0);

export const HIDDEN_QUESTION_KEYS = new Set<QuestionKey>([
  "smoking",
  "drinking",
  "religion",
]);

export const SET_B_QUESTIONS = QUESTIONS.filter((q) => q.setB);
export const SET_B_KEYS_SET = new Set<SetBQuestionKey>(SET_B_QUESTION_KEYS);

export type SetAAnswers = {
  [K in SingleQuestionKey]: string;
} & {
  interests: InterestValue[];
};

export type SetBValue = "ANY" | string[];

export type SetBAnswers = {
  [K in SetBQuestionKey]: SetBValue;
};

export interface ProfileAnswers {
  setA: SetAAnswers;
  setB: SetBAnswers;
  dealbreakers: SetBQuestionKey[];
}

function enumValidator(key: QuestionKey) {
  const allowed = new Set(QUESTION_BY_KEY[key].options.map((o) => o.value));
  return z.string().refine((val) => allowed.has(val), {
    message: `Invalid option for ${QUESTION_BY_KEY[key].title}`,
  });
}

const interestValues = new Set<string>(INTEREST_OPTIONS.map((o) => o.value));

export const setASchema = z.object({
  sleepNormal: enumValidator("sleepNormal"),
  cleaning: enumValidator("cleaning"),
  lightNoise: enumValidator("lightNoise"),
  smoking: enumValidator("smoking"),
  drinking: enumValidator("drinking"),
  visitors: enumValidator("visitors"),
  food: enumValidator("food"),
  sleepExam: enumValidator("sleepExam"),
  studyHabit: enumValidator("studyHabit"),
  year: enumValidator("year"),
  religion: enumValidator("religion"),
  course: enumValidator("course"),
  goal: enumValidator("goal"),
  interests: z
    .array(z.string().refine((v) => interestValues.has(v), "Invalid interest"))
    .max(3, "Pick up to 3 interests")
    .transform((arr) => Array.from(new Set(arr)) as InterestValue[]),
  outings: enumValidator("outings"),
});

function setBFieldValidator(key: SetBQuestionKey, disallowAny = false) {
  const def = QUESTION_BY_KEY[key];
  const allowed = new Set(def.options.map((o) => o.value));
  return z.union([
    z.literal("ANY").refine(() => !disallowAny, {
      message: `${def.title} preference cannot be "Any"`,
    }),
    z
      .array(z.string().refine((val) => allowed.has(val), `Invalid option for ${def.title}`))
      .min(1, `Select at least one option for ${def.title}`)
      .transform((arr) => Array.from(new Set(arr))),
  ]);
}

export const setBSchema = z
  .object({
    sleepNormal: setBFieldValidator("sleepNormal", true),
    cleaning: setBFieldValidator("cleaning", true),
    lightNoise: setBFieldValidator("lightNoise"),
    smoking: setBFieldValidator("smoking"),
    drinking: setBFieldValidator("drinking"),
    visitors: setBFieldValidator("visitors"),
    food: setBFieldValidator("food"),
    year: setBFieldValidator("year"),
    course: setBFieldValidator("course"),
  })
  .superRefine((val, ctx) => {
    // Also disallow selecting all options on required sleep/cleanliness?
    // Wait: PDR says "Sleep and cleanliness preferences cannot be 'Any'". Allowing specific picks is fine;
    // selecting all options is treated identically to "Any" during scoring, so disallow all-selected only if desired.
    // Let's explicitly prevent picking every option for sleepNormal and cleaning so they stay meaningful preferences.
    const required: SetBQuestionKey[] = ["sleepNormal", "cleaning"];
    for (const key of required) {
      const value = val[key];
      const totalOpts = QUESTION_BY_KEY[key].options.length;
      if (value === "ANY" || (Array.isArray(value) && value.length >= totalOpts)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `${QUESTION_BY_KEY[key].title} preference cannot be "Any" (leave at least one option unselected).`,
        });
      }
    }
  });

export const profileAnswersSchema = z
  .object({
    setA: setASchema,
    setB: setBSchema,
    dealbreakers: z
      .array(z.enum(SET_B_QUESTION_KEYS))
      .transform((arr) => Array.from(new Set(arr))),
  })
  .superRefine((data, ctx) => {
    for (const key of data.dealbreakers) {
      const pref = data.setB[key];
      const totalOpts = QUESTION_BY_KEY[key].options.length;
      if (pref === "ANY" || (Array.isArray(pref) && pref.length >= totalOpts)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["dealbreakers"],
          message: `Cannot mark "${QUESTION_BY_KEY[key].title}" as a dealbreaker when set to "Any".`,
        });
      }
    }
  });

export function getOptionLabel(key: QuestionKey, value: string): string {
  return QUESTION_BY_KEY[key].options.find((o) => o.value === value)?.label ?? value;
}

export function getOptionShortTag(key: QuestionKey, value: string): string {
  const opt = QUESTION_BY_KEY[key].options.find((o) => o.value === value);
  return opt?.shortTag ?? opt?.label ?? value;
}

/**
 * Strips hidden privacy-sensitive answers (smoking, drinking, religion)
 * before sending any other student's profile data to the client.
 */
export function sanitizePublicSetA(setA: SetAAnswers) {
  return {
    sleepNormal: { value: setA.sleepNormal, label: getOptionLabel("sleepNormal", setA.sleepNormal) },
    cleaning: { value: setA.cleaning, label: getOptionLabel("cleaning", setA.cleaning) },
    lightNoise: { value: setA.lightNoise, label: getOptionLabel("lightNoise", setA.lightNoise) },
    visitors: { value: setA.visitors, label: getOptionLabel("visitors", setA.visitors) },
    food: { value: setA.food, label: getOptionLabel("food", setA.food) },
    sleepExam: { value: setA.sleepExam, label: getOptionLabel("sleepExam", setA.sleepExam) },
    studyHabit: { value: setA.studyHabit, label: getOptionLabel("studyHabit", setA.studyHabit) },
    year: { value: setA.year, label: getOptionLabel("year", setA.year) },
    course: { value: setA.course, label: getOptionLabel("course", setA.course) },
    goal: { value: setA.goal, label: getOptionLabel("goal", setA.goal) },
    interests: setA.interests.map((v) => ({ value: v, label: getOptionLabel("interests", v) })),
    outings: { value: setA.outings, label: getOptionLabel("outings", setA.outings) },
  };
}
