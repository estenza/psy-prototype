export function isUserAllowedToSignIn(user: {
  isBanned: boolean;
  role: string;
  specialistStatus: string;
}) {
  return !user.isBanned && (user.role !== "specialist" || user.specialistStatus === "verified");
}
