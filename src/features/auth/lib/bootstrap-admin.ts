import "server-only";

function getBootstrapAdminEmails() {
  return new Set(
    (process.env.AUTH_INITIAL_ADMIN_EMAILS ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isBootstrapAdminEmail(email: string) {
  return getBootstrapAdminEmails().has(email.trim().toLowerCase());
}
