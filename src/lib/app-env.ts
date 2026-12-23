export type AppEnvironment = "production" | "development" | "unknown";

export function getAppEnvironment(): AppEnvironment {
  const rawValue = process.env.APP_ENV?.trim().toLowerCase();

  switch (rawValue) {
    case "production":
      return "production";
    case "development":
      return "development";
    default:
      return "unknown";
  }
}
