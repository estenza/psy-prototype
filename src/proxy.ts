import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ADMIN_CONSOLE_REQUEST_HEADER,
  isAdminConsoleHost,
  normalizeAdminNextPath,
} from "@/features/admin/lib/admin-console";
import { SESSION_COOKIE_NAME } from "@/features/auth/constants";

const ADMIN_ALLOWED_PATH_PREFIXES = [
  "/access",
  "/admin",
  "/sign-in",
  "/api/auth",
  "/api/admin",
  "/api/health",
  "/_next",
  "/avatar-assets",
];

const ADMIN_ALLOWED_EXACT_PATHS = new Set(["/favicon.ico"]);

function isAdminRoute(pathname: string) {
  return (
    pathname === "/admin"
    || pathname.startsWith("/admin/")
    || pathname === "/api/admin"
    || pathname.startsWith("/api/admin/")
  );
}

function isAllowedAdminPath(pathname: string) {
  if (ADMIN_ALLOWED_EXACT_PATHS.has(pathname)) return true;
  return ADMIN_ALLOWED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isApiPath(pathname: string) {
  return pathname === "/api" || pathname.startsWith("/api/");
}

function isSignInPath(pathname: string) {
  return pathname === "/sign-in";
}

function isAdminAuthPagePath(pathname: string) {
  return pathname === "/sign-in" || pathname === "/access";
}

function buildSignInUrl(request: NextRequest) {
  const redirectUrl = new URL("/sign-in", request.url);
  const rawNextPath = isSignInPath(request.nextUrl.pathname)
    ? request.nextUrl.searchParams.get("next")
    : `${request.nextUrl.pathname}${request.nextUrl.search}`;
  const nextPath = normalizeAdminNextPath(rawNextPath);

  if (nextPath !== "/sign-in") {
    redirectUrl.searchParams.set("next", nextPath);
  }

  return redirectUrl;
}

export function proxy(request: NextRequest) {
  const requestHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const adminConsoleHostRequest = isAdminConsoleHost(requestHost);
  const pathname = request.nextUrl.pathname;
  const adminRoute = isAdminRoute(pathname);
  const nextPath = request.nextUrl.searchParams.get("next") ?? "";
  const adminSignInRequest = pathname === "/sign-in" && /^\/admin(?:\/|$)/.test(nextPath);
  const adminConsoleRequest = adminConsoleHostRequest && (
    adminRoute || pathname === "/access" || adminSignInRequest
  );

  function continueRequest() {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete(ADMIN_CONSOLE_REQUEST_HEADER);
    if (adminConsoleRequest) {
      requestHeaders.set(ADMIN_CONSOLE_REQUEST_HEADER, "true");
    }
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  function withNoIndex(response: NextResponse) {
    if (adminConsoleRequest) {
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return response;
  }

  // Admin routes stay private when the console shares the public host.
  if (!adminConsoleRequest) {
    if (adminRoute) {
      return new NextResponse("Access denied", { status: 404 });
    }
    return NextResponse.next();
  }

  // Shared public routes and authentication endpoints must remain available.
  if (
    ADMIN_ALLOWED_EXACT_PATHS.has(pathname)
    || pathname.startsWith("/_next/")
    || pathname.startsWith("/api/auth/")
    || isAdminAuthPagePath(pathname)
  ) {
    const response = continueRequest();
    return adminConsoleRequest && isAdminAuthPagePath(pathname)
      ? withNoIndex(response)
      : response;
  }

  if (!adminConsoleRequest) {
    return continueRequest();
  }

  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim());

  // Admin host: no session → redirect to sign-in (or 401 for API)
  if (!hasSession) {
    if (isApiPath(pathname)) {
      return withNoIndex(
        NextResponse.json({ error: "Access denied" }, { status: 401 }),
      );
    }
    return withNoIndex(NextResponse.redirect(buildSignInUrl(request)));
  }

  // Admin host + session: allow only admin/auth paths
  if (isAllowedAdminPath(pathname)) {
    return withNoIndex(continueRequest());
  }

  if (isApiPath(pathname)) {
    return withNoIndex(
      NextResponse.json({ error: "Not found" }, { status: 404 }),
    );
  }

  return withNoIndex(new NextResponse("Not found", { status: 404 }));
}

export const config = {
  matcher: ["/:path*"],
};
