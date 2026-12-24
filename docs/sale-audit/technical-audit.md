# Технический аудит

## Срез и воспроизводимость

- Репозиторий: `estenza/psy-prototype`, remote `origin` по Git SSH.
- Текущая ветка: `codex/checkpoint-dirty-worktree`; HEAD `9255aca fix: reflect author follow state in post menus`.
- На 7 декабря 2026 года дерево содержит 96 modified, 1 deleted и множество untracked файлов. `git diff --stat`: примерно 2 001 insertion / 1 376 deletion, не считая untracked. Есть также локальные секретные/данные файлы в ignored `.env.local`, `data/app.db` и credentials JSON. Их нельзя передавать покупателю.
- Не найден `AGENTS.md` в проекте. README — общий, но заметно менее актуальный документ по сравнению с размером и текущим набором модулей.
- Stack: Node 22 Docker base; Next.js 16.1.7, React 19.2.3, TypeScript 5, Tailwind 4, HeroUI 3, PostgreSQL driver `pg`, SQLite `node:sqlite`; Yarn 4.13.0. Зависимости зафиксированы в `yarn.lock`, большинство npm версий указаны caret ranges, lockfile является разрешением на текущие версии.

## Архитектура

`src/app` — Next.js App Router routes и API handlers. `src/features/*` — доменные модули auth/feed/comments/social/specialists/search/reports/admin/notifications/topic creation/media/legal. Общие layout/UI primitives находятся в `src/components`; SQL и общие функции — `src/lib`; PostgreSQL migrations — `database/migrations`.

Основная архитектура — монолитный full-stack Next.js app. Server components напрямую вызывают repositories/services; REST-like handlers обслуживают мутации и клиентские запросы. Доступны два storage-пути: SQLite локально, PostgreSQL через `AUTH_DATABASE_URL` для staging/production. `src/lib/db.ts` содержит SQLite schema creation/sync; `src/lib/auth-postgres.ts` — пул, SQL migrations и PostgreSQL helper. Есть `unit-of-work.ts`, но PostgreSQL миграционный путь и схема требуют отдельной гарантии версий. Критическая текущая нестыковка описана ниже.

## База данных и API

Таблицы охватывают users/sessions/OTP/reset, posts/reactions/comments, follows/bookmarks/blocks, notifications/outbox, specialist applications, reports, search, email events и admin просмотренные секции. В репозитории есть 26 миграций PostgreSQL; миграция и схема SQLite частично дублируют друг друга. API включает ~50 route handlers (публичный user-facing и admin/auth endpoints).

Отдельного OpenAPI-документа для приложения не обнаружено; `infra/api-gateway/*.yaml` описывают Gateway deployment, но не полный доменный контракт. Контракты API в основном типизированы локально рядом с route/service.

### Blocker миграций

Текущий `src/lib/auth-postgres.ts` устанавливает `LATEST_AUTH_POSTGRES_MIGRATION = "0027_email_events"`, в то время как незакоммиченная новая миграция `database/migrations/0028_admin_content_section_views.sql` создаёт используемую новую таблицу. Код нового admin feature (`src/features/admin/lib/admin-content-section-views.ts`, route и UI marker) предполагает эту таблицу. Следовательно, runtime/health может принять БД с 0027 за актуальную, хотя feature 0028 отсутствует; миграционная автоматика при этом должна быть проверена по конкретному code path. До демонстрации текущего дерева с PostgreSQL требуется согласованная версия runtime и миграций, затем проверка на чистой тестовой БД. Никаких миграций в ходе аудита не запускалось.

Дополнительно `src/lib/db.ts` выполняет значительный schema initialization/repair на runtime-пути SQLite. Это удобно для локальной разработки, но увеличивает риск передачи схемы и делает тестирование чистого запуска важным.

## Качество, тестирование, build

- Lint (`yarn lint`) — passed.
- Type checking (`yarn exec tsc --noEmit --incremental false`) — passed.
- Integration tests — 10 passed, 0 failed, SQLite path `/tmp/vnutri-audit-tests.db`; тесты покрывают реакции, comments+outbox, author follows, worker notification, preferences, dedupe/read state, cascading delete, email templates/schema/config.
- `git diff --check` — passed.
- Production build (`AUTH_DATABASE_PATH=/tmp/vnutri-audit-build.db AUTH_APP_URL=https://example.invalid EMAIL_DELIVERY_MODE=stub yarn build`) — не завершён: `next/font/google` не скачал Golos Text с `fonts.googleapis.com` из-за отсутствия сети. Это выявляет сетевую зависимость build-time; не доказывает компиляционную ошибку проекта.
- В тестовом наборе всего два integration suite и один layout smoke script. Автоматический test runner не запускает browser UI tests; не обнаружены полноценные unit suites, Playwright flows, accessibility suite, load/performance checks, security scanning, coverage report. Playwright dependency присутствует.

## Поддерживаемость и масштабирование

Структурирование по features полезно и 360+ tracked TS/TSX-файлов даёт хороший начальный уровень модульности. С другой стороны, большие репозитории домена с SQL ветвлениями SQLite/Postgres требуют дисциплины миграций; 96 незакоммиченных изменений существенно повышают handover risk. Хранение изображений как Data URL/client crop — не эквивалент объектного storage/CDN; масштабируемая схема медиа не подтверждена. Rate limit админки in-memory и не шарится между контейнерными инстансами, согласно README. Пиковая нагрузка, latency и DB sizing не измерялись.

## Безопасность

Положительные признаки в коде/документации: парольные сессии, hash токенов, отдельные permissions/host gating для admin, allowlist, rate limits, CSP, `nosniff`, Referrer-Policy, роли, moderation/report flows. Это не security certification.

Открытые вопросы/риски:

1. Реальная база/seed и `.env.local` содержат чувствительные данные/секреты по наличию переменных; секреты не раскрывались и не копировались. Перед продажей требуется ротация/передача, аудит истории Git и исключение local artifacts.
2. CSP включает широкие `https:` в script/connect/img/media и inline/eval; требует отдельного threat review для потенциальной XSS-поверхности rich content.
3. Admin rate limiting in-memory не защищает согласованно multi-instance deployment.
4. Нужны проверка CSRF/cookie flags/session invalidation, OTP/password-reset abuse controls и authorization matrix для всех endpoints. Статический аудит не даёт подтверждения.
5. Rich content и embeddable media требуют проверки sanitization, SSRF, unsafe URL schemes, size limits и content moderation.
6. Privacy retention/deletion/export workflow и действия с данными специалистской заявки требуют юридической и security проверки.
7. Отдельный public demo требует отключения регистрации или abuse controls; такие demo-specific guards не найдены.

## Производительность и SEO

Не проводились Lighthouse/Web Vitals, profiling или нагрузочные тесты. Индексы SQL миграций есть для feed, пользовательских действий, уведомлений, заявок и поиска. В `next.config.ts` есть security headers и host redirect; layout/posts/profiles создают metadata/OG/canonical. Sitemap/robots route files не найдены; robots policy только частично описана для admin host. `viewport` выставляет `userScalable: false`, что следует оценить по доступности.

## CI/CD и инфраструктура

GitHub Actions на push в `main`/`develop` строят Docker linux/amd64, отправляют image в Yandex Container Registry и развёртывают Serverless Container. Документация содержит staging/production domains, API Gateway, runtime variables, smoke checks, rollback и migration notes. Docker image использует Node 22, Yarn install, `next build`; при build сохраняется Google Fonts network fetch dependency. Ресурсы указаны как 1 core, 512 MB, concurrency 8; фактическое sufficiency без нагрузочных измерений неизвестно. В репозитории есть VM runbook, но актуальные production docs говорят, что migration на VM отменён; это потенциальный источник путаницы. Конфигурации JobPilot/VPN не изучались; прямое совместное размещение не рекомендовано без их инвентаризации.

## Передача разработчику

Сделать до handover: выбрать подписанную чистую ветку/commit; подтвердить полный DB schema upgrade на disposable PostgreSQL; сделать deterministic build с vendored/local fonts или контролируемым доступом к Google Fonts; проверить production/staging secrets в GitHub Environments с владельцем; задокументировать кто владеет Yandex folder, Gateway, container, registry, DNS, cert, Postbox, Hyvor, Yandex OAuth, GitHub org; собрать clean seed; описать backup/restore retention. Не передавать credentials из локальных файлов или доступ к существующим аккаунтам до юридического closing/rotations.

## Ограничения

Не подключались к remote, GitHub Actions runs, облаку, Postgres, staging/live endpoints или внешним API; не запускались миграции и deploy. Стоимость и availability не подтверждены напрямую.
