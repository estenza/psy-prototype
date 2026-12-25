# Runbook production-запуска «Внутри» на Beget

## Секреты и переменные

GitHub environment `production` использует `BEGET_DEPLOY_KEY` и `BEGET_SSH_HOST_KEY`. SSH доступен на порту `2222`, поэтому workflow подключается с `ssh -p 2222`, а `BEGET_SSH_HOST_KEY` должен содержать запись для `[62.113.104.232]:2222`. Не принимайте результат `ssh-keyscan` за проверку подлинности. Получите ожидаемый Ed25519 fingerprint у поддержки Beget или из панели управления по независимому защищённому каналу. Сохраните candidate key через `ssh-keyscan -p 2222 -t ed25519 62.113.104.232 > /tmp/beget-known-hosts`, проверьте `ssh-keygen -lf /tmp/beget-known-hosts` и сравните fingerprint с независимым значением Beget. В GitHub сохраняйте строку из файла только после совпадения.

В `/etc/vnutri/app.env` хранятся только runtime-переменные приложения. Создайте файл с правами `root:vnutri`, `0640`. Production использует ящик `noreply@vadimzaripov.ru` через SMTP Beget и настройки `EMAIL_DELIVERY_MODE=real`, `EMAIL_PROVIDER=smtp`, `EMAIL_FROM=noreply@vadimzaripov.ru`, `AUTH_SMTP_HOST=smtp.beget.com`, `AUTH_SMTP_PORT=465`, `AUTH_SMTP_SECURE=true`, `AUTH_SMTP_USERNAME`, `AUTH_SMTP_PASSWORD` и `AUTH_SMTP_HELO_HOST`. SMTP AUTH без TLS или STARTTLS приложением отклоняется. Реквизиты SMTP храните только в `app.env`. Подробный порядок ввода пароля и проверки отправки описан в [настройке SMTP](email-smtp-setup.md).

Создайте `/etc/vnutri/migration.env` отдельно от runtime-файла, владелец `root:root`, права `0600`. Он содержит только `AUTH_MIGRATION_DATABASE_URL` для роли `vnutri_migrator`. `vnutri.service` этот файл не загружает.

Для rate limiting применяется таблица `auth_rate_limits` из миграции `0029_auth_rate_limits`. При обновлении сначала сделайте резервную копию и выполните миграции из текущего релиза миграторной учётной записью:

```bash
set -a
source /etc/vnutri/app.env
source /etc/vnutri/migration.env
set +a
node /opt/vnutri/current/scripts/migrate-auth-postgres.mjs
```

Workflow включает `database/migrations` и CLI миграций в релизный архив, поскольку они не гарантируются содержимым Next standalone.

## PostgreSQL и права ролей

Для новой или уже существующей БД запустите `sudo bash /opt/vnutri/current/scripts/server/setup-postgres.sh`. Скрипт создаёт роли, передаёт мигратору владение БД и существующими объектами, затем выдаёт runtime-роли `vnutri_app` только DML и `USAGE` на sequences. Данные не удаляются. После настройки проверьте фактические права обеих ролей на временной БД до запуска на production.

## Административный доступ

Админ-консоль работает в том же экземпляре приложения, отдельный сайт или сервис не создаётся. В `/etc/vnutri/app.env` задайте `ADMIN_APP_HOST=vnutri.vadimzaripov.ru`, `ADMIN_APP_URL=https://vnutri.vadimzaripov.ru`, `ADMIN_ALLOWED_EMAILS=<email владельца>` и `ADMIN_ACCESS_KEY=<случайный длинный секрет>`. Домен для консоли совпадает с текущим публичным доменом. При необходимости нескольких владельцев перечислите их email через запятую.

Для первоначального владельца сначала создайте обычный аккаунт и подтвердите email. Затем единожды назначьте ему модераторскую роль через локальный PostgreSQL от имени уполномоченного администратора:

```bash
set -a; source /etc/vnutri/app.env; set +a
psql "$AUTH_DATABASE_URL" -v owner_email='owner@example.com' <<'SQL'
UPDATE users SET is_moderator = TRUE WHERE lower(email) = lower(:'owner_email');
SQL
```

Проверьте, что обновлена ровно одна запись и адрес входит в `ADMIN_ALLOWED_EMAILS`. После этого доступ требует одновременно действующую сессию, роль модератора, allowlist email, правильный console host и `ADMIN_ACCESS_KEY`. Не выдавайте эти реквизиты в GitHub, кроме SSH deploy key.

## Yandex ID

Yandex ID отключён (`YANDEX_OAUTH_ENABLED=false`). Production не требует Yandex Cloud, OAuth-реквизитов или ресурсов Yandex Cloud.

## Релизы, откат и уведомления

Bootstrap устанавливает `vnutri.service`, а также `vnutri-domain-events.service` и включённый `vnutri-domain-events.timer`. Таймер вызывает `/api/domain-events/process` каждую минуту. Его секрет — `DOMAIN_EVENTS_WORKER_SECRET` из `app.env`, тот же идентификатор использует API. Также допустим `CRON_SECRET` как fallback.

Nginx проксирует запросы к `127.0.0.1:3210`; `client_max_body_size 30m` согласован с лимитом API заявки 25 MiB. Сборка релиза выполняется без подключения к рабочей базе.

После успешного локального health check deploy script сохраняет точную предыдущую ссылку в `/opt/vnutri/previous-release`. Workflow отправляет команду rollback только если команда deploy завершилась успешно, а внешний health check завершился ошибкой. Откат однократный, повторная команда без сохранённой цели завершается без изменения текущего релиза. При первом деплое цели для rollback нет.

## Локальный backup и проверка восстановления

### Наполнение для портфолио

Утверждённый набор хранится в `content/portfolio-demo-content.json`. Команда `node scripts/seed-portfolio-content.mjs list` показывает записи и их идентификаторы без подключения к БД.

Перед запуском проверьте, что `AUTH_DATABASE_URL` в runtime окружении указывает на `vnutri`. На VPS запустите `sudo systemctl start vnutri-postgres-backup.service` и проверьте, что служба завершилась успешно и создала новый архив. После отдельного подтверждения владельца запустите `node scripts/seed-portfolio-content.mjs apply` с этим окружением. Для запуска нужны скрипт, JSON по указанному пути и зависимость `pg`.

Повторный `apply` пропускает существующие записи и восстанавливает недостающие. Целиком операция проходит в одной транзакции. Скрипт использует таблицы приложения и обновляет счётчики комментариев по правилам ленты. Начальное наполнение не создаёт уведомления о публикациях и ответах.

Команда `node scripts/seed-portfolio-content.mjs remove demo-comment-04` удаляет одну запись. Для нескольких записей перечислите их идентификаторы. `remove --all` выбирает весь набор. Если у выбранной записи есть публикация или комментарий вне списка удаления, операция отменяется. Связанные служебные записи, например реакции на удаляемый комментарий, обрабатываются штатными правилами внешних ключей PostgreSQL.

Создайте `/etc/vnutri/backup.env` с владельцем `root:vnutri`, mode `0640`, по [backup.env.example](../infra/vm/backup.env.example). Для локальных ежедневных копий S3-реквизиты не нужны. Скрипт `backup-postgres.sh` создаёт и проверяет custom dump, оставляет последние семь копий в `/var/backups/vnutri/postgres`, затем опционально выгружает его в S3-совместимое хранилище, только если заданы все необходимые реквизиты. Сбой внешней выгрузки не удаляет успешную локальную копию. Скрипт `test-restore-postgres.sh` еженедельно восстанавливает последнюю локальную копию во временную БД с суффиксом `_restore_test`, проверяет архив, а если схема уже мигрирована — основные таблицы, затем удаляет тестовую БД. Он не подключается к S3.

Установите проверенные backup-скрипты в постоянный операционный каталог и включите unit-файлы:

```bash
sudo install -d -o root -g root -m 0755 /opt/vnutri/ops
sudo install -o root -g root -m 0755 scripts/server/backup-postgres.sh /opt/vnutri/ops/backup-postgres.sh
sudo install -o root -g root -m 0755 scripts/server/test-restore-postgres.sh /opt/vnutri/ops/test-restore-postgres.sh
sudo install -o root -g root -m 0644 infra/vm/systemd/vnutri-postgres-backup.service /etc/systemd/system/
sudo install -o root -g root -m 0644 infra/vm/systemd/vnutri-postgres-backup.timer /etc/systemd/system/
sudo install -o root -g root -m 0644 infra/vm/systemd/vnutri-restore-check.service /etc/systemd/system/
sudo install -o root -g root -m 0644 infra/vm/systemd/vnutri-restore-check.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now vnutri-postgres-backup.timer vnutri-restore-check.timer
```

В панели Beget откройте VPS и раздел `Backup`/`Резервные копии`. Убедитесь, что для текущего VPS отображаются автоматические копии, проверьте дату самой свежей копии и условия хранения в панели. Это отдельная копия всего VPS, а локальные PostgreSQL dumps остаются дополнительной ежедневной точкой восстановления. Если позже будет настроено защищённое внешнее S3-совместимое хранилище, заполните необязательные поля `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `S3_ENDPOINT_URL` и `VNUTRI_BACKUP_BUCKET` в `backup.env`. До этого отсутствие внешнего хранилища не влияет на ежедневные локальные копии и проверку восстановления.

Unit-файлы используют постоянный каталог `/opt/vnutri/ops`, поэтому backup и restore-check можно включить до первого app-релиза. Restore-check допускает только имя БД с суффиксом `_restore_test` и сравнивает его со всеми настроенными production DB names до любых drop/create действий. Архив помещается в `/var/tmp` с владельцем `postgres` и mode `0600`.

Проверки состояния:

```bash
systemctl status vnutri.service vnutri-domain-events.timer vnutri-postgres-backup.timer vnutri-restore-check.timer
systemctl list-timers 'vnutri-*'
journalctl -u vnutri.service -n 100 --no-pager
curl -fsS http://127.0.0.1:3210/api/health
```
