export function isDomainEventsWorkerAuthorized({
  appEnv,
  authorization,
  headerSecret,
  nodeEnv,
  secret,
}: {
  appEnv: string;
  authorization: string;
  headerSecret: string;
  nodeEnv: string | undefined;
  secret: string;
}) {
  if (!secret) return appEnv === "development" || nodeEnv !== "production";
  return authorization === `Bearer ${secret}` || headerSecret === secret;
}
