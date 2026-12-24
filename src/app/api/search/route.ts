import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { searchSite } from "@/features/search/lib/search-service";
import type { SearchRequestType, SearchResponsePayload } from "@/features/search/types";

export const runtime = "nodejs";

const SEARCH_TYPES = new Set<SearchRequestType>([
  "all",
  "expert_posts",
  "posts",
  "specialists",
  "topics",
]);

function normalizeSearchType(value: string | null): SearchRequestType {
  return SEARCH_TYPES.has(value as SearchRequestType)
    ? (value as SearchRequestType)
    : "all";
}

export async function GET(request: NextRequest) {
  try {
    const requestUrl = new URL(request.url);
    const query = requestUrl.searchParams.get("q") ?? "";
    const type = normalizeSearchType(requestUrl.searchParams.get("type"));
    const limit = Number.parseInt(requestUrl.searchParams.get("limit") ?? "", 10);
    const currentUser = await getCurrentUser();
    const payload = await searchSite(query, currentUser, {
      limit: Number.isFinite(limit) ? limit : undefined,
      type,
    });

    return NextResponse.json<SearchResponsePayload>(payload, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[api/search]", error);

    return NextResponse.json(
      {
        error: "Не удалось выполнить поиск.",
      },
      {
        status: 500,
      },
    );
  }
}
