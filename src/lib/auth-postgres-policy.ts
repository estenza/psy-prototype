export function shouldAutomaticallyApplyPostgresMigrations(params: {
  appEnv?: string | null;
  nodeEnv?: string | null;
}) {
  return params.nodeEnv !== "production" && params.appEnv !== "production";
}
