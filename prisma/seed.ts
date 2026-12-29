import { PrismaClient } from "@prisma/client";
import { HOSTELS_BY_GENDER } from "../src/lib/constants";
import { INTEREST_OPTIONS, QUESTION_BY_KEY } from "../src/lib/questionnaire";

const prisma = new PrismaClient();

function pick<T>(arr: readonly T[], i: number): T {
  return arr[i % arr.length];
}

async function seedAdmin() {
  const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    console.log("Skipping admin seed: ADMIN_SEED_EMAIL is not set.");
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { role: "ADMIN", verified: true, verificationStatus: "APPROVED" },
    });
    console.log(`Promoted existing user ${adminEmail} to ADMIN.`);
  } else {
    console.log(`Admin email ${adminEmail} will auto-promote upon first Google sign-in.`);
  }
}

async function seedDemoStudents(count = 1000) {
  console.log(`Seeding ${count} synthetic students for performance testing...`);
  const sleepOpts = QUESTION_BY_KEY.sleepNormal.options.map((o) => o.value);
  const cleanOpts = QUESTION_BY_KEY.cleaning.options.map((o) => o.value);
  const lightOpts = QUESTION_BY_KEY.lightNoise.options.map((o) => o.value);
  const smokeOpts = QUESTION_BY_KEY.smoking.options.map((o) => o.value);
  const drinkOpts = QUESTION_BY_KEY.drinking.options.map((o) => o.value);
  const visitOpts = QUESTION_BY_KEY.visitors.options.map((o) => o.value);
  const foodOpts = QUESTION_BY_KEY.food.options.map((o) => o.value);
  const examOpts = QUESTION_BY_KEY.sleepExam.options.map((o) => o.value);
  const studyOpts = QUESTION_BY_KEY.studyHabit.options.map((o) => o.value);
  const yearOpts = QUESTION_BY_KEY.year.options.map((o) => o.value);
  const relOpts = QUESTION_BY_KEY.religion.options.map((o) => o.value);
  const courseOpts = QUESTION_BY_KEY.course.options.map((o) => o.value);
  const goalOpts = QUESTION_BY_KEY.goal.options.map((o) => o.value);
  const outOpts = QUESTION_BY_KEY.outings.options.map((o) => o.value);
  const intOpts = INTEREST_OPTIONS.map((o) => o.value);

  for (let i = 1; i <= count; i += 1) {
    const gender = i % 2 === 0 ? "MALE" : "FEMALE";
    const hostel = pick(HOSTELS_BY_GENDER[gender], i);
    const email = `demo.student.${i}@getyoursaarthi.local`;
    const rollNumber = `2301${String(i).padStart(5, "0")}`;

    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        name: `Hosteller ${i}`,
        email,
        emailVerified: true,
        phone: `+9198765${String(i).padStart(5, "0")}`,
        gender,
        hostel,
        rollNumber,
        role: "STUDENT",
        verified: true,
        verificationStatus: "APPROVED",
      },
    });

    const prefSleep = pick(sleepOpts, i);
    const prefClean = pick(cleanOpts, i + 1);

    await prisma.profile.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        isComplete: true,
        setA: {
          sleepNormal: pick(sleepOpts, i),
          cleaning: pick(cleanOpts, i + 1),
          lightNoise: pick(lightOpts, i + 2),
          smoking: pick(smokeOpts, i),
          drinking: pick(drinkOpts, i + 1),
          visitors: pick(visitOpts, i + 2),
          food: pick(foodOpts, i),
          sleepExam: pick(examOpts, i + 1),
          studyHabit: pick(studyOpts, i + 2),
          year: pick(yearOpts, i),
          religion: pick(relOpts, i + 1),
          course: pick(courseOpts, i),
          goal: pick(goalOpts, i + 2),
          interests: [pick(intOpts, i), pick(intOpts, i + 3)],
          outings: pick(outOpts, i),
        },
        setB: {
          sleepNormal: [prefSleep],
          cleaning: [prefClean],
          lightNoise: i % 3 === 0 ? "ANY" : [pick(lightOpts, i + 2)],
          smoking: [pick(smokeOpts, 0)],
          drinking: i % 4 === 0 ? "ANY" : [pick(drinkOpts, 0)],
          visitors: "ANY",
          food: i % 2 === 0 ? [pick(foodOpts, i)] : "ANY",
          year: "ANY",
          course: "ANY",
        },
        dealbreakers: i % 3 === 0 ? ["smoking"] : [],
      },
    });
  }

  console.log("Demo student seeding complete.");
}

async function main() {
  await seedAdmin();
  if (process.argv.includes("--demo")) {
    await seedDemoStudents(1000);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
