INSERT INTO specialist_applications (
  id,
  user_id,
  email,
  status,
  payload_json,
  review_json,
  submitted_at,
  created_at,
  updated_at
)
SELECT
  (
    10000000
    + (('x' || substr(md5(users.id || ':pending-specialist-application'), 1, 8))::bit(32)::bigint % 90000000)
  )::text AS id,
  users.id AS user_id,
  users.email,
  'pending_review' AS status,
  jsonb_build_object(
    'avatarCardUrl', users.avatar_card_url,
    'avatarSourceUrl', users.avatar_source_url,
    'avatarUrl', users.avatar_url,
    'displayName', users.display_name,
    'education', COALESCE(NULLIF(users.education_json, '')::jsonb, '[]'::jsonb),
    'email', users.email,
    'firstName', users.first_name,
    'lastName', users.last_name,
    'patronymic', users.patronymic,
    'profileDescription', users.profile_description,
    'role', 'specialist',
    'specialties', COALESCE(NULLIF(users.specialties_json, '')::jsonb, '[]'::jsonb),
    'specialistApplication', NULL,
    'specialistBirthDate', users.specialist_birth_date,
    'specialistGender', users.specialist_gender,
    'specialistMaxUrl', users.specialist_max_url,
    'specialistPhoneCountry', users.specialist_phone_country,
    'specialistPhoneNumber', users.specialist_phone_number,
    'specialistTelegramUrl', users.specialist_telegram_url,
    'specialistWhatsappUrl', users.specialist_whatsapp_url,
    'workTopics', COALESCE(NULLIF(users.work_topics_json, '')::jsonb, '[]'::jsonb)
  ) AS payload_json,
  '{}'::jsonb AS review_json,
  users.updated_at::timestamptz AS submitted_at,
  users.updated_at::timestamptz AS created_at,
  users.updated_at::timestamptz AS updated_at
FROM users
WHERE users.role = 'specialist'
  AND users.specialist_status = 'pending'
  AND NOT EXISTS (
    SELECT 1
    FROM specialist_applications
    WHERE specialist_applications.user_id = users.id
      AND specialist_applications.status IN ('pending_review', 'pending_changes')
  );
