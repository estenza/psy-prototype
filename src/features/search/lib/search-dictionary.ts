import {
  POST_TOPIC_META,
  POST_TOPIC_SUBTOPICS,
} from "@/constants/post-taxonomy";
import type { PostTopic } from "@/types/post-taxonomy";
import type { SearchEntityType } from "@/features/search/types";

export const SEARCH_WEAK_WORDS = new Set([
  "проблема",
  "проблемы",
  "сложно",
  "трудно",
  "хочу",
  "помогите",
  "не знаю",
  "плохо",
  "нормально",
  "человек",
  "ситуация",
]);

export const SEARCH_CRISIS_QUERIES = [
  "не хочу жить",
  "хочу умереть",
  "суицид",
  "покончить с собой",
  "причинить себе вред",
  "самоповреждение",
];

export const SEARCH_DISCOVERY = {
  commonTopics: [
    "Приступы страха и тревоги",
    "С партнёром",
    "Выгорание",
    "Нестабильная самооценка",
    "Разрыв отношений, развод",
    "Прокрастинация",
  ],
  directions: [
    "Панические атаки",
    "Эмоциональная зависимость",
    "Выгорание",
    "Нестабильная самооценка",
  ],
};

export type SearchAlias = {
  alias: string;
  entityId: string;
  entityType: SearchEntityType;
  weight: number;
};

export const STATIC_SEARCH_ALIASES: SearchAlias[] = [
  { entityType: "topic", entityId: "emotions", alias: "тревога", weight: 20 },
  { entityType: "topic", entityId: "emotions", alias: "тревожно", weight: 16 },
  { entityType: "topic", entityId: "emotions", alias: "тревожность", weight: 18 },
  { entityType: "topic", entityId: "emotions", alias: "страх", weight: 16 },
  { entityType: "topic", entityId: "emotions", alias: "паника", weight: 18 },
  { entityType: "subtopic", entityId: "emotions:Панические атаки", alias: "паническая атака", weight: 24 },
  { entityType: "subtopic", entityId: "emotions:Панические атаки", alias: "приступ паники", weight: 22 },
  { entityType: "subtopic", entityId: "emotions:Приступы страха и тревоги", alias: "страх смерти", weight: 22 },
  { entityType: "topic", entityId: "emotions", alias: "накрывает", weight: 12 },
  { entityType: "topic", entityId: "emotions", alias: "беспокойство", weight: 16 },
  { entityType: "topic", entityId: "relationships", alias: "отношения", weight: 20 },
  { entityType: "topic", entityId: "relationships", alias: "партнер", weight: 14 },
  { entityType: "topic", entityId: "relationships", alias: "партнёр", weight: 14 },
  { entityType: "topic", entityId: "relationships", alias: "муж", weight: 12 },
  { entityType: "topic", entityId: "relationships", alias: "жена", weight: 12 },
  { entityType: "topic", entityId: "relationships", alias: "девушка", weight: 12 },
  { entityType: "topic", entityId: "relationships", alias: "парень", weight: 12 },
  { entityType: "topic", entityId: "relationships", alias: "ссоры", weight: 14 },
  { entityType: "topic", entityId: "relationships", alias: "ревность", weight: 14 },
  { entityType: "subtopic", entityId: "crisis-loss:Разрыв отношений, развод", alias: "развод", weight: 20 },
  { entityType: "subtopic", entityId: "crisis-loss:Разрыв отношений, развод", alias: "расставание", weight: 20 },
  { entityType: "subtopic", entityId: "emotions:Эмоциональная зависимость", alias: "эмоциональная зависимость", weight: 22 },
  { entityType: "topic", entityId: "work-money", alias: "работа", weight: 18 },
  { entityType: "topic", entityId: "work-money", alias: "учеба", weight: 18 },
  { entityType: "topic", entityId: "work-money", alias: "учёба", weight: 18 },
  { entityType: "subtopic", entityId: "work-money:Прокрастинация", alias: "прокрастинация", weight: 20 },
  { entityType: "subtopic", entityId: "work-money:Недостаток мотивации", alias: "мотивация", weight: 16 },
  { entityType: "subtopic", entityId: "work-money:Выгорание", alias: "выгорание", weight: 20 },
  { entityType: "topic", entityId: "work-money", alias: "не могу начать", weight: 16 },
  { entityType: "subtopic", entityId: "emotions:Упадок сил", alias: "нет сил", weight: 16 },
  { entityType: "topic", entityId: "work-money", alias: "дедлайны", weight: 12 },
  { entityType: "subtopic", entityId: "emotions:Сложности с алкоголем / наркотиками", alias: "алкоголь", weight: 20 },
  { entityType: "subtopic", entityId: "emotions:Сложности с алкоголем / наркотиками", alias: "проблемы с алкоголем", weight: 20 },
  { entityType: "subtopic", entityId: "emotions:Сложности с алкоголем / наркотиками", alias: "зависимость", weight: 18 },
  { entityType: "subtopic", entityId: "emotions:Сложности с алкоголем / наркотиками", alias: "пью", weight: 14 },
  { entityType: "subtopic", entityId: "emotions:Сложности с алкоголем / наркотиками", alias: "пьет", weight: 14 },
  { entityType: "subtopic", entityId: "emotions:Сложности с алкоголем / наркотиками", alias: "пьёт", weight: 14 },
];

export function getTopicLabel(topic: string | null | undefined) {
  if (!topic) {
    return null;
  }

  return POST_TOPIC_META[topic as PostTopic]?.label ?? null;
}

export function splitSubtopicEntityId(entityId: string) {
  const separatorIndex = entityId.indexOf(":");

  if (separatorIndex < 1) {
    return null;
  }

  const topic = entityId.slice(0, separatorIndex);
  const subtopic = entityId.slice(separatorIndex + 1);

  if (!topic || !subtopic) {
    return null;
  }

  return { subtopic, topic };
}

export function listSearchableTopics() {
  return Object.entries(POST_TOPIC_SUBTOPICS).flatMap(([topic, subtopics]) => {
    if (!getTopicLabel(topic)) {
      return [];
    }

    return subtopics
      .filter((subtopic) => subtopic !== "Свободная тема")
      .map((subtopic) => ({
        entityId: `${topic}:${subtopic}`,
        entityType: "subtopic" as const,
        subtopic,
        title: subtopic,
        topic,
      }));
  });
}
