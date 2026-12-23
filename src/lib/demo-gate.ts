import { timingSafeEqual } from "node:crypto";

export type DemoGateConfig = {
  enabled: boolean;
  publicHost: string;
  privateHosts: string[];
  privateAccessKey: string;
};

export type DemoGateInput = {
  config: DemoGateConfig;
  host: string | null;
  method: string;
  pathname: string;
  privateAccessKey: string | null;
};

export type DemoGateDecision = {
  allowed: boolean;
  area: "public" | "private" | "blocked" | "disabled";
  reason?: "invalid-config" | "unknown-host" | "read-only" | "private-auth-required" | "private-surface";
};

const PUBLIC_PAGE_PATHS = new Set([
  "/",
  "/psychologists",
  "/search",
  "/profile",
  "/for-psychologists",
  "/community-guidelines",
  "/contacts",
  "/cookies",
  "/terms",
  "/privacy",
  "/personal-data",
  "/robots.txt",
  "/favicon.ico",
]);

const PRIVATE_TOP_LEVEL_PATHS = new Set([
  "access", "admin", "bookmarks", "complete-profile", "create-topic", "drafts",
  "forgot-password", "notifications", "profile", "reset-password", "settings",
  "sign-in", "sign-up",
]);

function isPublicReadPath(pathname: string) {
  if (PUBLIC_PAGE_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/_next/")) return true;
  if (pathname.startsWith("/avatar-assets/")) return true;
  if (/^\/posts\/[^/]+\/?$/.test(pathname)) return true;
  if (/^\/u\/[^/]+\/?$/.test(pathname)) return true;
  if (pathname.startsWith("/legal/")) return true;
  if (/^\/[^/]+\/?$/.test(pathname) && !PRIVATE_TOP_LEVEL_PATHS.has(pathname.split("/")[1])) return true;
  if (pathname === "/api/posts" || /^\/api\/posts\/[^/]+$/.test(pathname)) return true;
  if (pathname === "/api/search" || pathname === "/api/comments") return true;
  if (pathname === "/api/health" || pathname === "/api/app-environment") return true;
  if (/^\/api\/users\/[^/]+\/profile-card$/.test(pathname)) return true;
  return false;
}

function normalizedHost(value: string) {
  return value.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}

function validConfig(config: DemoGateConfig) {
  const publicHost = normalizedHost(config.publicHost);
  const privateHosts = config.privateHosts.map(normalizedHost);
  return Boolean(
    publicHost
    && !publicHost.includes("/")
    && privateHosts.length === 2
    && privateHosts.every((host) => host && !host.includes("/") && host !== publicHost)
    && new Set(privateHosts).size === privateHosts.length
    && !privateHosts.includes(publicHost)
    && config.privateAccessKey.length >= 32,
  );
}

function hasValidPrivateKey(suppliedKey: string | null, expectedKey: string) {
  if (!suppliedKey) return false;
  const supplied = Buffer.from(suppliedKey);
  const expected = Buffer.from(expectedKey);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

/**
 * Demo host authorization. The Host header is the only routing input considered;
 * X-Forwarded-Host and cookies never grant private access. The ingress must strip
 * client-supplied x-demo-private-access and inject its secret only on private vhosts.
 */
export function authorizeDemoRequest(input: DemoGateInput): DemoGateDecision {
  if (!input.config.enabled) return { allowed: true, area: "disabled" };
  if (!validConfig(input.config) || !input.host) {
    return { allowed: false, area: "blocked", reason: "invalid-config" };
  }

  const host = normalizedHost(input.host);
  if (!host || host.includes("/") || host.includes(",")) {
    return { allowed: false, area: "blocked", reason: "invalid-config" };
  }

  if (host === normalizedHost(input.config.publicHost)) {
    const publicRead = (input.method === "GET" || input.method === "HEAD")
      && isPublicReadPath(input.pathname);
    if (publicRead) {
      return { allowed: true, area: "public" };
    }
    const readOnlyMethod = input.method === "GET" || input.method === "HEAD";
    return !readOnlyMethod
      ? { allowed: false, area: "blocked", reason: "read-only" }
      : { allowed: false, area: "blocked", reason: "private-surface" };
  }

  const privateHosts = input.config.privateHosts.map(normalizedHost);
  if (!privateHosts.includes(host)) {
    return { allowed: false, area: "blocked", reason: "unknown-host" };
  }

  if (!hasValidPrivateKey(input.privateAccessKey, input.config.privateAccessKey)) {
    return { allowed: false, area: "blocked", reason: "private-auth-required" };
  }

  return { allowed: true, area: "private" };
}
