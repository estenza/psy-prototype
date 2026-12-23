# Настройка изолированной демоверсии

## Важные ограничения

Этот набор готовит приватный локальный контур. Пример конфигурации — `infra/demo.env.example`. Это не разрешение на DNS/облачный deployment. Не копируйте production/staging `.env`, базы, account credentials или облачные секреты.

## Seed

1. Создать отдельную PostgreSQL database с именем, включающим `vnutri_demo`.
2. Применить схему штатно: `AUTH_DATABASE_URL=<demo-only-url> AUTH_DATABASE_SSL=false node scripts/migrate-auth-postgres.mjs`.
3. Создать dedicated database `vnutri_demo` и owner/runtime role `vnutri_demo_app` без SUPERUSER/CREATEDB/CREATEROLE. Указать фактический host и `inet_server_addr()::text` в DEMO_DATABASE_*; удалённая база требует проверяемого TLS.
4. Задать `DEMO_DATABASE_URL=<тот же demo URL>`, `DEMO_SEED_CONFIRM='RESET vnutri_demo'`, `DEMO_ACCOUNT_PASSWORD=<случайный пароль не короче 16 символов>`.
5. Проверить DB identity и привилегии read-only командой `yarn check:demo-db`.
6. Локально выполнить `node scripts/seed-demo.mjs`. Скрипт требует совпадения `AUTH_DATABASE_URL` и `DEMO_DATABASE_URL`, dedicated role/database/host и проверяет фактические database/user/server address и привилегии перед reset.
7. Скрипт целиком транзакционно очищает все таблицы текущей схемы, кроме `schema_migrations`, затем создаёт synthetic accounts/content. Повторный запуск возвращает те же сущности и счётчики; timestamps обновляются. Чистить можно только dedicated demo DB.

Скрипт локально принимает только localhost database. Для удалённой отдельной demo DB требуется явный `DEMO_SEED_ALLOW_REMOTE=true`; использовать это только после ручной проверки connection string/owner. Никогда не давать скрипту URL staging/production.

Все демонстрационные имена, email `@vnutri.invalid`, публикации, заявки, профили, комментарии и жалобы вымышлены. Фотографии и загружаемые материалы намеренно не добавляются. Runtime fail-closed сверяет URL, database name, host, user, фактический серверный address, owner и что DB role не superuser/createdb/createrole. В demo mode любая попытка использовать SQLite немедленно завершится ошибкой. Аккаунты имеют пароль из `DEMO_ACCOUNT_PASSWORD`; задавать его только в локальном/private environment manager, не в репозитории. Администратора дополнительно разрешить в `ADMIN_ALLOWED_EMAILS` и `AUTH_INITIAL_ADMIN_EMAILS`.

## Read-only public host

При `DEMO_MODE=true` gate принимает только точный `Host`. На `DEMO_PUBLIC_HOST` разрешены GET/HEAD; неизвестный/отсутствующий Host и все POST/PUT/PATCH/DELETE/OPTIONS возвращают 403. `X-Forwarded-Host` и cookies не участвуют. Для `DEMO_PRIVATE_HOST` и `ADMIN_APP_HOST` ingress обязан удалить клиентский `x-demo-private-access` и внедрить секрет `DEMO_PRIVATE_ACCESS_KEY` (не отдавать ключ браузеру). При отсутствующей/некорректной конфигурации gate закрывает запросы. Private API дополнительно проверяет существующие session/role/worker secrets. Ответы получают `X-Robots-Tag: noindex, nofollow, noarchive` и `Cache-Control: no-store`.

Публичный host не должен быть общей cookie domain с private host. Не задавать `SESSION_COOKIE_DOMAIN`. Для private host применяются существующие auth/admin role checks; перед открытием убедиться, что он не совпадает с публичным hostname и доступ admin ограничен allowlist + отдельным ADMIN_ACCESS_KEY.

## Внешние операции

- `DEMO_MODE=true` принудительно завершает `sendEmail()` статусом `skipped` до чтения конфигурации, SMTP, Telegram и записи email-event; переменные доставки не могут включить внешнюю отправку. OTP/reset code возвращается только как debug поле в private response, поскольку ingress gate не разрешает такой POST на public host.
- Yandex ID token exchange и HTTP endpoint фоновой обработки outbox явно отключены при `DEMO_MODE=true`.
- Для приватного OTP сценария допускается `EMAIL_DELIVERY_MODE=console`, `EMAIL_PROVIDER=console`: реального письма нет, в production-mode содержимое письма редактируется в логах, OTP возвращается только из private demo API response.
- Не задавать `YANDEX_CLIENT_ID`, SMTP, Postbox, Telegram, Hyvor или production cloud tokens.
- Не использовать `.env.local` проекта для демо; запускать с отдельным env file/secret scope.
- Не публиковать прямой app port. Ingress внедряет приватный ключ только по trusted private/admin vhost и удаляет клиентский заголовок; ключ хранится только в ingress secret store и server environment.

## Локальная проверка

Пример локальных переменных для запуска с seed DB и публичным Host `demo.localhost`:

```sh
AUTH_DATABASE_URL=postgresql://<local-user>@127.0.0.1:5432/vnutri_demo \
AUTH_DATABASE_SSL=false \
APP_ENV=staging \
DEMO_MODE=true \
DEMO_PUBLIC_HOST=demo.localhost \
DEMO_PRIVATE_HOST=private-demo.localhost \
DEMO_PRIVATE_ACCESS_KEY=<secret> \
DEMO_DATABASE_URL=<same-demo-url> \
DEMO_DATABASE_NAME=vnutri_demo \
DEMO_DATABASE_HOST=127.0.0.1 \
DEMO_DATABASE_SERVER_ADDRESS=127.0.0.1/32 \
DEMO_DATABASE_USER=<dedicated-demo-role> \
EMAIL_DELIVERY_MODE=console \
EMAIL_PROVIDER=console \
ADMIN_APP_HOST=private-admin-demo.localhost \
ADMIN_ALLOWED_EMAILS=demo.moderator@vnutri.invalid \
AUTH_INITIAL_ADMIN_EMAILS=demo.moderator@vnutri.invalid \
yarn start
```

В этих локальных примерах нужен доверенный local reverse proxy, который выставляет `Host` и приватный ключ на private/admin host. Не передавать приватный ключ из браузера напрямую приложению. Проверить тесты `demo-gate-invariants` и production HTTP smoke.

До публичного размещения отдельно нужны: HTTPS/DNS, отдельная demo DB, security review, smoke на 390/768/1440, защита от общего cookie domain, owner/monitoring и разрешение владельца инфраструктуры. Никаких таких сетевых изменений этот документ не выполняет.

## Публичные синтетические профили

Публичный host разрешает `GET` и `HEAD` для `/profile` и `/for-psychologists`. Эти страницы загружают только сидированные профили `demo.user1@vnutri.invalid` и `demo.specialist1@vnutri.invalid`; сессия из браузерных cookies на публичном host игнорируется. Раздел специалиста отображает профиль синтетического подтверждённого специалиста в режиме кабинета и не запускает форму подачи заявки.

Все остальные API для личного кабинета, заявок и администрирования остаются закрыты на публичном host. Любые публичные методы кроме `GET` и `HEAD`, включая Server Actions, блокируются на ingress/middleware. Клиентские auth-required действия показывают уведомление, что действие недоступно в демо. Контактные ссылки в синтетическом кабинете не открывают внешние сервисы.

При проверке запуска выполнить `yarn test:integration`, `yarn test:demo-http`, `yarn tsc --noEmit`, `yarn lint`, `yarn build`. HTTP gate тест требует отдельную синтетическую PostgreSQL, пароль synthetic demo account и private access key, задаваемые только в окружении тестового процесса.
