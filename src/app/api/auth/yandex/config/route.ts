import { NextRequest, NextResponse } from "next/server";
import { buildAuthErrorResponse } from "@/features/auth/lib/auth-http";
import {
  buildYandexTokenRedirectUri,
  readYandexClientId,
} from "@/features/auth/lib/yandex-oauth";
import { getAppEnvironment } from "@/lib/app-env";
import { isYandexOAuthEnabled } from "@/features/auth/lib/yandex-enable-policy";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    if (!isYandexOAuthEnabled({ appEnv: getAppEnvironment(), explicitlyEnabled: process.env.YANDEX_OAUTH_ENABLED, nodeEnv: process.env.NODE_ENV })) {
      return NextResponse.json({ enabled: false });
    }
    const clientId = readYandexClientId();

    if (!clientId) {
      return NextResponse.json({
        enabled: false,
      });
    }

    const redirectUri = buildYandexTokenRedirectUri(request);

    return NextResponse.json({
      clientId,
      enabled: true,
      redirectUri,
      tokenPageOrigin: new URL(redirectUri).origin,
    });
  } catch (error) {
    return buildAuthErrorResponse(error);
  }
}
