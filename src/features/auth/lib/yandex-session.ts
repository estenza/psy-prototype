import "server-only";

import { createUser, findUserByEmail } from "@/features/auth/lib/auth-repository";
import {
  AuthServiceError,
  buildDefaultUserDisplayName,
  buildDefaultUserNickname,
  ensureUserProfileIdentity,
} from "@/features/auth/lib/auth-service";
import { syncBootstrapModeratorGrant } from "@/features/auth/lib/bootstrap-moderator";
import { createSessionForUser } from "@/features/auth/lib/session-creation";
import { fetchYandexUserProfile } from "@/features/auth/lib/yandex-oauth";
import { isUserAllowedToSignIn } from "@/features/auth/lib/sign-in-policy";
import { isYandexOAuthEnabled } from "@/features/auth/lib/yandex-enable-policy";
import { getAppEnvironment } from "@/lib/app-env";
import type { AuthUser } from "@/features/auth/types";

async function resolveYandexUser({
  email,
  firstName,
  lastName,
}: {
  displayName: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}) {
  const existingUser = await findUserByEmail(email);

  if (existingUser && !isUserAllowedToSignIn(existingUser)) {
    throw new AuthServiceError({
      message: existingUser.isBanned
        ? "Аккаунт заблокирован."
        : "Не удалось войти. Проверьте код или запросите новый.",
      status: 403,
    });
  }

  if (existingUser) {
    return existingUser;
  }

  const createdUser = await createUser({
    displayName: await buildDefaultUserDisplayName(),
    email,
    firstName,
    isModerator: false,
    lastName,
    nickname: await buildDefaultUserNickname(email),
    onboardingStep: "user-profile",
    passwordHash: "oauth:yandex",
    role: "user",
  });

  if (!createdUser) {
    throw new AuthServiceError({
      message: "Не удалось войти через Yandex ID. Попробуйте ещё раз.",
      status: 500,
    });
  }

  return createdUser;
}

export async function createSessionFromYandexToken(accessToken: string): Promise<{
  expiresAt: string;
  sessionToken: string;
  user: AuthUser;
}> {
  const yandexEnabled = isYandexOAuthEnabled({
    appEnv: getAppEnvironment(),
    explicitlyEnabled: process.env.YANDEX_OAUTH_ENABLED,
    nodeEnv: process.env.NODE_ENV,
  });
  if (!yandexEnabled) {
    throw new AuthServiceError({ message: "Yandex ID временно отключён.", status: 503 });
  }
  const trimmedAccessToken = accessToken.trim();

  if (!trimmedAccessToken) {
    throw new AuthServiceError({
      message: "Не удалось войти через Yandex ID.",
      status: 400,
    });
  }

  const yandexProfile = await fetchYandexUserProfile(trimmedAccessToken);
  const user = await resolveYandexUser(yandexProfile);
  const resolvedUser = await syncBootstrapModeratorGrant(await ensureUserProfileIdentity(user));
  const session = await createSessionForUser(resolvedUser.id);

  return {
    expiresAt: session.expiresAt,
    sessionToken: session.token,
    user: resolvedUser,
  };
}
