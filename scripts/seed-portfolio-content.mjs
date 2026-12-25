import { readFileSync } from "node:fs";
import pg from "pg";

const manifest = JSON.parse(readFileSync(
  new URL("../content/portfolio-demo-content.json", import.meta.url),
  "utf8",
));
const passwordMarker = "disabled:portfolio-demo-v1";
const groups = [
  ["users", "user", manifest.profiles],
  ["posts", "post", manifest.posts],
  ["post_comments", "comment", manifest.comments],
];
const entries = new Map(groups.flatMap(([table, type, rows]) =>
  rows.map((row) => [row.id, { table, type, row }]),
));
const ownerEmails = new Set((process.env.ADMIN_ALLOWED_EMAILS ?? "")
  .split(",").map((email) => email.trim().toLowerCase()));

function validateManifest() {
  const count = groups.reduce((sum, [, , rows]) => sum + rows.length, 0);
  if (manifest.label !== "portfolio-demo-v1" || entries.size !== count) {
    throw new Error("Неверная метка набора или повторяющиеся идентификаторы.");
  }
  for (const [id, { type, row }] of entries) {
    if (!new RegExp(`^demo-${type}-[0-9]{2}$`).test(id)) {
      throw new Error(`Недопустимый идентификатор: ${id}`);
    }
    if (type === "user") {
      if (!/^[a-z0-9_]+@demo\.invalid$/.test(row.email) ||
          ownerEmails.has(row.email) ||
          !/^[a-z0-9_]{3,20}$/.test(row.nickname) ||
          !row.displayName?.trim() || row.displayName.length > 40 ||
          !row.description?.startsWith("Вымышленный профиль") || row.description.length > 150) {
        throw new Error(`Недопустимый профиль: ${id}`);
      }
      continue;
    }
    if (entries.get(row.author)?.type !== "user" || !row.body?.trim()) {
      throw new Error(`Проверьте автора и текст: ${id}`);
    }
    if (type === "post" && (!row.title?.trim() || row.title.length > 100 ||
        row.body.length > 1500 || !Number.isFinite(Date.parse(row.createdAt)))) {
      throw new Error(`Недопустимая публикация: ${id}`);
    }
    if (type === "comment") {
      const parent = entries.get(row.parent);
      if (entries.get(row.post)?.type !== "post" || row.body.length > 5000 ||
          (row.parent && (parent?.type !== "comment" || parent.row.post !== row.post || parent.row.parent))) {
        throw new Error(`Недопустимый комментарий или связь с веткой: ${id}`);
      }
    }
  }
}

function plainTextToHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.trim().split(/\n{2,}/).map((paragraph) => {
    const escaped = paragraph.replace(/[&<>"']/g, (character) => entities[character]);
    return `<p>${escaped.replace(/\n/g, "<br />")}</p>`;
  }).join("");
}

function describe(entry) {
  const { row } = entry;
  return `${row.id}  ${row.displayName ?? row.title ?? row.body}`;
}

async function lockExistingRows(client) {
  const existing = new Set();
  for (const [table, type, rows] of groups) {
    const result = await client.query(
      `SELECT * FROM ${table} WHERE id = ANY($1::text[]) ORDER BY id FOR UPDATE`,
      [rows.map((row) => row.id)],
    );
    for (const stored of result.rows) {
      const { row } = entries.get(stored.id);
      const belongsToSeed = type === "user"
        ? stored.email === row.email && stored.nickname === row.nickname &&
          stored.role === "user" && stored.specialist_status === "none" &&
          !stored.is_moderator && stored.password_hash === passwordMarker
        : stored.author_user_id === row.author && existing.has(row.author) &&
          (type === "post" || (
            existing.has(row.post) && stored.post_id === row.post &&
            stored.parent_comment_id === (row.parent ?? null) &&
            stored.root_comment_id === (row.parent ?? null)
          ));
      if (!belongsToSeed) {
        throw new Error(`Запись ${stored.id} не принадлежит этому набору. Операция отменена.`);
      }
      existing.add(stored.id);
    }
  }
  return existing;
}

async function apply(client, existing) {
  const changed = [];
  const firstPost = Math.min(...manifest.posts.map((row) => Date.parse(row.createdAt)));
  for (const row of manifest.profiles) {
    if (existing.has(row.id)) continue;
    await client.query(
      `INSERT INTO users (id, email, password_hash, display_name, nickname, profile_description,
        role, specialist_status, onboarding_step, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'user', 'none', 'complete', $7, $7)`,
      [row.id, row.email, passwordMarker, row.displayName, row.nickname, row.description, new Date(firstPost)],
    );
    changed.push(row);
  }
  for (const row of manifest.posts) {
    if (existing.has(row.id)) continue;
    const text = row.body.replace(/\s+/g, " ").trim();
    const excerpt = text.length > 240 ? `${text.slice(0, 239).trimEnd()}…` : text;
    await client.query(
      `INSERT INTO posts (id, author_user_id, intent, topic, title, body_html, excerpt, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
      [row.id, row.author, row.intent, row.topic, row.title, plainTextToHtml(row.body), excerpt, row.createdAt],
    );
    changed.push(row);
  }
  const postsById = new Map(manifest.posts.map((row) => [row.id, row]));
  const commentOrder = new Map(manifest.comments.map((row, index) => [row.id, index]));
  // Roots must exist before their replies, regardless of manifest order.
  for (const row of [...manifest.comments].sort((a, b) => Number(Boolean(a.parent)) - Number(Boolean(b.parent)))) {
    if (existing.has(row.id)) continue;
    const minutes = 15 * (1 + Math.max(commentOrder.get(row.id), commentOrder.get(row.parent) ?? -1))
      + Number(Boolean(row.parent));
    const timestamp = new Date(Date.parse(postsById.get(row.post).createdAt) + minutes * 60_000);
    const html = plainTextToHtml(row.body);
    await client.query(
      `INSERT INTO post_comments (id, post_id, author_user_id, parent_comment_id, root_comment_id,
        depth, body_html, body_text, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $4, $5, $6, $7, 'published', $8, $8)`,
      [row.id, row.post, row.author, row.parent ?? null, row.parent ? 1 : 0,
        html, html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), timestamp],
    );
    changed.push(row);
  }
  return changed;
}

async function remove(client, existing, selected) {
  const ids = [...selected].filter((id) => existing.has(id));
  const result = await client.query(
    `SELECT 1 FROM posts
       WHERE author_user_id = ANY($1::text[]) AND NOT (id = ANY($1::text[]))
     UNION ALL
     SELECT 1 FROM post_comments
       WHERE (author_user_id = ANY($1::text[]) OR post_id = ANY($1::text[])
         OR parent_comment_id = ANY($1::text[]) OR root_comment_id = ANY($1::text[]))
         AND NOT (id = ANY($1::text[]))
     LIMIT 1`,
    [ids],
  );
  if (result.rowCount) {
    throw new Error("Отмена удаления. У выбранных записей есть публикации или комментарии вне списка удаления.");
  }
  for (const [table, , rows] of [...groups].reverse()) {
    await client.query(`DELETE FROM ${table} WHERE id = ANY($1::text[])`, [
      rows.filter((row) => selected.has(row.id) && existing.has(row.id)).map((row) => row.id),
    ]);
  }
  return ids.map((id) => entries.get(id).row);
}

async function syncCounts(client, changed) {
  const comments = changed.filter((row) => row.post);
  const postIds = [...new Set(comments.map((row) => row.post))];
  const rootIds = [...new Set(comments.map((row) => row.parent ?? row.id))];
  if (!postIds.length) return;
  await client.query(
    `UPDATE post_comments AS root SET replies_count = (
       SELECT COUNT(*) FROM post_comments AS child
       WHERE child.root_comment_id = root.id AND child.status IN ('published', 'deleted')
     )
     WHERE root.id = ANY($1::text[]) AND root.parent_comment_id IS NULL`,
    [rootIds],
  );
  await client.query(
    `UPDATE posts SET comments_count = (
       SELECT COUNT(*) FROM post_comments AS comment
       WHERE comment.post_id = posts.id AND comment.status IN ('published', 'deleted')
         AND (comment.parent_comment_id IS NULL OR EXISTS (
           SELECT 1 FROM post_comments AS root
           WHERE root.id = comment.root_comment_id AND root.status IN ('published', 'deleted')
         ))
     )
     WHERE id = ANY($1::text[])`,
    [postIds],
  );
}

async function main() {
  validateManifest();
  const [command = "list", ...args] = process.argv.slice(2);
  if (command === "list" && !args.length) {
    for (const entry of entries.values()) console.log(describe(entry));
    return;
  }
  if (!(command === "apply" && !args.length) && !(command === "remove" && args.length)) {
    throw new Error("Использование: node scripts/seed-portfolio-content.mjs list | apply | remove <id ... | --all>");
  }
  const selected = new Set(args.length === 1 && args[0] === "--all" ? entries.keys() : args);
  for (const id of selected) {
    if (!entries.has(id)) throw new Error(`В наборе нет записи ${id}`);
  }
  const expectedDatabase = process.env.VNUTRI_SEED_DATABASE ?? "vnutri";
  const connectionString = process.env.AUTH_DATABASE_URL;
  const url = connectionString && new URL(connectionString);
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol) ||
      !["vnutri", "vnutri_portfolio_test"].includes(expectedDatabase) ||
      decodeURIComponent(url.pathname) !== `/${expectedDatabase}` ||
      [...url.searchParams.keys()].some((key) => /^(?:database|dbname)$/i.test(key))) {
    throw new Error("Укажите AUTH_DATABASE_URL для vnutri или явно выберите vnutri_portfolio_test.");
  }
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL search_path TO public");
    await client.query("SET LOCAL lock_timeout TO '5s'");
    await client.query("SET LOCAL statement_timeout TO '30s'");
    const { rows: [target] } = await client.query("SELECT current_database() AS name");
    if (target.name !== expectedDatabase) throw new Error("Фактическая база отличается от выбранной.");
    await client.query("SELECT pg_advisory_xact_lock(825441338)");
    const existing = await lockExistingRows(client);
    const changed = command === "apply"
      ? await apply(client, existing)
      : await remove(client, existing, selected);
    await syncCounts(client, changed);
    await client.query("COMMIT");
    console.log(`${target.name} · ${command} · записей: ${changed.length}`);
    for (const row of changed) console.log(row.id);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  // PostgreSQL details can contain account data or credentials.
  console.error(error.code ? `Операция отменена. Код: ${error.code}` : error.message);
  process.exitCode = 1;
});
