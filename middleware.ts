import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  hasPermission,
  isStudioRole,
  permissionForPath,
  type AdminPermission,
} from "@/lib/permissions";

export async function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  if (["/signin", "/signup"].includes(url.pathname)) {
    if (token) {
      return NextResponse.redirect(new URL("/", url));
    }
    return NextResponse.next();
  }

  if (!url.pathname.startsWith("/admin")) {
    return NextResponse.next();
  }

  if (!token?.id || !isStudioRole(token.role as string) || token.active === false) {
    url.pathname = "/signin";
    url.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  const needed = permissionForPath(req.nextUrl.pathname);
  if (
    needed &&
    !hasPermission(
      {
        role: token.role as string,
        permissions: (token.permissions as string[]) || [],
      },
      needed as AdminPermission
    )
  ) {
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/signin", "/signup"],
};
