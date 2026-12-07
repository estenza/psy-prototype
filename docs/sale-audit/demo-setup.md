# Настройка изолированной демоверсии

## Важные ограничения

Этот набор готовит приватный локальный контур. Пример конфигурации — `infra/demo.env.example`. Это не разрешение на DNS/облачный deployment. Не копируйте production/staging `.env`, базы, account credentials или облачные секреты.

## Seed

1. Создать отдельную PostgreSQL database с именем, включающим `vnutri_demo`.
2. Применить схему штатно: `AUTH_DATABASE_URL=<demo-only-url> AUTH_DATABASE_SSL=false node scripts/migrate-auth-postgres.mjs`.
3. Задать в окружении `DEMO_DATABASE_URL=<тот же demo URL>`, `DEMO_SEED_CONFIRM='RESET vnutri_demo'`, `DEMO_ACCOUNT_PASSWORD=<случайный пароль не короче 16 символов>`.
4. Локально выполнить `node scripts/seed-demo.mjs`. Скрипт откажется работать, если имя базы не содержит `vnutri_demo`, имя подключённой БД не совпадает с URL или URL равен `AUTH_DATABASE_URL`.
5. Скрипт целиком транзакционно очищает все таблицы текущей схемы, кроме `schema_migrations`, затем создаёт synthetic accounts/content. Повторный запуск возвращает идентичное содержимое и счётчики; created-at сдвинется к текущему времени. Чистить можно только dedicated demo DB.

Скрипт локально принимает только localhost database. Для удалённой отдельной demo DB требуется явный `DEMO_SEED_ALLOW_REMOTE=true`; использовать это только после ручной проверки connection string/owner. Никогда не давать скрипту URL staging/production.

Все демонстрационные имена, email `@vnutri.invalid`, публикации, заявки, профили, комментарии и жалобы вымышлены. Фотографии и загружаемые материалы намеренно не добавляются. Аккаунты имеют пароль из `DEMO_ACCOUNT_PASSWORD`; задавать его только в локальном/private environment manager, не в репозитории. Администратора дополнительно разрешить в `ADMIN_ALLOWED_EMAILS` и `AUTH_INITIAL_ADMIN_EMAILS`.

## Read-only public host

`DEMO_PUBLIC_HOST` — адрес публичного read-only контура. При `DEMO_MODE=true` все hostnames по умолчанию блокируют POST/PUT/PATCH/DELETE; только отдельный `DEMO_PRIVATE_HOST` и `ADMIN_APP_HOST` проходят к существующей серверной авторизации. Поэтому на public host разрешены GET/HEAD, а все мутации возвращают 403 на серверном proxy-слое. Ответы добавляют `X-Robots-Tag: noindex, nofollow, noarchive` и `Cache-Control: no-store`. `DEMO_MODE=true` дополнительно отключает запись поисковых запросов в `search_events`.

Публичный host не должен быть общей cookie domain с private host. Не задавать `SESSION_COOKIE_DOMAIN`. Для private host применяются существующие auth/admin role checks; перед открытием убедиться, что он не совпадает с публичным hostname и доступ admin ограничен allowlist + отдельным ADMIN_ACCESS_KEY.

## Внешние операции

- `EMAIL_DELIVERY_MODE=disabled`, `EMAIL_PROVIDER=disabled` — письма пропускаются и пишется только локальная запись о skipped-событии.
- Для приватного OTP сценария допускается `EMAIL_DELIVERY_MODE=console`, `EMAIL_PROVIDER=console`: реального письма нет, в production-mode контент письма редактируется в логах, а OTP возвращается только из private demo API response при `DEMO_MODE=true`. На публичном hostname все POST/PUT/PATCH/DELETE заблокированы proxy.
- Не задавать `YANDEX_CLIENT_ID`, SMTP, Postbox, Telegram, Hyvor или production cloud tokens.
- Не использовать `.env.local` проекта для демо; запускать с отдельным env file/secret scope.
- Read-only gate не защищает от уже существующего browser session cookie, если пользователь сам его перенесёт. Демо запускается в чистом browser profile; public (`DEMO_PUBLIC_HOST`), private (`DEMO_PRIVATE_HOST`) и admin (`ADMIN_APP_HOST`) hosts должны быть разными и использовать host-only cookies.

## Локальная проверка

Пример локальных переменных для запуска с seed DB и публичным Host `demo.localhost`:

```sh
AUTH_DATABASE_URL=postgresql://<local-user>@127.0.0.1:5432/vnutri_demo \
AUTH_DATABASE_SSL=false \
APP_ENV=staging \
DEMO_MODE=true \
DEMO_PUBLIC_HOST=demo.localhost \
DEMO_PRIVATE_HOST=private-demo.localhost \
EMAIL_DELIVERY_MODE=console \
EMAIL_PROVIDER=console \
ADMIN_APP_HOST=private-admin-demo.localhost \
ADMIN_ALLOWED_EMAILS=demo.moderator@vnutri.invalid \
AUTH_INITIAL_ADMIN_EMAILS=demo.moderator@vnutri.invalid \
yarn start
```

Запросы к `http://127.0.0.1:3000` нужно отправлять с `Host: demo.localhost`. Проверить GET страницы и API, затем POST и PATCH/DELETE должны получить 403; просмотр ленты/поиск/специалисты не должны изменять бизнес-таблицы. Убедиться, что любой незаданный Host также получает 403 на мутациях. Admin smoke запускается отдельно с `Host: private-admin-demo.localhost` и синтетическим moderator account; private user smoke — с `Host: private-demo.localhost`.

До публичного размещения отдельно нужны: HTTPS/DNS, отдельная demo DB, security review, smoke на 390/768/1440, защита от общего cookie domain, owner/monitoring и разрешение владельца инфраструктуры. Никаких таких сетевых изменений этот документ не выполняет.
