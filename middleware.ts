import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  isCoachRole,
  isStaffRole,
  getDashboardRouteForRole,
  COACH_DASHBOARD_HOME,
  STAFF_DASHBOARD_HOME,
} from "@/lib/config/roles";

/** Pages with an id share one prerendered page, so opening them needs no server rendering. */
const ID_PAGE = /^\/(dashboard\/our-members|dashboard\/packages|coach\/clients)\/[^/]+$/;

/** Browsers must re-check pages, or they reuse old ones that point at scripts a deploy removed. */
function fresh(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-cache");
  return response;
}

function nextOrIdPage(request: NextRequest) {
  const match = ID_PAGE.exec(request.nextUrl.pathname);
  if (!match) return fresh(NextResponse.next());
  const target = request.nextUrl.clone();
  target.pathname = `/${match[1]}/shell`;
  return fresh(NextResponse.rewrite(target));
}

function getJwtRole(token: string | null | undefined): string | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))
    );
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

/**
 * Browsers that visited the first Cloudflare release kept its pages and scripts, and mixed them
 * with newer ones. Each browser drops its saved copies once; the cookie marks it done.
 */
export function middleware(request: NextRequest) {
  const isPage = request.method === "GET" && request.nextUrl.pathname !== "/api/session";
  if (!isPage || request.cookies.has("cache-reset")) return route(request);

  // A tab opened before the reset fetches pages from script. Anything but page data makes Next.js
  // load the address in full, which replaces the tab's old code.
  if (request.headers.get("sec-fetch-dest") === "empty") {
    return new NextResponse("Reload required", {
      status: 409,
      headers: { "Cache-Control": "no-store", "Clear-Site-Data": '"cache"' },
    });
  }

  const response = route(request);
  response.headers.set("Clear-Site-Data", '"cache"');
  response.cookies.set("cache-reset", "1", {
    path: "/",
    maxAge: 31_536_000,
    sameSite: "lax",
    httpOnly: true,
  });
  return response;
}

/**
 * Edge UX gate: redirects unauthenticated users away from protected areas
 * and prevents cross-role access between Staff and Coach dashboards.
 */
function route(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("token")?.value;

  // Asked by every page (see session-token.ts); answered here to keep it cheap.
  if (pathname === "/api/session") {
    return NextResponse.json(
      { token: token || null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const role = getJwtRole(token);
  const isCoach = isCoachRole(role);
  const isStaff = isStaffRole(role);
  const isAuthenticated = Boolean(token) && (isCoach || isStaff);
  const dashboardHome = getDashboardRouteForRole(role);

  if (pathname === "/") {
    const target = request.nextUrl.clone();
    if (!isAuthenticated || !dashboardHome) {
      target.pathname = "/login";
    } else {
      target.pathname = dashboardHome;
    }
    target.search = "";
    return NextResponse.redirect(target);
  }

  if (pathname === "/login") {
    if (isAuthenticated && dashboardHome) {
      const target = request.nextUrl.clone();
      target.pathname = dashboardHome;
      target.search = "";
      return NextResponse.redirect(target);
    }
    return fresh(NextResponse.next());
  }

  if (pathname.startsWith("/dashboard")) {
    if (!isAuthenticated || !isStaff) {
      if (isCoach) {
        // Coaches are strictly forbidden from staff routes — redirect to coach portal
        const coachUrl = request.nextUrl.clone();
        coachUrl.pathname = COACH_DASHBOARD_HOME;
        coachUrl.search = "";
        return NextResponse.redirect(coachUrl);
      }
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }
    if (pathname === "/dashboard" && dashboardHome) {
      const target = request.nextUrl.clone();
      target.pathname = dashboardHome;
      target.search = "";
      return NextResponse.redirect(target);
    }
  }

  if (pathname.startsWith("/coach")) {
    if (Boolean(token) && isStaff && !isCoach) {
      // Staff roles trying to access coach portal — redirect to staff dashboard
      const staffUrl = request.nextUrl.clone();
      staffUrl.pathname = STAFF_DASHBOARD_HOME;
      staffUrl.search = "";
      return NextResponse.redirect(staffUrl);
    }
  }

  return nextOrIdPage(request);
}

export const config = {
  matcher: ["/", "/api/session", "/dashboard/:path*", "/coach/:path*", "/login"],
};

