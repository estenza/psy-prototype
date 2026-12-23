# Runbook первого production-релиза «Внутри» на Beget

Цель: безопасная выкладка `https://vnutri.vadimzaripov.ru` на VPS Beget с PostgreSQL, systemd, Nginx и автоматическим деплоем через GitHub Actions.

## 1. GitHub Secrets и переменные окружения

В настройках репозитория GitHub (`Settings -> Secrets and variables -> Actions`, environment `production`) должны быть заданы:

- `BEGET_DEPLOY_KEY` — приватный SSH-ключ пользователя `vnutri-deploy` (ed25519).
- `BEGET_SSH_HOST_KEY` — строка публичного ключа хоста Beget для `known_hosts` (получается один раз с доверенного хоста: `ssh-keyscan -t ed25519 62.113.104.232`).

На сервере в `/etc/vnutri/app.env` (права `0640`, владелец `root:vnutri`):

- `NODE_ENV=production`
- `APP_ENV=production`
- `PORT=3210`
- `AUTH_STORAGE_DRIVER=postgres`
- `AUTH_DATABASE_URL=postgresql://vnutri_app:<app_password>@127.0.0.1:5432/vnutri`
- `AUTH_MIGRATION_DATABASE_URL=postgresql://vnutri_migrator:<migrator_password>@127.0.0.1:5432/vnutri`
- `AUTH_SESSION_SECRET=<random-64-hex>`
- `ADMIN_ACCESS_KEY=<random-strong-key>` (обязателен для входа в `/admin` и всех admin API)
- `DOMAIN_EVENTS_CRON_SECRET=<random-64-hex>`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (TLS/STARTTLS обязателен)
- `NEXT_PUBLIC_YANDEX_CLIENT_ID` (если включён Yandex OAuth)

## 2. Настройка deploy-доступа

1. Пользователь `vnutri` (без login shell) запускает приложение через systemd.
2. Пользователь `vnutri-deploy` имеет ограниченный SSH-доступ (forced-command на `/opt/vnutri/bin/deploy-release.sh` или sudoers только на него).
3. `deploy-release.sh` распаковывает архив от имени `vnutri` (`runuser -u vnutri -- tar ...`), переключает симлинк `/opt/vnutri/current`, перезапускает `systemctl restart vnutri`, проверяет `http://127.0.0.1:3210/api/health` и оставляет последние 5 релизов.

## 3. Проверка DNS и HTTPS

- A-запись `vnutri.vadimzaripov.ru` -> `62.113.104.232`.
- В Nginx:
  - `proxy_pass http://127.0.0.1:3210;`
  - `client_max_body_size 30m;` (согласовано с `SPECIALIST_APPLICATION_MAX_REQUEST_BYTES = 25MB`).
  - TLS-сертификат Let's Encrypt (`certbot --nginx -d vnutri.vadimzaripov.ru`).

## 4. Подготовка production-базы и резервной копии

1. Запустить `sudo bash scripts/server/setup-postgres.sh` (создаёт `vnutri_migrator` как владельца БД и `vnutri_app` только с DML-правами).
2. Настроить cron / systemd timer для `scripts/server/backup-postgres.sh` (ежедневный `pg_dump -Fc` + выгрузка в Object Storage).
3. Проверить восстановление на тестовой БД через `scripts/server/test-restore-postgres.sh`.

## 5. Безопасный порядок применения миграций

В production авто-миграции отключены. Перед первым запуском (и при изменении схемы):

```bash
set -a; source /etc/vnutri/app.env; set +a
AUTH_DATABASE_URL="$AUTH_MIGRATION_DATABASE_URL" node scripts/migrate-auth-postgres.mjs
```

## 6. Настройка почты, административного доступа и уведомлений

1. Почта: указать SMTP-реквизиты с TLS/STARTTLS в `/etc/vnutri/app.env`.
2. Админ-доступ: задать `ADMIN_ACCESS_KEY` в `/etc/vnutri/app.env`.
3. Очередь уведомлений: настроить systemd timer или cron (каждую минуту) для `scripts/server/process-domain-events.sh`.

## 7. Порядок merge и автоматического деплоя

1. Убедиться, что все проверки PR #5 в GitHub Actions зелёные.
2. Выполнить merge PR #5 в `main`.
3. GitHub Actions автоматически соберёт standalone-архив с `.release-commit`, загрузит его на Beget, перезапустит сервис и проверит `https://vnutri.vadimzaripov.ru/api/health` (включая совпадение `health.commit` с `GITHUB_SHA`).

## 8. Проверки после выкладки

- `curl -fsS https://vnutri.vadimzaripov.ru/api/health` возвращает `status: "ok"`, `db: "ok"`, `appEnv: "production"`, актуальный `commit`.
- Регистрация / вход по OTP, создание публикации, комментария, подача и модерация заявки специалиста в `/admin`.

## 9. Порядок восстановления при ошибке

- **Автоматически**: при падении локального healthcheck (`deploy-release.sh`) или внешнего HTTPS-healthcheck (`.github/workflows/deploy-production.yml`, шаг `if: failure()`) вызывается `rollback`, возвращающий симлинк `/opt/vnutri/current` на предыдущий релиз.
- **Вручную**: `sudo bash /opt/vnutri/current/scripts/server/rollback-to-commit.sh <40-char-sha>`.
