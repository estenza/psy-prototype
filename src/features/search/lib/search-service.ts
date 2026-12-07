import "server-only";

import { isPostgresAuthEnabled, queryAuthPostgres } from "@/lib/auth-postgres";
import { sanitizeProfileText } from "@/features/auth/lib/profile";
import type { SessionUser } from "@/features/auth/types";
import { listPostsPage } from "@/features/feed/lib/posts-repository";
import { listVerifiedSpecialists } from "@/features/specialists/lib/specialists-directory";
import {
  SEARCH_CRISIS_QUERIES,
  SEARCH_WEAK_WORDS,
  STATIC_SEARCH_ALIASES,
  getTopicLabel,
  listSearchableTopics,
  type SearchAlias,
} from "@/features/search/lib/search-dictionary";
import type {
  SearchEntityType,
  SearchPostResult,
  SearchRequestType,
  SearchResponsePayload,
  SearchSpecialistResult,
  SearchTopicResult,
} from "@/features/search/types";

type SearchOptions = {
  limit?: number;
  logEvent?: boolean;
  type?: SearchRequestType;
};

type SearchAliasRow = {
  alias: string;
  entity_id: string;
  entity_type: SearchEntityType;
  weight: number;
};

type PgPostSearchRow = {
  author_display_name: string;
  created_at: string;
  entity_type: "expert_post" | "post";
  excerpt: string;
  id: string;
  rank_score: string | number | null;
  subtopic: string | null;
  title: string;
  topic: string | null;
  trigram_score: string | number | null;
};

const DEFAULT_GROUP_LIMITS = {
  expertPosts: 3,
  posts: 3,
  specialists: 3,
  topics: 5,
};

const SEARCHABLE_SPECIALIST_QUERY_WORDS = new Set([
  "психолог",
  "психолога",
  "психологи",
  "психологу",
  "психотерапевт",
  "специалист",
  "специалисты",
]);

function clampLimit(value: number | undefined, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(24, Math.max(1, Math.floor(value ?? fallback)));
}

export function normalizeSearchQuery(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[“”«»]/g, "\"")
    .replace(/[^\p{L}\p{N}\s"'-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeSearchQuery(value: string) {
  return normalizeSearchQuery(value)
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean);
}

function getMeaningfulTerms(value: string) {
  const terms = tokenizeSearchQuery(value);
  const meaningfulTerms = terms.filter((term) => (
    term.length > 1 && !SEARCH_WEAK_WORDS.has(term)
  ));

  return meaningfulTerms.length > 0 ? meaningfulTerms : terms;
}

function getSoftTermVariants(term: string) {
  const variants = new Set([term]);

  if (term.length >= 6) {
    variants.add(term.slice(0, -1));
    variants.add(term.slice(0, -2));
  }

  if (term.endsWith("ой") || term.endsWith("ей")) {
    variants.add(term.slice(0, -2));
  }

  return [...variants].filter((variant) => variant.length >= 3);
}

function textContainsTerm(text: string, term: string) {
  return getSoftTermVariants(term).some((variant) => text.includes(variant));
}

function scoreTextField(
  value: string | null | undefined,
  query: string,
  terms: string[],
  weight: number,
) {
  const text = normalizeSearchQuery(value);

  if (!text) {
    return 0;
  }

  let score = 0;

  if (text === query) {
    score += weight * 4;
  } else if (text.startsWith(query)) {
    score += weight * 2.4;
  } else if (query.length >= 2 && text.includes(query)) {
    score += weight * 1.6;
  }

  const matchedTerms = terms.filter((term) => textContainsTerm(text, term));

  if (matchedTerms.length > 0) {
    score += weight * (matchedTerms.length / Math.max(terms.length, 1));
  }

  return score;
}

function scoreAlias(alias: SearchAlias, query: string, terms: string[]) {
  const aliasText = normalizeSearchQuery(alias.alias);

  if (!aliasText) {
    return 0;
  }

  if (aliasText === query) {
    return alias.weight * 3;
  }

  if (aliasText.includes(query) || query.includes(aliasText)) {
    return alias.weight * 1.8;
  }

  const matchedTerms = terms.filter((term) => textContainsTerm(aliasText, term));

  return matchedTerms.length > 0
    ? alias.weight * (matchedTerms.length / Math.max(terms.length, 1))
    : 0;
}

function getEntityAliasBoost(
  aliases: SearchAlias[],
  entityType: SearchEntityType,
  entityId: string,
  query: string,
  terms: string[],
) {
  return aliases
    .filter((alias) => alias.entityType === entityType && alias.entityId === entityId)
    .reduce((score, alias) => score + scoreAlias(alias, query, terms), 0);
}

function isCrisisQuery(query: string) {
  const normalizedQuery = normalizeSearchQuery(query);

  return SEARCH_CRISIS_QUERIES.some((crisisQuery) => {
    const normalizedCrisisQuery = normalizeSearchQuery(crisisQuery);
    return normalizedQuery.includes(normalizedCrisisQuery)
      || normalizedCrisisQuery.includes(normalizedQuery);
  });
}

async function readSearchAliases() {
  if (!isPostgresAuthEnabled()) {
    return STATIC_SEARCH_ALIASES;
  }

  try {
    const result = await queryAuthPostgres<SearchAliasRow>(
      `SELECT entity_type, entity_id, alias, weight
      FROM search_aliases`,
    );

    return [
      ...STATIC_SEARCH_ALIASES,
      ...result.rows.map((row) => ({
        alias: row.alias,
        entityId: row.entity_id,
        entityType: row.entity_type,
        weight: row.weight,
      })),
    ];
  } catch (error) {
    console.error("[search/aliases]", error);
    return STATIC_SEARCH_ALIASES;
  }
}

function buildTopicHref(topic: string) {
  return `/?topic=${encodeURIComponent(topic)}`;
}

function searchTopics(query: string, aliases: SearchAlias[]) {
  const terms = getMeaningfulTerms(query);

  return listSearchableTopics()
    .map<SearchTopicResult | null>((item) => {
      const topicLabel = getTopicLabel(item.topic);
      const entityType = item.entityType;
      const titleScore = scoreTextField(item.title, query, terms, 18);
      const topicScore = scoreTextField(topicLabel, query, terms, 8);
      const aliasBoost = getEntityAliasBoost(
        aliases,
        entityType,
        item.entityId,
        query,
        terms,
      );
      const score = titleScore + topicScore + aliasBoost;

      if (score <= 0) {
        return null;
      }

      return {
        description: null,
        entityId: item.entityId,
        entityType,
        href: buildTopicHref(item.topic),
        score,
        subtitle: null,
        title: item.title,
        topic: item.topic,
      };
    })
    .filter((item): item is SearchTopicResult => Boolean(item))
    .sort((left, right) => right.score - left.score || left.title.localeCompare(right.title, "ru"));
}

function scorePostResult(
  row: PgPostSearchRow | {
    entityType: "expert_post" | "post";
    excerpt: string;
    subtopic: string | null;
    title: string;
    topic: string | null | undefined;
  },
  query: string,
  aliases: SearchAlias[],
) {
  const terms = getMeaningfulTerms(query);
  const topicLabel = getTopicLabel(row.topic);
  const topicEntityId = row.topic ?? "";
  const subtopicEntityId = row.topic && row.subtopic ? `${row.topic}:${row.subtopic}` : "";

  return scoreTextField(row.title, query, terms, 14)
    + scoreTextField(row.subtopic, query, terms, 9)
    + scoreTextField(topicLabel, query, terms, 8)
    + scoreTextField(row.excerpt, query, terms, 3)
    + (topicEntityId
      ? getEntityAliasBoost(aliases, "topic", topicEntityId, query, terms) * 0.75
      : 0)
    + (subtopicEntityId
      ? getEntityAliasBoost(aliases, "subtopic", subtopicEntityId, query, terms) * 0.8
      : 0);
}

async function searchPostsWithPostgres(
  viewer: SessionUser | null,
  query: string,
  aliases: SearchAlias[],
) {
  const terms = getMeaningfulTerms(query);
  const postgresQuery = terms.join(" ") || query;
  const result = await queryAuthPostgres<PgPostSearchRow>(
    `WITH search_query AS (
      SELECT
        websearch_to_tsquery('russian', $1) AS ts_query,
        $2::text AS normalized_query
    )
    SELECT
      posts.id,
      CASE
        WHEN users.role = 'specialist' AND users.specialist_status = 'verified'
          THEN 'expert_post'
        ELSE 'post'
      END AS entity_type,
      posts.title,
      posts.excerpt,
      posts.topic,
      posts.subtopic,
      posts.created_at::text AS created_at,
      users.display_name AS author_display_name,
      TS_RANK_CD(
        (
          SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.title, '')), 'A')
          || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.subtopic, '')), 'B')
          || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.excerpt, '')), 'C')
          || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(REGEXP_REPLACE(posts.body_html, '<[^>]+>', ' ', 'g'), '')), 'D')
        ),
        search_query.ts_query
      ) AS rank_score,
      SIMILARITY(
        LOWER(REPLACE(CONCAT_WS(' ', posts.title, posts.subtopic, posts.excerpt), 'ё', 'е')),
        search_query.normalized_query
      ) AS trigram_score
    FROM posts
    INNER JOIN users ON users.id = posts.author_user_id
    LEFT JOIN user_ignored_authors AS ignored_author
      ON ignored_author.user_id = $3
      AND ignored_author.ignored_user_id = posts.author_user_id
    LEFT JOIN user_blocked_authors AS blocked_author
      ON blocked_author.user_id = $3
      AND blocked_author.blocked_user_id = posts.author_user_id
    CROSS JOIN search_query
    WHERE posts.status = 'published'
      AND users.is_banned = FALSE
      AND ignored_author.user_id IS NULL
      AND blocked_author.user_id IS NULL
      AND (
        (
          SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.title, '')), 'A')
          || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.subtopic, '')), 'B')
          || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.excerpt, '')), 'C')
          || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(REGEXP_REPLACE(posts.body_html, '<[^>]+>', ' ', 'g'), '')), 'D')
        ) @@ search_query.ts_query
        OR LOWER(REPLACE(CONCAT_WS(' ', posts.title, posts.subtopic, posts.excerpt), 'ё', 'е'))
          LIKE '%' || search_query.normalized_query || '%'
        OR SIMILARITY(
          LOWER(REPLACE(CONCAT_WS(' ', posts.title, posts.subtopic, posts.excerpt), 'ё', 'е')),
          search_query.normalized_query
        ) > 0.22
      )
    ORDER BY rank_score DESC, trigram_score DESC, posts.created_at DESC
    LIMIT 48`,
    [postgresQuery, query, viewer?.id ?? null],
  );

  return result.rows
    .map<SearchPostResult>((row) => {
      const rankScore = Number(row.rank_score ?? 0) * 18;
      const trigramScore = Number(row.trigram_score ?? 0) * 8;
      const manualScore = scorePostResult(row, query, aliases);

      return {
        authorName: row.author_display_name,
        entityId: row.id,
        entityType: row.entity_type,
        excerpt: row.excerpt,
        href: `/posts/${row.id}`,
        publishedAt: row.created_at,
        score: manualScore + rankScore + trigramScore,
        subtopic: row.subtopic,
        title: row.title,
        topicLabel: getTopicLabel(row.topic),
      };
    })
    .filter((item) => item.score > 1)
    .sort((left, right) => right.score - left.score);
}

async function searchPostsWithFallback(viewer: SessionUser | null, query: string, aliases: SearchAlias[]) {
  const page = await listPostsPage(viewer, { limit: 50 });

  return page.posts
    .map<SearchPostResult | null>((post) => {
      const entityType = post.author.role === "specialist"
        && post.author.specialistStatus === "verified"
        ? "expert_post"
        : "post";
      const score = scorePostResult(
        {
          entityType,
          excerpt: post.content.excerpt,
          subtopic: post.subtopic ?? null,
          title: post.content.title,
          topic: post.topic,
        },
        query,
        aliases,
      );

      if (score <= 1) {
        return null;
      }

      return {
        authorName: post.author.name,
        entityId: post.id,
        entityType,
        excerpt: post.content.excerpt,
        href: `/posts/${post.id}`,
        publishedAt: post.createdAt.toISOString(),
        score,
        subtopic: post.subtopic ?? null,
        title: post.content.title,
        topicLabel: getTopicLabel(post.topic),
      };
    })
    .filter((item): item is SearchPostResult => Boolean(item))
    .sort((left, right) => right.score - left.score);
}

async function searchPosts(viewer: SessionUser | null, query: string, aliases: SearchAlias[]) {
  if (isPostgresAuthEnabled()) {
    return searchPostsWithPostgres(viewer, query, aliases);
  }

  return searchPostsWithFallback(viewer, query, aliases);
}

async function searchSpecialists(query: string, aliases: SearchAlias[]) {
  const terms = getMeaningfulTerms(query);
  const specialistGenericBoost = terms.some((term) => SEARCHABLE_SPECIALIST_QUERY_WORDS.has(term))
    ? 12
    : 0;
  const specialists = await listVerifiedSpecialists();

  return specialists
    .map<SearchSpecialistResult | null>((specialist) => {
      const score =
        specialistGenericBoost
        + scoreTextField(specialist.displayName, query, terms, 18)
        + scoreTextField(specialist.primaryApproach, query, terms, 18)
        + scoreTextField(specialist.approaches.join(" "), query, terms, 14)
        + scoreTextField(specialist.workTopics.join(" "), query, terms, 10)
        + scoreTextField(specialist.profileDescription, query, terms, 3)
        + getEntityAliasBoost(aliases, "specialist", specialist.id, query, terms);

      if (score <= 1) {
        return null;
      }

      return {
        ...specialist,
        entityId: specialist.id,
        entityType: "specialist",
        href: specialist.profileHref,
        score,
        verified: true,
      };
    })
    .filter((item): item is SearchSpecialistResult => Boolean(item))
    .sort((left, right) => right.score - left.score || left.displayName.localeCompare(right.displayName, "ru"));
}

function applyTypeFilter<T extends { entityType: SearchEntityType }>(
  items: T[],
  type: SearchRequestType,
) {
  if (type === "all") {
    return items;
  }

  if (type === "topics") {
    return items.filter((item) => item.entityType === "subtopic");
  }

  if (type === "posts") {
    return items.filter((item) => item.entityType === "post");
  }

  if (type === "expert_posts") {
    return items.filter((item) => item.entityType === "expert_post");
  }

  return items.filter((item) => item.entityType === "specialist");
}

async function logSearchEvent(params: {
  query: string;
  resultsCount: number;
  viewer: SessionUser | null;
}) {
  if (process.env.DEMO_MODE === "true" || !isPostgresAuthEnabled()) {
    return;
  }

  try {
    await queryAuthPostgres(
      `INSERT INTO search_events (query, user_id, results_count)
      VALUES ($1, $2, $3)`,
      [params.query, params.viewer?.id ?? null, params.resultsCount],
    );
  } catch (error) {
    console.error("[search/events]", error);
  }
}

export async function searchSite(
  rawQuery: string,
  viewer: SessionUser | null,
  options: SearchOptions = {},
): Promise<SearchResponsePayload> {
  const query = normalizeSearchQuery(rawQuery);
  const type = options.type ?? "all";

  if (query.length < 2) {
    return {
      groups: {
        expertPosts: [],
        posts: [],
        specialists: [],
        topics: [],
      },
      isCrisisQuery: false,
      query,
      totalCount: 0,
    };
  }

  const aliases = await readSearchAliases();
  const [topicResults, specialistResults, postResults] = await Promise.all([
    type === "all" || type === "topics" ? Promise.resolve(searchTopics(query, aliases)) : Promise.resolve([]),
    type === "all" || type === "specialists" ? searchSpecialists(query, aliases) : Promise.resolve([]),
    type === "all" || type === "posts" || type === "expert_posts"
      ? searchPosts(viewer, query, aliases)
      : Promise.resolve([]),
  ]);
  const filteredTopics = applyTypeFilter(topicResults, type);
  const filteredSpecialists = applyTypeFilter(specialistResults, type);
  const filteredPosts = applyTypeFilter(postResults, type);
  const posts = filteredPosts.filter((item) => item.entityType === "post");
  const expertPosts = filteredPosts.filter((item) => item.entityType === "expert_post");
  const groupLimit = clampLimit(options.limit, DEFAULT_GROUP_LIMITS.posts);
  const response: SearchResponsePayload = {
    groups: {
      expertPosts: expertPosts.slice(0, clampLimit(options.limit, DEFAULT_GROUP_LIMITS.expertPosts)),
      posts: posts.slice(0, groupLimit),
      specialists: filteredSpecialists.slice(0, clampLimit(options.limit, DEFAULT_GROUP_LIMITS.specialists)),
      topics: filteredTopics.slice(0, clampLimit(options.limit, DEFAULT_GROUP_LIMITS.topics)),
    },
    isCrisisQuery: isCrisisQuery(query),
    query: sanitizeProfileText(query),
    totalCount:
      filteredTopics.length
      + filteredSpecialists.length
      + posts.length
      + expertPosts.length,
  };

  if (options.logEvent !== false) {
    await logSearchEvent({
      query: response.query,
      resultsCount: response.totalCount,
      viewer,
    });
  }

  return response;
}
