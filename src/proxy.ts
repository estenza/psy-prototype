import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  isAdminConsoleHost,
  normalizeAdminNextPath,
  normalizeHost,
} from "@/features/admin/lib/admin-console";
import { SESSION_COOKIE_NAME } from "@/features/auth/constants";

const ADMIN_ALLOWED_PATH_PREFIXES = [
  "/access",
  "/admin",
  "/sign-in",
  "/api/auth",
  "/api/admin",
  "/api/app-environment",
  "/api/health",
  "/_next",
];

const ADMIN_ALLOWED_EXACT_PATHS = new Set(["/favicon.ico"]);
const HIDDEN_PUBLIC_HOSTS = new Set(["vnutri.live", "www.vnutri.live"]);
const HIDDEN_PUBLIC_ALLOWED_PATHS = new Set(["/api/health"]);

function getDemoPrivateHost() {
  return normalizeHost(process.env.DEMO_PRIVATE_HOST);
}

function isReadOnlyMethod(method: string) {
  return method !== "GET" && method !== "HEAD";
}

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
  const requestHost =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    request.nextUrl.host;
  const normalizedRequestHost = normalizeHost(requestHost);

  const adminConsoleRequest = isAdminConsoleHost(requestHost);
  const demoMode = process.env.DEMO_MODE === "true";
  const demoPrivateHost = getDemoPrivateHost();
  const demoPrivateRequest = Boolean(demoPrivateHost && normalizedRequestHost === demoPrivateHost);

  if (demoMode) {
    const privateMutationRequest = demoPrivateRequest || adminConsoleRequest;
    const response =
      !isReadOnlyMethod(request.method) && !privateMutationRequest
        ? isApiPath(request.nextUrl.pathname)
          ? NextResponse.json({ error: "Демонстрационная версия доступна только для чтения." }, { status: 403 })
          : new NextResponse("Демонстрационная версия доступна только для чтения.", { status: 403 })
        : NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  if (
    normalizedRequestHost
    && HIDDEN_PUBLIC_HOSTS.has(normalizedRequestHost)
    && !HIDDEN_PUBLIC_ALLOWED_PATHS.has(request.nextUrl.pathname)
  ) {
    if (isApiPath(request.nextUrl.pathname)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return new NextResponse("Not found", { status: 404 });
  }

  function withNoIndex(response: NextResponse) {
    if (adminConsoleRequest) {
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return response;
  }

  // Non-admin host: block admin routes
  if (!adminConsoleRequest) {
    if (isAdminRoute(request.nextUrl.pathname)) {
      return new NextResponse("Access denied", { status: 404 });
    }
    return NextResponse.next();
  }

  // Admin host: always pass through static assets, auth API, and the sign-in page
  if (
    ADMIN_ALLOWED_EXACT_PATHS.has(request.nextUrl.pathname)
    || request.nextUrl.pathname.startsWith("/_next/")
    || request.nextUrl.pathname.startsWith("/api/auth/")
    || isAdminAuthPagePath(request.nextUrl.pathname)
  ) {
    return withNoIndex(NextResponse.next());
  }

  const hasSession = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim(),
  );

  if (request.nextUrl.pathname === "/") {
    return withNoIndex(
      hasSession
        ? NextResponse.redirect(new URL("/admin/users", request.url))
        : NextResponse.redirect(buildSignInUrl(request)),
    );
  }

  if (!isAllowedAdminPath(request.nextUrl.pathname)) {
    if (isApiPath(request.nextUrl.pathname)) {
      return withNoIndex(
        NextResponse.json({ error: "Not found" }, { status: 404 }),
      );
    }

    return withNoIndex(new NextResponse("Not found", { status: 404 }));
  }

  // Admin host: no session → redirect to sign-in (or 401 for API)
  if (!hasSession) {
    if (isApiPath(request.nextUrl.pathname)) {
      return withNoIndex(
        NextResponse.json({ error: "Access denied" }, { status: 401 }),
      );
    }
    return withNoIndex(NextResponse.redirect(buildSignInUrl(request)));
  }

  // Admin host + session: allow only admin/auth paths
  if (isAllowedAdminPath(request.nextUrl.pathname)) {
    return withNoIndex(NextResponse.next());
  }
}

export const config = {
  matcher: ["/:path*"],
};
