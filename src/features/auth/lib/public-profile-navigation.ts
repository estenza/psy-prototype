const LOCAL_BASE_URL = "http://localhost";

export function normalizePublicProfileReturnTo(
  value: string | null | undefined,
): string | null {
  if (!value) {
    return null;
  }

  try {
    const parsedValue = new URL(value, LOCAL_BASE_URL);

    if (parsedValue.origin !== LOCAL_BASE_URL) {
      return null;
    }

    const normalizedValue = `${parsedValue.pathname}${parsedValue.search}${parsedValue.hash}`;

    return normalizedValue.startsWith("/") ? normalizedValue : null;
  } catch {
    if (!value.startsWith("/") || value.startsWith("//")) {
      return null;
    }

    return value;
  }
}

export function buildPublicProfileHrefWithReturnTo(
  profileHref: string,
  returnTo: string | null | undefined,
) {
  const normalizedReturnTo = normalizePublicProfileReturnTo(returnTo);

  if (!normalizedReturnTo) {
    return profileHref;
  }

  try {
    const parsedProfileHref = new URL(profileHref, LOCAL_BASE_URL);

    if (parsedProfileHref.origin !== LOCAL_BASE_URL) {
      return profileHref;
    }

    parsedProfileHref.searchParams.set("returnTo", normalizedReturnTo);

    return `${parsedProfileHref.pathname}${parsedProfileHref.search}${parsedProfileHref.hash}`;
  } catch {
    const searchParams = new URLSearchParams({
      returnTo: normalizedReturnTo,
    });

    return `${profileHref}?${searchParams.toString()}`;
  }
}
