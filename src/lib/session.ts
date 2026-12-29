import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { prisma } from "./prisma";

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function isGoogleAuthConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL?.trim() &&
      process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export async function getSession() {
  if (!isDatabaseConfigured()) return null;
  try {
    return await auth.api.getSession({
      headers: await headers(),
    });
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  if (!isDatabaseConfigured()) return null;
  const session = await getSession();
  if (!session?.user?.id) return null;

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        profile: true,
        groupMember: {
          include: {
            group: {
              include: {
                members: {
                  include: {
                    user: {
                      select: {
                        id: true,
                        name: true,
                        phone: true,
                        photoUrl: true,
                        image: true,
                        gender: true,
                        hostel: true,
                        verified: true,
                        deletedAt: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user || user.deletedAt) return null;
    return user;
  } catch {
    return null;
  }
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function requireApiAuth() {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Please sign in to continue.", 401);
  return user;
}

export async function requireApiApproved() {
  const user = await requireApiAuth();
  if (user.role === "ADMIN") return user;
  if (!user.verified || user.verificationStatus !== "APPROVED") {
    throw new AuthError("Your account is waiting for admin approval.", 403);
  }
  if (!user.gender || !user.hostel) {
    throw new AuthError("Please complete your onboarding details first.", 403);
  }
  return user;
}

export async function requireApiAdmin() {
  const user = await requireApiAuth();
  if (user.role !== "ADMIN") {
    throw new AuthError("Admin access required.", 403);
  }
  return user;
}

export async function requirePageUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

export async function requirePageApproved() {
  const user = await requirePageUser();
  if (user.role === "ADMIN") return user;
  if (!user.phone || !user.gender || !user.hostel || !user.rollNumber) {
    redirect("/onboarding");
  }
  if (!user.verified || user.verificationStatus !== "APPROVED") {
    redirect("/pending");
  }
  return user;
}

export async function requirePageAdmin() {
  const user = await requirePageUser();
  if (user.role !== "ADMIN") redirect("/feed");
  return user;
}
