import crypto from "crypto";

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function createCloudinarySignature(params: {
  timestamp: number;
  folder: string;
}): string {
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!apiSecret) {
    throw new Error("Cloudinary is not configured.");
  }
  const toSign = `folder=${params.folder}&timestamp=${params.timestamp}${apiSecret}`;
  return crypto.createHash("sha1").update(toSign).digest("hex");
}
