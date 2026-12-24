"use client";

const settingsReturnPathStorageKey = "vnutri:settings-return-path";

function isInternalPath(path: string) {
  return path.startsWith("/") && !path.startsWith("//");
}

function getPathname(path: string) {
  return path.split(/[?#]/, 1)[0] || "/";
}

export function isSettingsPath(path: string) {
  const pathname = getPathname(path);
  return pathname === "/settings" || pathname.startsWith("/settings/");
}

export function rememberSettingsReturnPath(path: string) {
  if (typeof window === "undefined" || !isInternalPath(path) || isSettingsPath(path)) {
    return;
  }

  window.sessionStorage.setItem(settingsReturnPathStorageKey, path);
}

export function getSettingsReturnPath() {
  if (typeof window === "undefined") {
    return "/";
  }

  const storedPath = window.sessionStorage.getItem(settingsReturnPathStorageKey);

  if (storedPath && isInternalPath(storedPath) && !isSettingsPath(storedPath)) {
    return storedPath;
  }

  if (document.referrer) {
    try {
      const referrerUrl = new URL(document.referrer);

      if (referrerUrl.origin === window.location.origin) {
        const referrerPath = `${referrerUrl.pathname}${referrerUrl.search}${referrerUrl.hash}`;

        if (isInternalPath(referrerPath) && !isSettingsPath(referrerPath)) {
          return referrerPath;
        }
      }
    } catch {
      // Fall back to the home page for malformed referrers.
    }
  }

  return "/";
}
