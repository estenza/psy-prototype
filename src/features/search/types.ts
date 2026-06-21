import type { SpecialistDirectoryProfile } from "@/features/specialists/types";

export type SearchEntityType =
  | "expert_post"
  | "post"
  | "specialist"
  | "subtopic"
  | "topic";

export type SearchRequestType =
  | "all"
  | "expert_posts"
  | "posts"
  | "specialists"
  | "topics";

export type SearchTopicResult = {
  description: string | null;
  entityId: string;
  entityType: "subtopic" | "topic";
  href: string;
  score: number;
  subtitle: string | null;
  title: string;
  topic: string;
};

export type SearchSpecialistResult = SpecialistDirectoryProfile & {
  entityId: string;
  entityType: "specialist";
  href: string;
  score: number;
  verified: boolean;
};

export type SearchPostResult = {
  authorName: string;
  entityId: string;
  entityType: "expert_post" | "post";
  excerpt: string;
  href: string;
  publishedAt: string;
  score: number;
  subtopic: string | null;
  title: string;
  topicLabel: string | null;
};

export type SearchResponsePayload = {
  groups: {
    expertPosts: SearchPostResult[];
    posts: SearchPostResult[];
    specialists: SearchSpecialistResult[];
    topics: SearchTopicResult[];
  };
  isCrisisQuery: boolean;
  query: string;
  totalCount: number;
};
