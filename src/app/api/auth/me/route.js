import { NextResponse, connection } from "next/server";

import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  // Authentication requires request-specific cookies.
  await connection();

  try {
    const user = await getCurrentUser();

    return NextResponse.json(
      { user },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("GET /api/auth/me:", error);

    return NextResponse.json(
      { message: "Unable to verify your session." },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}
