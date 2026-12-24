import "server-only";

import type { SessionUser } from "@/features/auth/types";

export async function syncBootstrapModeratorGrant(user: SessionUser) {
  return user;
}
