import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { createCloudinarySignature, isCloudinaryConfigured } from "@/lib/cloudinary";

export async function POST() {
  try {
    await requireApiAuth();
    if (!isCloudinaryConfigured()) {
      throw new AppError("Photo uploads are not configured yet.", 503);
    }
    const timestamp = Math.round(Date.now() / 1000);
    const folder = "getyoursaarthi/avatars";
    const signature = createCloudinarySignature({ timestamp, folder });

    return NextResponse.json({
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      timestamp,
      folder,
      signature,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
