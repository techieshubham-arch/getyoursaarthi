import { prisma } from "./prisma";

/**
 * Returns every user ID that has a BLOCK relationship with ANY of the provided userIds
 * in either direction (byUserId -> againstUserId OR againstUserId -> byUserId).
 */
export async function getBlockedUserIdsForUsers(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();

  const rows = await prisma.blockReport.findMany({
    where: {
      type: "BLOCK",
      OR: [{ byUserId: { in: userIds } }, { againstUserId: { in: userIds } }],
    },
    select: {
      byUserId: true,
      againstUserId: true,
    },
  });

  const own = new Set(userIds);
  const blocked = new Set<string>();
  for (const row of rows) {
    if (!own.has(row.byUserId)) blocked.add(row.byUserId);
    if (!own.has(row.againstUserId)) blocked.add(row.againstUserId);
  }
  return blocked;
}

/**
 * Returns true if any pair across setA and setB has a BLOCK in either direction.
 */
export async function hasAnyBlockBetween(setA: string[], setB: string[]): Promise<boolean> {
  if (setA.length === 0 || setB.length === 0) return false;
  const count = await prisma.blockReport.count({
    where: {
      type: "BLOCK",
      OR: [
        { byUserId: { in: setA }, againstUserId: { in: setB } },
        { byUserId: { in: setB }, againstUserId: { in: setA } },
      ],
    },
  });
  return count > 0;
}
