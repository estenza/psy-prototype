export function isAdminAccessKeyValid({ configuredKey, providedKey, production }: {
  configuredKey: string | null;
  providedKey: string | null | undefined;
  production: boolean;
}) {
  if (!configuredKey) return !production;
  return Boolean(providedKey?.trim() && providedKey.trim() === configuredKey);
}
