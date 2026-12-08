import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";
import pg from "pg";

const { Pool } = pg;
const scrypt = promisify(scryptCallback);
const databaseUrl = process.env.DEMO_DATABASE_URL?.trim();
const resetConfirmation = process.env.DEMO_SEED_CONFIRM?.trim();
const accountPassword = process.env.DEMO_ACCOUNT_PASSWORD ?? "";

if (!databaseUrl) throw new Error("DEMO_DATABASE_URL is required.");
if (databaseUrl !== process.env.AUTH_DATABASE_URL?.trim()) {
  throw new Error("DEMO_DATABASE_URL must exactly match AUTH_DATABASE_URL for the isolated demo DB.");
}
if (resetConfirmation !== "RESET vnutri_demo") {
  throw new Error('Set DEMO_SEED_CONFIRM="RESET vnutri_demo" to reset the demo database.');
}
if (accountPassword.length < 16) {
  throw new Error("DEMO_ACCOUNT_PASSWORD must contain at least 16 characters.");
}

const connection = new URL(databaseUrl);
const databaseName = decodeURIComponent(connection.pathname.slice(1));
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
if (!databaseName.includes("vnutri_demo")) {
  throw new Error('Refusing to seed a database whose name does not contain "vnutri_demo".');
}
if (!localHosts.has(connection.hostname) && process.env.DEMO_SEED_ALLOW_REMOTE !== "true") {
  throw new Error("Remote seed is disabled. Set DEMO_SEED_ALLOW_REMOTE=true only for the isolated demo DB.");
}
if (
  decodeURIComponent(connection.username) !== process.env.DEMO_DATABASE_USER?.trim()
  || connection.hostname.toLowerCase() !== process.env.DEMO_DATABASE_HOST?.trim().toLowerCase()
  || databaseName !== process.env.DEMO_DATABASE_NAME?.trim()
  || !process.env.DEMO_DATABASE_USER?.trim().startsWith("vnutri_demo")
) {
  throw new Error("DEMO_DATABASE_URL does not match the explicit demo database identity allowlist.");
}
if (
  !localHosts.has(connection.hostname)
  && (
    !["true", "require"].includes(process.env.AUTH_DATABASE_SSL?.toLowerCase() ?? "")
    || process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED === "false"
  )
) {
  throw new Error("Remote demo seed requires AUTH_DATABASE_SSL=true or require.");
}

const pool = new Pool({
  connectionString: databaseUrl,
  max: 1,
  ssl: localHosts.has(connection.hostname)
    ? undefined
    : { rejectUnauthorized: process.env.AUTH_DATABASE_SSL_REJECT_UNAUTHORIZED !== "false" },
});

const topicPosts = [
  ["relationships", "Как просить о времени для себя и не превращать это в ссору", "Учусь замечать момент, когда мне нужна пауза, и говорить об этом заранее. Пока получается не всегда, но разговор стал спокойнее."],
  ["emotions", "Что помогает мне пережить тревожное утро", "Я записываю три ближайших дела и выбираю только одно. Такой маленький план возвращает ощущение опоры."],
  ["self-esteem", "Перестал сравнивать свой темп с чужим", "Долгое время казалось, что все вокруг уже определились. Сейчас пробую смотреть на собственные шаги и замечать то, что получилось."],
  ["family", "Разговор с родителями без привычного оправдания", "Попробовал объяснить своё решение коротко и спокойно. Мне было волнительно, но не пришлось доказывать, что я имею право так поступить."],
  ["work-money", "Как я возвращаюсь к задаче после долгого откладывания", "Помогает открыть документ и поработать десять минут. Не всегда появляется вдохновение, зато становится проще начать."],
  ["habits-addictions", "Заметки о привычке листать телефон перед сном", "Положил телефон заряжаться в другой комнате и оставил рядом книгу. Это небольшой эксперимент, наблюдаю за ощущениями."],
  ["crisis-loss", "После переезда скучаю по привычным местам", "Собрал небольшой список мест в районе, куда можно выйти на прогулку. Новое пока не стало домом, но стало чуть знакомее."],
  ["self-development", "Как я понял, что мне подходит не самый быстрый план", "Пробовал менять всё сразу, быстро уставал. Сейчас выбираю одно изменение на неделю и оцениваю, как оно вписывается в жизнь."],
  ["social-situations", "Первый раз пришёл на встречу один", "Неловкость была, но я договорился с собой остаться хотя бы на полчаса. В итоге разговорился с человеком у входа."],
  ["hard-states", "Когда сил мало: что я перестал требовать от себя", "В такие дни переношу необязательное и прошу близких о конкретной помощи. Это не решает всё, но уменьшает давление."],
  ["relationships", "Мы договорились обсуждать сложное не поздно ночью", "Усталость делала любой разговор острее. Теперь спрашиваем, есть ли у обоих силы поговорить, и при необходимости выбираем другое время."],
  ["emotions", "Небольшой список того, что помогает мне замедлиться", "Тёплый чай, открытое окно, короткая прогулка и сообщение близкому. Разным дням подходит разное."],
  ["self-esteem", "Замечаю, как часто обесцениваю свою работу", "Попробовал вечером записывать один конкретный результат дня. Не обязательно большой: ответил, закончил, попросил о помощи."],
  ["family", "Как мы распределяем бытовые дела без списка претензий", "Обсудили, какие задачи кому проще делать и сколько времени они занимают. Разговор получился предметнее, чем спор о том, кто устал сильнее."],
  ["work-money", "Что помогает мне завершать рабочий день", "Записываю следующий шаг и закрываю вкладки. Завтра не приходится заново собирать мысли, а вечером проще переключиться."],
  ["crisis-loss", "Память о близком и обычные дни рядом", "Есть дни, когда воспоминания приходят неожиданно. Мне помогает не торопить себя и сохранять место для привычных маленьких дел."],
  ["social-situations", "Я стал уточнять, правильно ли понял собеседника", "Раньше додумывал за другого и тревожился. Теперь иногда переспрашиваю — это делает разговор яснее."],
  ["self-development", "Пробую выбирать следующий шаг, а не весь маршрут", "Когда думаю обо всём сразу, теряюсь. Спросил себя, что будет полезно сделать на этой неделе, и записал один вариант."],
];

const firstNames = ["Алина", "Марк", "Елена", "Илья", "София", "Денис", "Мария", "Кирилл", "Анна", "Павел", "Дарья", "Роман"];
const approaches = ["КПТ", "Гештальт-терапия", "Системная семейная терапия", "Экзистенциальная терапия", "Схема-терапия", "Клиент-центрированный подход"];
const workTopics = ["Тревога и стресс", "Отношения", "Самооценка", "Границы", "Переходные периоды", "Выгорание", "Семейные отношения", "Самоопределение"];
const generalNames = ["Ника", "Алексей", "Лера", "Саша", "Тимур"];
const timestamp = (daysAgo) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();
const html = (text) => `<p>${text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</p>`;

async function passwordHash(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${key.toString("hex")}`;
}

const id = (kind, number) => `demo-${kind}-${String(number).padStart(3, "0")}`;

try {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const identity = await client.query(
      `SELECT current_database() AS name, current_user AS username,
        inet_server_addr()::text AS server_address, r.rolsuper AS is_superuser,
        r.rolcreatedb AS can_create_database, r.rolcreaterole AS can_create_role,
        pg_get_userbyid(d.datdba) AS database_owner
      FROM pg_roles r CROSS JOIN pg_database d
      WHERE r.rolname = current_user AND d.datname = current_database()`,
    );
    const row = identity.rows[0];
    if (
      row?.name !== databaseName
      || row.username !== process.env.DEMO_DATABASE_USER?.trim()
      || row.server_address !== process.env.DEMO_DATABASE_SERVER_ADDRESS?.trim()
      || row.is_superuser || row.can_create_database || row.can_create_role
      || row.database_owner !== process.env.DEMO_DATABASE_USER?.trim()
    ) throw new Error("Connected demo PostgreSQL identity mismatch.");

    const tables = await client.query(`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = current_schema() AND tablename <> 'schema_migrations'
      ORDER BY tablename
    `);
    if (!tables.rowCount) throw new Error("No application schema found; apply PostgreSQL migrations first.");
    const quotedTables = tables.rows.map(({ tablename }) => `"${tablename.replaceAll('"', '""')}"`).join(", ");
    await client.query(`TRUNCATE TABLE ${quotedTables} RESTART IDENTITY CASCADE`);

    const users = [];
    const hash = await passwordHash(accountPassword);
    const now = timestamp(0);
    const insertUser = async (user) => {
      await client.query(`
        INSERT INTO users (
          id, email, password_hash, display_name, nickname, first_name, last_name,
          profile_description, education_json, specialties_json, work_topics_json,
          specialist_gender, specialist_birth_date, role, specialist_status,
          is_moderator, is_banned, onboarding_step, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11::jsonb,$12,$13,$14,$15,$16,FALSE,'complete',$17,$17)
      `, [user.id, user.email, hash, user.name, user.nickname, user.firstName, user.lastName,
        user.description, JSON.stringify(user.education ?? []), JSON.stringify(user.specialties ?? []),
        JSON.stringify(user.workTopics ?? []), user.gender ?? null, user.birthDate ?? null,
        user.role, user.status, user.moderator ?? false, now]);
      users.push(user);
    };

    for (let i = 0; i < 12; i += 1) {
      const name = firstNames[i];
      const approach = approaches[i % approaches.length];
      await insertUser({
        id: `demospec${String(i + 1).padStart(3, "0")}`, email: `demo.specialist${i + 1}@vnutri.invalid`,
        name: `${name} ${["Соколова", "Волков", "Миронова", "Крылов"][i % 4]}`,
        nickname: `demo-psy-${i + 1}`, firstName: name,
        lastName: ["Соколова", "Волков", "Миронова", "Крылов"][i % 4],
        description: `Психолог-консультант. В работе опираюсь на ${approach.toLowerCase()} и внимательно отношусь к темпу клиента. Помогаю исследовать переживания и находить подходящие человеку решения.`,
        education: [{ institution: "Институт практической психологии (демо)", degree: "Профессиональная переподготовка", year: 2018 + i % 7 }],
        specialties: [approach, approaches[(i + 2) % approaches.length]],
        workTopics: [workTopics[i % workTopics.length], workTopics[(i + 3) % workTopics.length]],
        gender: i % 2 === 0 ? "female" : "male", birthDate: `198${i % 10}-0${i % 8 + 1}-15`,
        role: "specialist", status: "verified",
      });
    }
    for (let i = 0; i < generalNames.length; i += 1) {
      await insertUser({
        id: `demouser${String(i + 1).padStart(3, "0")}`, email: `demo.user${i + 1}@vnutri.invalid`,
        name: generalNames[i], nickname: `demo-user-${i + 1}`, firstName: generalNames[i],
        lastName: "Демо", description: "Демонстрационный профиль с вымышленными данными.",
        role: "user", status: "none",
      });
    }
    await insertUser({
      id: "demo-moderator-001", email: "demo.moderator@vnutri.invalid", name: "Редактор демо",
      nickname: "demo-moderator", firstName: "Редактор", lastName: "Демо",
      description: "Синтетический аккаунт модератора.", role: "user", status: "none", moderator: true,
    });

    const applicationUsers = [];
    const applicationNames = ["Вера", "Артём", "Ольга", "Михаил"];
    const applicationStatuses = ["pending_review", "changes_requested", "published", "rejected"];
    for (let i = 0; i < applicationNames.length; i += 1) {
      const isPublishedSpecialist = applicationStatuses[i] === "published";
      await insertUser({
        id: `demoapplicant${String(i + 1).padStart(3, "0")}`,
        email: `applicant${i + 1}@vnutri.invalid`,
        name: `${applicationNames[i]} Демо`,
        nickname: `demo-applicant-${i + 1}`,
        firstName: applicationNames[i],
        lastName: "Демо",
        description: "Вымышленный профиль заявителя для демонстрации модерации.",
        education: isPublishedSpecialist
          ? [{ institution: "Демо-институт психологии", degree: "Профессиональная переподготовка", year: 2020 + i }]
          : [],
        specialties: isPublishedSpecialist ? [approaches[i]] : [],
        workTopics: isPublishedSpecialist ? [workTopics[i]] : [],
        role: isPublishedSpecialist ? "specialist" : "user",
        status: isPublishedSpecialist ? "verified" : "none",
      });
      applicationUsers.push(users.at(-1));
    }

    const postIds = [];
    for (let i = 0; i < topicPosts.length; i += 1) {
      const [topic, title, body] = topicPosts[i];
      const author = users[(i * 3) % 17];
      const postId = id("post", i + 1);
      const created = timestamp(2 + i * 2);
      const status = i === 17 ? "hidden" : "published";
      await client.query(`
        INSERT INTO posts (id, author_user_id, intent, topic, title, body_html, excerpt,
          comments_count, likes_count, views_count, created_at, updated_at, status,
          hidden_reason, hidden_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,0,0,$8,$9,$9,$10,$11,$12)
      `, [postId, author.id, i % 4 === 0 ? "support" : "discussion", topic, title,
        html(body), body, 54 + i * 7, created, status,
        status === "hidden" ? "Демонстрационный пример скрытого материала." : null,
        status === "hidden" ? now : null]);
      postIds.push(postId);
    }

    const commentIds = [];
    for (let i = 0; i < 30; i += 1) {
      const postIndex = i % 15;
      const commenter = users[(i + 4) % users.length];
      const body = [
        "Спасибо, что поделились. Узнаю в этом часть своего опыта.",
        "Мне помогло бы начать с одного небольшого шага и посмотреть, как он ощущается.",
        "А что для вас оказалось самым поддерживающим в тот момент?",
        "Здорово, что вы заметили этот сдвиг. Даже небольшие изменения имеют значение.",
        "У меня было похоже, и разговор с близким помог лучше понять свои границы.",
      ][i % 5];
      const commentId = id("comment", i + 1);
      const parentId = i % 5 === 4 ? commentIds[i - 1] : null;
      const created = timestamp(1 + i);
      const status = i === 28 ? "hidden" : i === 29 ? "pending" : "published";
      await client.query(`
        INSERT INTO post_comments (id, post_id, author_user_id, parent_comment_id, root_comment_id,
          depth, body_html, body_text, status, hidden_reason, likes_count, replies_count,
          reports_count, created_at, updated_at, hidden_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,0,0,0,$11,$11,$12)
      `, [commentId, postIds[postIndex], commenter.id, parentId, parentId ? commentIds[i - 1] : null,
        parentId ? 1 : 0, html(body), body, status,
        status === "hidden" ? "Пример контента на проверке модератора." : null,
        created, status === "hidden" ? now : null]);
      commentIds.push(commentId);
    }

    for (let i = 0; i < 55; i += 1) {
      const postId = postIds[i % 17];
      const actor = users[(i + 1) % users.length];
      await client.query(`INSERT INTO post_reactions (id, post_id, user_id, created_at)
        VALUES ($1,$2,$3,$4) ON CONFLICT (post_id,user_id,reaction_type) DO NOTHING`,
      [id("reaction", i + 1), postId, actor.id, timestamp(i % 25)]);
    }
    for (let i = 0; i < 24; i += 1) {
      await client.query(`INSERT INTO post_comment_reactions (id, comment_id, user_id, created_at)
        VALUES ($1,$2,$3,$4) ON CONFLICT (comment_id,user_id,reaction_type) DO NOTHING`,
      [id("comment-reaction", i + 1), commentIds[i], users[(i + 3) % users.length].id, timestamp(i % 12)]);
    }
    for (let i = 0; i < 14; i += 1) {
      const follower = users[12 + (i % 5)];
      const specialist = users[i % 12];
      await client.query(`INSERT INTO user_followed_authors (follower_user_id, followed_user_id, created_at)
        VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [follower.id, specialist.id, timestamp(i)]);
    }
    for (let i = 0; i < 8; i += 1) {
      await client.query(`INSERT INTO user_bookmarked_posts (user_id, post_id, created_at)
        VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [users[12 + (i % 5)].id, postIds[i], timestamp(i)]);
    }

    await client.query(`UPDATE posts p SET likes_count = (SELECT count(*) FROM post_reactions r WHERE r.post_id=p.id),
      comments_count = (SELECT count(*) FROM post_comments c WHERE c.post_id=p.id AND c.status='published')`);
    await client.query(`INSERT INTO user_notification_preferences (user_id, updated_at)
      SELECT id,$1 FROM users`, [now]);
    for (let i = 0; i < 12; i += 1) {
      await client.query(`INSERT INTO user_notifications (id, recipient_user_id, actor_user_id, type,
        post_id, comment_id, title, body, href, dedupe_key, read_at, created_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [id("notification", i + 1), users[12 + (i % 5)].id, users[i % users.length].id,
        i % 2 ? "post_reply" : "followed_author_post", postIds[i], i % 2 ? commentIds[i] : null,
        i % 2 ? "Новый ответ в обсуждении" : "Новая публикация специалиста",
        "Демонстрационное уведомление.", `/posts/${postIds[i]}`, id("dedupe", i + 1),
        i % 3 === 0 ? timestamp(1) : null, timestamp(i)]);
    }

    for (let i = 0; i < 4; i += 1) {
      const author = users[i];
      const submitted = timestamp(3 + i);
      const applicant = applicationUsers[i];
      await client.query(`INSERT INTO specialist_applications (id,user_id,email,status,payload_json,
        review_json,submitted_at,reviewed_at,reviewed_by_user_id,created_at,updated_at)
        VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8,$9,$7,$7)`,
      [id("application", i + 1), applicant.id, applicant.email,
        ["pending_review", "changes_requested", "published", "rejected"][i],
        JSON.stringify({
          firstName: ["Вера", "Артём", "Ольга", "Михаил"][i], lastName: "Демо",
          specialistGender: i % 2 === 0 ? "female" : "male",
          specialistBirthDate: `198${i}-0${i + 1}-12`,
          specialties: [approaches[i]], workTopics: [workTopics[i]],
          email: `applicant${i + 1}@vnutri.invalid`,
          education: [
            { id: `demo-main-${i + 1}`, kind: "education", institution: "Демо-институт психологии",
              program: ["Психология личности", "Клиническая психология", "Психологическое консультирование", "Семейная психология"][i],
              startYear: 2014 + i, completionYear: 2018 + i, documents: [] },
            { id: `demo-additional-${i + 1}`, kind: "additional_education", type: "professional_retraining",
              program: "Психологическое консультирование", institution: "Учебный центр «Практика» (демо)",
              completionYear: 2020 + i, academicHours: 520, documents: [] },
            { id: `demo-training-${i + 1}`, kind: "training", institution: "Центр психологического обучения (демо)",
              approach: approaches[i], year: 2022 + i, academicHours: 144, status: "completed", documents: [] },
          ],
          consultSinceYear: String(2019 + i),
          workFormat: ["online", "hybrid", "offline", "online"][i],
          city: i % 2 ? "Казань" : "Москва", price: String(3000 + i * 500), duration: "50",
          audiences: ["Взрослые", "Пары"], supervisionStatus: i % 2 ? "regular" : "periodic",
          supervisionFrequency: i % 2 ? "monthly" : "two_weeks", personalTherapyStatus: "previous",
          specialistTelegramUrl: null,
          specialistWhatsappUrl: null,
          note: "Синтетическая заявка: вымышленные сведения для демонстрации интерфейса.",
        }),
        JSON.stringify(i === 1 ? { note: "Пожалуйста, уточните описание образования." } : {}), submitted,
        i > 1 ? timestamp(2) : null, i > 1 ? "demo-moderator-001" : null]);
      void author;
    }

    for (let i = 0; i < 4; i += 1) {
      const targetPost = postIds[3 + i];
      const reporter = users[12 + (i % 5)];
      const targetAuthor = users[(i * 3) % 17];
      const reason = ["unsafe_communication", "spam_fraud", "misleading", "other"][i];
      await client.query(`INSERT INTO content_reports (id,object_type,object_id,post_id,comment_id,
        reporter_user_id,content_author_user_id,reason,details,status,priority,
        target_snapshot_title,target_snapshot_text,target_snapshot_metadata,admin_note,
        resolved_by_user_id,created_at,updated_at,resolved_at)
        VALUES ($1,'post',$2,$2,NULL,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$14,$15)`,
      [id("report", i + 1), targetPost, reporter.id, targetAuthor.id, reason,
        "Демонстрационная жалоба с вымышленным содержимым.", ["new", "in_review", "accepted", "rejected"][i],
        i === 0 ? "high" : "normal", topicPosts[3 + i][1], topicPosts[3 + i][2],
        JSON.stringify({ postId: targetPost, demo: true }), i > 1 ? "Демонстрационное решение модератора." : null,
        i > 1 ? "demo-moderator-001" : null, timestamp(5 + i), i > 1 ? timestamp(2) : null]);
    }

    for (const [sectionKey, viewedAt] of [["posts", timestamp(1)], ["comments", timestamp(2)]]) {
      await client.query(`INSERT INTO admin_content_section_views (section_key,viewed_at,viewed_by_user_id)
        VALUES ($1,$2,$3)`, [sectionKey, viewedAt, "demo-moderator-001"]);
    }

    await client.query("COMMIT");
    console.log("Demo seed reset complete: 18 posts (17 visible + 1 moderation example), 13 specialists, 5 community users, 4 synthetic applicants, 1 moderator, 30 comments, 4 applications, 4 reports.");
    console.log("Private demo logins: demo.user1@vnutri.invalid, demo.specialist1@vnutri.invalid, demo.moderator@vnutri.invalid; password supplied via DEMO_ACCOUNT_PASSWORD.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
