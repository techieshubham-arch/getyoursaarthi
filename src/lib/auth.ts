import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./prisma";

const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  baseURL: process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
  user: {
    additionalFields: {
      phone: { type: "string", required: false, input: false },
      gender: { type: "string", required: false, input: false },
      hostel: { type: "string", required: false, input: false },
      rollNumber: { type: "string", required: false, input: false },
      role: { type: "string", required: false, defaultValue: "STUDENT", input: false },
      verified: { type: "boolean", required: false, defaultValue: false, input: false },
      verificationStatus: {
        type: "string",
        required: false,
        defaultValue: "PENDING",
        input: false,
      },
      photoUrl: { type: "string", required: false, input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          if (adminEmail && user.email.toLowerCase() === adminEmail) {
            await prisma.user.update({
              where: { id: user.id },
              data: {
                role: "ADMIN",
                verified: true,
                verificationStatus: "APPROVED",
              },
            });
          }
        },
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14, // 14 days
    updateAge: 60 * 60 * 24, // refresh daily
  },
});

export type AuthSession = typeof auth.$Infer.Session;
