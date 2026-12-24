CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE IF NOT EXISTS search_aliases (
  id BIGSERIAL PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (
    entity_type IN ('topic', 'subtopic', 'post', 'expert_post', 'specialist')
  ),
  entity_id TEXT NOT NULL,
  alias TEXT NOT NULL,
  weight INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (entity_type, entity_id, alias)
);

CREATE INDEX IF NOT EXISTS search_aliases_entity_idx
  ON search_aliases (entity_type, entity_id);

CREATE INDEX IF NOT EXISTS search_aliases_alias_trgm_idx
  ON search_aliases USING gin (LOWER(alias) gin_trgm_ops);

CREATE TABLE IF NOT EXISTS search_events (
  id BIGSERIAL PRIMARY KEY,
  query TEXT NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  results_count INTEGER NOT NULL DEFAULT 0,
  clicked_entity_type TEXT CHECK (
    clicked_entity_type IS NULL
    OR clicked_entity_type IN ('topic', 'subtopic', 'post', 'expert_post', 'specialist')
  ),
  clicked_entity_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS search_events_created_at_idx
  ON search_events (created_at DESC);

CREATE INDEX IF NOT EXISTS search_events_query_trgm_idx
  ON search_events USING gin (LOWER(query) gin_trgm_ops);

CREATE OR REPLACE VIEW site_search_index AS
SELECT
  CONCAT(
    CASE
      WHEN users.role = 'specialist' AND users.specialist_status = 'verified'
        THEN 'expert_post'
      ELSE 'post'
    END,
    ':',
    posts.id
  ) AS id,
  CASE
    WHEN users.role = 'specialist' AND users.specialist_status = 'verified'
      THEN 'expert_post'
    ELSE 'post'
  END AS entity_type,
  posts.id AS entity_id,
  posts.title,
  posts.subtopic AS subtitle,
  posts.excerpt AS description,
  REGEXP_REPLACE(posts.body_html, '<[^>]+>', ' ', 'g') AS body,
  CONCAT_WS(' ', posts.topic, posts.subtopic) AS tags,
  NULL::TEXT AS aliases,
  posts.created_at AS published_at,
  posts.status,
  CASE WHEN users.is_banned THEN 'hidden' ELSE 'public' END AS visibility,
  (
    SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.title, '')), 'A')
    || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.subtopic, '')), 'B')
    || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(posts.excerpt, '')), 'C')
    || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(REGEXP_REPLACE(posts.body_html, '<[^>]+>', ' ', 'g'), '')), 'D')
  ) AS search_vector
FROM posts
INNER JOIN users ON users.id = posts.author_user_id
WHERE posts.status = 'published'
  AND users.is_banned = FALSE

UNION ALL

SELECT
  CONCAT('specialist:', users.id) AS id,
  'specialist' AS entity_type,
  users.id AS entity_id,
  users.display_name AS title,
  users.specialties_json AS subtitle,
  users.profile_description AS description,
  users.profile_description AS body,
  CONCAT_WS(' ', users.specialties_json, users.work_topics_json) AS tags,
  NULL::TEXT AS aliases,
  users.created_at AS published_at,
  users.specialist_status AS status,
  CASE WHEN users.is_banned THEN 'hidden' ELSE 'public' END AS visibility,
  (
    SETWEIGHT(TO_TSVECTOR('russian', COALESCE(users.display_name, '')), 'A')
    || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(users.specialties_json, '')), 'A')
    || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(users.work_topics_json, '')), 'B')
    || SETWEIGHT(TO_TSVECTOR('russian', COALESCE(users.profile_description, '')), 'D')
  ) AS search_vector
FROM users
WHERE users.role = 'specialist'
  AND users.specialist_status = 'verified'
  AND users.is_banned = FALSE;

INSERT INTO search_aliases (entity_type, entity_id, alias, weight)
VALUES
  ('topic', 'emotions', 'тревога', 20),
  ('topic', 'emotions', 'тревожно', 16),
  ('topic', 'emotions', 'тревожность', 18),
  ('topic', 'emotions', 'страх', 16),
  ('topic', 'emotions', 'паника', 18),
  ('subtopic', 'emotions:Панические атаки', 'паническая атака', 24),
  ('subtopic', 'emotions:Панические атаки', 'приступ паники', 22),
  ('subtopic', 'emotions:Приступы страха и тревоги', 'страх смерти', 22),
  ('topic', 'emotions', 'накрывает', 12),
  ('topic', 'emotions', 'беспокойство', 16),
  ('topic', 'relationships', 'отношения', 20),
  ('topic', 'relationships', 'партнер', 14),
  ('topic', 'relationships', 'партнёр', 14),
  ('topic', 'relationships', 'муж', 12),
  ('topic', 'relationships', 'жена', 12),
  ('topic', 'relationships', 'девушка', 12),
  ('topic', 'relationships', 'парень', 12),
  ('topic', 'relationships', 'ссоры', 14),
  ('topic', 'relationships', 'ревность', 14),
  ('subtopic', 'crisis-loss:Разрыв отношений, развод', 'развод', 20),
  ('subtopic', 'crisis-loss:Разрыв отношений, развод', 'расставание', 20),
  ('subtopic', 'emotions:Эмоциональная зависимость', 'эмоциональная зависимость', 22),
  ('topic', 'work-money', 'работа', 18),
  ('topic', 'work-money', 'учеба', 18),
  ('topic', 'work-money', 'учёба', 18),
  ('subtopic', 'work-money:Прокрастинация', 'прокрастинация', 20),
  ('subtopic', 'work-money:Недостаток мотивации', 'мотивация', 16),
  ('subtopic', 'work-money:Выгорание', 'выгорание', 20),
  ('topic', 'work-money', 'не могу начать', 16),
  ('subtopic', 'emotions:Упадок сил', 'нет сил', 16),
  ('topic', 'work-money', 'дедлайны', 12),
  ('subtopic', 'emotions:Сложности с алкоголем / наркотиками', 'алкоголь', 20),
  ('subtopic', 'emotions:Сложности с алкоголем / наркотиками', 'проблемы с алкоголем', 20),
  ('subtopic', 'emotions:Сложности с алкоголем / наркотиками', 'зависимость', 18),
  ('subtopic', 'emotions:Сложности с алкоголем / наркотиками', 'пью', 14),
  ('subtopic', 'emotions:Сложности с алкоголем / наркотиками', 'пьет', 14),
  ('subtopic', 'emotions:Сложности с алкоголем / наркотиками', 'пьёт', 14)
ON CONFLICT (entity_type, entity_id, alias) DO UPDATE
SET weight = EXCLUDED.weight;
