import "server-only";

import { createHash, randomBytes, randomInt } from "node:crypto";
import { execAuthPostgres, isPostgresAuthEnabled, queryAuthPostgres } from "@/lib/auth-postgres";
import { getDatabase } from "@/lib/db";
import type { SpecialistApplicationStatus } from "@/features/auth/types";
import type {
  SpecialistApplicationDetails,
  SpecialistApplicationFieldReview,
  SpecialistApplicationFieldReviewStatus,
  SpecialistApplicationListItem,
} from "@/features/specialists/types";

type SpecialistApplicationRow = {
  id: string;
  user_id: string | null;
  email: string;
  status: SpecialistApplicationStatus;
  payload_json: string | Record<string, unknown>;
  review_json: string | Record<string, unknown>;
  submitted_at: string;
  reviewed_at: string | null;
  reviewed_by_user_id: string | null;
  viewed_at: string | null;
  viewed_by_user_id: string | null;
  created_at: string;
  updated_at: string;
};

const PG_SPECIALIST_APPLICATION_COLUMNS = `
  id,
  user_id,
  email,
  status,
  payload_json,
  review_json,
  submitted_at::text AS submitted_at,
  reviewed_at::text AS reviewed_at,
  reviewed_by_user_id,
  viewed_at::text AS viewed_at,
  viewed_by_user_id,
  created_at::text AS created_at,
  updated_at::text AS updated_at
`;

const APPLICATION_ID_MIN = 10_000_000;
const APPLICATION_ID_MAX = 100_000_000;
const EMAIL_VERIFICATION_TOKEN_BYTES = 32;
const EMAIL_VERIFICATION_TTL_SECONDS = 30 * 60;
const EMAIL_VERIFICATION_PURPOSE = "specialist_application";
const ACTIVE_APPLICATION_STATUSES = ["pending_review", "pending_changes"] as const;

function readJsonRecord(value: SpecialistApplicationRow["payload_json"]) {
  if (typeof value !== "string") {
    return value && typeof value === "object" ? value : {};
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.map(readString).filter(Boolean)
    : [];
}

function readRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function hashEmailVerificationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function buildEmailVerificationExpiresAt() {
  return new Date(Date.now() + EMAIL_VERIFICATION_TTL_SECONDS * 1000).toISOString();
}

export async function createSpecialistApplicationEmailVerification(email: string) {
  const token = randomBytes(EMAIL_VERIFICATION_TOKEN_BYTES).toString("base64url");
  const tokenHash = hashEmailVerificationToken(token);
  const expiresAt = buildEmailVerificationExpiresAt();
  const createdAt = new Date().toISOString();

  if (isPostgresAuthEnabled()) {
    await queryAuthPostgres(
      `DELETE FROM specialist_application_email_verifications
       WHERE expires_at < NOW()
          OR used_at IS NOT NULL`,
    );
    await queryAuthPostgres(
      `INSERT INTO specialist_application_email_verifications (
        token_hash,
        email,
        purpose,
        expires_at,
        created_at
      )
      VALUES ($1, $2, $3, $4, $5)`,
      [tokenHash, email, EMAIL_VERIFICATION_PURPOSE, expiresAt, createdAt],
    );

    return token;
  }

  const database = getDatabase();

  database
    .prepare(
      `DELETE FROM specialist_application_email_verifications
       WHERE expires_at < ?
          OR used_at IS NOT NULL`,
    )
    .run(createdAt);
  database
    .prepare(
      `INSERT INTO specialist_application_email_verifications (
        token_hash,
        email,
        purpose,
        expires_at,
        created_at
      )
      VALUES (?, ?, ?, ?, ?)`,
    )
    .run(tokenHash, email, EMAIL_VERIFICATION_PURPOSE, expiresAt, createdAt);

  return token;
}

export async function consumeSpecialistApplicationEmailVerification({
  email,
  token,
}: {
  email: string;
  token: string;
}) {
  const tokenHash = hashEmailVerificationToken(token);
  const now = new Date().toISOString();

  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ token_hash: string }>(
      `UPDATE specialist_application_email_verifications
       SET used_at = $1
       WHERE token_hash = $2
         AND lower(email) = lower($3)
         AND purpose = $4
         AND used_at IS NULL
         AND expires_at > $1
       RETURNING token_hash`,
      [now, tokenHash, email, EMAIL_VERIFICATION_PURPOSE],
    );

    return Boolean(result.rowCount);
  }

  const result = getDatabase()
    .prepare(
      `UPDATE specialist_application_email_verifications
       SET used_at = ?
       WHERE token_hash = ?
         AND lower(email) = lower(?)
         AND purpose = ?
         AND used_at IS NULL
         AND expires_at > ?`,
    )
    .run(now, tokenHash, email, EMAIL_VERIFICATION_PURPOSE, now) as { changes?: number };

  return (result.changes ?? 0) > 0;
}

function buildApplicantName(payload: Record<string, unknown>, email: string) {
  const firstName = readString(payload.firstName);
  const lastName = readString(payload.lastName);
  const patronymic = readString(payload.patronymic);
  const displayName = readString(payload.displayName);

  return [lastName, firstName, patronymic].filter(Boolean).join(" ")
    || displayName
    || email;
}

function buildNumericDisplayId(id: string) {
  if (/^\d+$/.test(id)) {
    return id;
  }

  let hash = 0;

  for (let index = 0; index < id.length; index += 1) {
    hash = Math.imul(hash, 31) + id.charCodeAt(index);
    hash >>>= 0;
  }

  return String(APPLICATION_ID_MIN + (hash % (APPLICATION_ID_MAX - APPLICATION_ID_MIN)));
}

function createSpecialistApplicationIdCandidate() {
  return String(randomInt(APPLICATION_ID_MIN, APPLICATION_ID_MAX));
}

async function createSpecialistApplicationId() {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const id = createSpecialistApplicationIdCandidate();

    if (isPostgresAuthEnabled()) {
      const result = await queryAuthPostgres<{ record_exists: number }>(
        "SELECT 1 AS record_exists FROM specialist_applications WHERE id = $1 LIMIT 1",
        [id],
      );

      if (!result.rows[0]) {
        return id;
      }
    } else {
      const row = getDatabase()
        .prepare("SELECT 1 AS record_exists FROM specialist_applications WHERE id = ? LIMIT 1")
        .get(id);

      if (!row) {
        return id;
      }
    }
  }

  throw new Error("Failed to generate unique specialist application id.");
}

function mapSpecialistApplication(row: SpecialistApplicationRow): SpecialistApplicationListItem {
  const payload = readJsonRecord(row.payload_json);
  const specialties = readStringArray(payload.specialties);

  return {
    id: row.id,
    displayId: buildNumericDisplayId(row.id),
    userId: row.user_id,
    email: row.email,
    status: row.status,
    applicantName: buildApplicantName(payload, row.email),
    primarySpecialty: specialties[0] ?? null,
    submittedAt: row.submitted_at,
    updatedAt: row.updated_at,
    viewedAt: row.viewed_at,
    viewedByUserId: row.viewed_by_user_id,
  };
}

function mapSpecialistApplicationDetails(row: SpecialistApplicationRow): SpecialistApplicationDetails {
  return {
    ...mapSpecialistApplication(row),
    payload: readJsonRecord(row.payload_json),
    review: readJsonRecord(row.review_json),
    reviewedAt: row.reviewed_at,
    reviewedByUserId: row.reviewed_by_user_id,
  };
}

async function findActiveSpecialistApplicationId({
  email,
  userId,
}: {
  email: string;
  userId: string | null;
}) {
  const normalizedEmail = email.trim().toLowerCase();

  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ id: string }>(
      `
        SELECT id
        FROM specialist_applications
        WHERE status = ANY($3::text[])
          AND (
            ($1::text IS NOT NULL AND user_id = $1)
            OR lower(email) = $2
          )
        ORDER BY submitted_at DESC
        LIMIT 1
      `,
      [userId, normalizedEmail, ACTIVE_APPLICATION_STATUSES],
    );

    return result.rows[0]?.id ?? null;
  }

  const row = getDatabase()
    .prepare(`
      SELECT id
      FROM specialist_applications
      WHERE status IN ('pending_review', 'pending_changes')
        AND (
          (? IS NOT NULL AND user_id = ?)
          OR lower(email) = ?
        )
      ORDER BY submitted_at DESC
      LIMIT 1
    `)
    .get(userId, userId, normalizedEmail) as { id: string } | undefined;

  return row?.id ?? null;
}

export async function createSpecialistApplicationRecord({
  email,
  payload,
  status = "pending_review",
  userId,
}: {
  email: string;
  payload: Record<string, unknown>;
  status?: SpecialistApplicationStatus;
  userId: string | null;
}) {
  const existingApplicationId = await findActiveSpecialistApplicationId({ email, userId });
  const now = new Date().toISOString();
  const payloadJson = JSON.stringify(payload);

  if (existingApplicationId) {
    if (isPostgresAuthEnabled()) {
      await execAuthPostgres(
        `
          UPDATE specialist_applications
          SET
            user_id = $2,
            email = $3,
            status = $4,
            payload_json = $5::jsonb,
            review_json = '{}'::jsonb,
            submitted_at = $6,
            viewed_at = NULL,
            viewed_by_user_id = NULL,
            updated_at = $7
          WHERE id = $1
        `,
        [
          existingApplicationId,
          userId,
          email,
          status,
          payloadJson,
          now,
          now,
        ],
      );

      return existingApplicationId;
    }

    getDatabase()
      .prepare(`
        UPDATE specialist_applications
        SET
          user_id = ?,
          email = ?,
          status = ?,
          payload_json = ?,
          review_json = '{}',
          submitted_at = ?,
          viewed_at = NULL,
          viewed_by_user_id = NULL,
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        userId,
        email,
        status,
        payloadJson,
        now,
        now,
        existingApplicationId,
      );

    return existingApplicationId;
  }

  const id = await createSpecialistApplicationId();

  if (isPostgresAuthEnabled()) {
    await execAuthPostgres(
      `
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
        ) VALUES ($1, $2, $3, $4, $5::jsonb, '{}'::jsonb, $6, $7, $8)
      `,
      [
        id,
        userId,
        email,
        status,
        payloadJson,
        now,
        now,
        now,
      ],
    );

    return id;
  }

  getDatabase()
    .prepare(`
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
      ) VALUES (?, ?, ?, ?, ?, '{}', ?, ?, ?)
    `)
    .run(
      id,
      userId,
      email,
      status,
      payloadJson,
      now,
      now,
      now,
    );

  return id;
}

export async function countNewSpecialistApplications() {
  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ count: string }>(
      `
        SELECT count(*)::text AS count
        FROM specialist_applications
        WHERE status = ANY($1::text[])
          AND viewed_at IS NULL
      `,
      [ACTIVE_APPLICATION_STATUSES],
    );

    return Number(result.rows[0]?.count ?? 0);
  }

  const row = getDatabase()
    .prepare(`
      SELECT count(*) AS count
      FROM specialist_applications
      WHERE status IN ('pending_review', 'pending_changes')
        AND viewed_at IS NULL
    `)
    .get() as { count: number } | undefined;

  return row?.count ?? 0;
}

export async function listSpecialistApplications() {
  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<SpecialistApplicationRow>(
      `
        SELECT ${PG_SPECIALIST_APPLICATION_COLUMNS}
        FROM specialist_applications
        ORDER BY submitted_at DESC
      `,
    );

    return result.rows.map(mapSpecialistApplication);
  }

  const rows = getDatabase()
    .prepare(`
      SELECT *
      FROM specialist_applications
      ORDER BY submitted_at DESC
    `)
    .all() as SpecialistApplicationRow[];

  return rows.map(mapSpecialistApplication);
}

export async function getSpecialistApplicationById(id: string) {
  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<SpecialistApplicationRow>(
      `
        SELECT ${PG_SPECIALIST_APPLICATION_COLUMNS}
        FROM specialist_applications
        WHERE id = $1
        LIMIT 1
      `,
      [id],
    );

    const row = result.rows[0];

    return row ? mapSpecialistApplicationDetails(row) : null;
  }

  const row = getDatabase()
    .prepare(`
      SELECT *
      FROM specialist_applications
      WHERE id = ?
      LIMIT 1
    `)
    .get(id) as SpecialistApplicationRow | undefined;

  return row ? mapSpecialistApplicationDetails(row) : null;
}

export async function markSpecialistApplicationViewed({
  id,
  viewedByUserId,
}: {
  id: string;
  viewedByUserId: string;
}) {
  const now = new Date().toISOString();

  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<SpecialistApplicationRow>(
      `
        UPDATE specialist_applications
        SET
          viewed_at = COALESCE(viewed_at, $2),
          viewed_by_user_id = COALESCE(viewed_by_user_id, $3),
          updated_at = CASE WHEN viewed_at IS NULL THEN $4 ELSE updated_at END
        WHERE id = $1
        RETURNING ${PG_SPECIALIST_APPLICATION_COLUMNS}
      `,
      [id, now, viewedByUserId, now],
    );

    const row = result.rows[0];

    return row ? mapSpecialistApplicationDetails(row) : null;
  }

  getDatabase()
    .prepare(`
      UPDATE specialist_applications
      SET
        viewed_at = COALESCE(viewed_at, ?),
        viewed_by_user_id = COALESCE(viewed_by_user_id, ?),
        updated_at = CASE WHEN viewed_at IS NULL THEN ? ELSE updated_at END
      WHERE id = ?
    `)
    .run(now, viewedByUserId, now, id);

  return getSpecialistApplicationById(id);
}

export async function updateSpecialistApplicationReviewState({
  comment,
  id,
  reviewedByUserId,
  status,
}: {
  comment?: string | null;
  id: string;
  reviewedByUserId: string;
  status: Extract<SpecialistApplicationStatus, "published" | "rejected">;
}) {
  const application = await getSpecialistApplicationById(id);

  if (!application) {
    return null;
  }

  const now = new Date().toISOString();
  const reviewJson = JSON.stringify({
    ...application.review,
    comment: comment ?? null,
    status,
    reviewedAt: now,
    reviewedByUserId,
  });

  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<SpecialistApplicationRow>(
      `
        UPDATE specialist_applications
        SET
          status = $2,
          review_json = $3::jsonb,
          reviewed_at = $4,
          reviewed_by_user_id = $5,
          updated_at = $6
        WHERE id = $1
        RETURNING ${PG_SPECIALIST_APPLICATION_COLUMNS}
      `,
      [id, status, reviewJson, now, reviewedByUserId, now],
    );

    const row = result.rows[0];

    return row ? mapSpecialistApplicationDetails(row) : null;
  }

  getDatabase()
    .prepare(`
      UPDATE specialist_applications
      SET
        status = ?,
        review_json = ?,
        reviewed_at = ?,
        reviewed_by_user_id = ?,
        updated_at = ?
      WHERE id = ?
    `)
    .run(status, reviewJson, now, reviewedByUserId, now, id);

  return getSpecialistApplicationById(id);
}

export async function deleteSpecialistApplicationById(id: string) {
  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ id: string }>(
      `
        DELETE FROM specialist_applications
        WHERE id = $1
        RETURNING id
      `,
      [id],
    );

    return Boolean(result.rows[0]);
  }

  const result = getDatabase()
    .prepare("DELETE FROM specialist_applications WHERE id = ?")
    .run(id);

  return result.changes > 0;
}

export async function updateSpecialistApplicationFieldReview({
  comment,
  fieldKey,
  id,
  reviewedByUserId,
  status,
}: {
  comment: string | null;
  fieldKey: string;
  id: string;
  reviewedByUserId: string;
  status: SpecialistApplicationFieldReviewStatus;
}) {
  const application = await getSpecialistApplicationById(id);

  if (!application) {
    return null;
  }

  const now = new Date().toISOString();
  const fieldReview: SpecialistApplicationFieldReview = {
    comment,
    reviewedAt: now,
    reviewedByUserId,
    status,
  };
  const fieldReviews = readRecord(application.review.fieldReviews);
  const nextReview = {
    ...application.review,
    fieldReviews: {
      ...fieldReviews,
      [fieldKey]: fieldReview,
    },
  };
  const reviewJson = JSON.stringify(nextReview);

  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<SpecialistApplicationRow>(
      `
        UPDATE specialist_applications
        SET
          review_json = $2::jsonb,
          updated_at = $3
        WHERE id = $1
        RETURNING ${PG_SPECIALIST_APPLICATION_COLUMNS}
      `,
      [id, reviewJson, now],
    );

    const row = result.rows[0];

    return row
      ? {
        application: mapSpecialistApplicationDetails(row),
        fieldReview,
      }
      : null;
  }

  getDatabase()
    .prepare(`
      UPDATE specialist_applications
      SET
        review_json = ?,
        updated_at = ?
      WHERE id = ?
    `)
    .run(reviewJson, now, id);

  const updatedApplication = await getSpecialistApplicationById(id);

  return updatedApplication
    ? {
      application: updatedApplication,
      fieldReview,
    }
    : null;
}
