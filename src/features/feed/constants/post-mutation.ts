export const POST_MUTATION_SOURCES = {
  guestTopicFlow: "guest_topic_flow",
  specialistPostEditor: "specialist_post_editor",
  userPostEditor: "user_post_editor",
} as const;

export const POST_CONTENT_TYPES = {
  expertPost: "expert_post",
  userTopic: "user_topic",
} as const;

export const POST_ROUTE_ERROR_CODES = {
  specialistEmailInUserFlow: "SPECIALIST_EMAIL_IN_USER_FLOW",
} as const;
