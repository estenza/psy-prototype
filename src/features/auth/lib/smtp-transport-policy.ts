export function isSmtpAuthenticationTransportSecure({
  secureConnection,
  capabilities,
}: {
  secureConnection: boolean;
  capabilities: string[];
}) {
  return secureConnection || capabilities.includes("STARTTLS");
}
