import { NextResponse } from "next/server";
import { requireApiApproved } from "@/lib/session";
import { handleApiError } from "@/lib/http";
import { getMatchFeedForUser } from "@/lib/feed";

export async function GET(req: Request) {
  try {
    const user = await requireApiApproved();
    const { searchParams } = new URL(req.url);
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const feed = await getMatchFeedForUser(user.id, page, 20);
    return NextResponse.json(feed);
  } catch (error) {
    return handleApiError(error);
  }
}
