export function isYandexOAuthEnabled({ appEnv, explicitlyEnabled, nodeEnv }: {
  appEnv: string;
  explicitlyEnabled: string | undefined;
  nodeEnv: string | undefined;
}) {
  return explicitlyEnabled?.trim().toLowerCase() === "true"
    || (nodeEnv !== "production" && appEnv !== "production");
}
