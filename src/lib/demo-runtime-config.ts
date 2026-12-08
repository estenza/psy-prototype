export type DemoDatabaseExpectation = {
  authDatabaseUrl: string;
  demoDatabaseUrl: string;
  expectedHost: string;
  expectedName: string;
  expectedServerAddress: string;
  expectedUser: string;
};

export function assertDemoDatabaseConfig(input: DemoDatabaseExpectation) {
  if (!input.authDatabaseUrl || !input.demoDatabaseUrl || input.authDatabaseUrl !== input.demoDatabaseUrl) {
    throw new Error("Demo runtime requires AUTH_DATABASE_URL to exactly match DEMO_DATABASE_URL.");
  }
  if (!input.expectedName || !input.expectedName.endsWith("_demo")) {
    throw new Error("DEMO_DATABASE_NAME must be a dedicated *_demo database name.");
  }
  if (!input.expectedHost || !input.expectedServerAddress || !input.expectedUser || input.expectedUser === "postgres") {
    throw new Error("Demo runtime requires explicit demo database host, server address, and non-superuser role.");
  }
  if (!input.expectedUser.startsWith("vnutri_demo")) {
    throw new Error("Demo runtime requires a dedicated vnutri_demo database role.");
  }

  let url: URL;
  try {
    url = new URL(input.authDatabaseUrl);
  } catch {
    throw new Error("AUTH_DATABASE_URL must be a PostgreSQL connection URL in demo mode.");
  }

  const actualName = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const actualHost = url.hostname.toLowerCase();
  const actualUser = decodeURIComponent(url.username);
  const expectedHost = input.expectedHost.toLowerCase();
  if (!/^postgres(?:ql)?:$/.test(url.protocol)) {
    throw new Error("Demo runtime refuses non-PostgreSQL auth storage.");
  }
  if (actualName !== input.expectedName || !actualName.endsWith("_demo")) {
    throw new Error("Demo runtime database identity does not match DEMO_DATABASE_NAME.");
  }
  if (actualHost !== expectedHost || actualUser !== input.expectedUser) {
    throw new Error("Demo runtime database host or role does not match the isolated demo allowlist.");
  }
  if (!url.password) {
    throw new Error("Demo runtime database credentials are missing.");
  }
  if (!new Set(["localhost", "127.0.0.1", "::1", "[::1]"]).has(actualHost)) {
    const sslMode = process.env.AUTH_DATABASE_SSL?.toLowerCase();
    if (!sslMode || sslMode === "false" || sslMode === "disable") {
      throw new Error("Remote demo PostgreSQL requires verified TLS.");
    }
    if (process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED === "false") {
      throw new Error("Remote demo PostgreSQL must reject untrusted TLS certificates.");
    }
  }
}
