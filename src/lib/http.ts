import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "./session";

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function handleApiError(error: unknown) {
  if (error instanceof AuthError || error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    const first = error.issues[0]?.message ?? "Invalid input";
    return NextResponse.json(
      { error: first, issues: error.issues },
      { status: 400 }
    );
  }
  console.error("API error:", error);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}
