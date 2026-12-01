import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE } from "@/lib/cookie";
import { ROLE_HOME, roleFromPath, type Role } from "@/lib/roles";

// Optimistic, DB-free gate: signature + role segment. The real check
// (account active, tokenVersion) happens in requireRole() inside each role layout.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  let role: Role | null = null;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token && process.env.SESSION_SECRET) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), { algorithms: ["HS256"] });
      role = payload.role as Role;
    } catch {}
  }

  if (pathname === "/login" || pathname === "/") {
    return role ? NextResponse.redirect(new URL(ROLE_HOME[role], req.url)) : pathname === "/" ? NextResponse.redirect(new URL("/login", req.url)) : NextResponse.next();
  }

  const target = roleFromPath(pathname);
  if (target) {
    if (!role) return NextResponse.redirect(new URL("/login", req.url));
    if (role !== target) return NextResponse.redirect(new URL(ROLE_HOME[role], req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/", "/login", "/direction/:path*", "/ministere/:path*", "/bourgmestre/:path*", "/chef-marche/:path*", "/agent/:path*"] };
