import { NextResponse, type NextRequest } from "next/server";
import { isDisabledPath } from "@/lib/features";

/** Hide pages and API routes of features that are switched off in this release (see src/lib/features.ts). */
export function proxy(req: NextRequest) {
  if (!isDisabledPath(req.nextUrl.pathname)) return NextResponse.next();
  return req.nextUrl.pathname.startsWith("/api/")
    ? NextResponse.json({ error: "not_available" }, { status: 404 })
    : new NextResponse("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export const config = { matcher: ["/login/:path*", "/i/:path*", "/pay/:path*", "/api/:path*"] };
