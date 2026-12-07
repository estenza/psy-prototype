# Готовность демонстрационной версии

## Вердикт

- **Приватный показ:** CONDITIONAL GO после локальной подготовки isolated synthetic build; для первой встречи безопаснее локальный walkthrough без общедоступной ссылки.
- **Публичная ссылка:** NO-GO в текущем состоянии.
- **Использовать live staging как demo:** не подтверждено и не рекомендуется без проверки DB/service isolation и полной конфигурации данных.

## Проверка готовности

| Требование | Наблюдение | Статус |
|---|---|---|
| Гостевой доступ | Часть публичных pages выглядит гостевой; полный endpoint/access matrix не проверен. | Частично подтверждено |
| Демонстрационные аккаунты ролей | Не обнаружены в docs/seed. | Не готово |
| Синтетические данные | Есть directory `features/feed/mocks`, но воспроизводимый fixture package и команда reset не найдены. Локальная DB не исследовалась. | Не готово |
| Отдельная база данных | Staging имеет отдельный runtime URL по документации, но точное фактическое состояние secret/DB не проверялось; demo БД не выделена. | Не подтверждено |
| Ограничение демонстрационных прав | Admin permissions и обычные роли существуют, специального immutable demo mode не найдено. | Не готово |
| Спам/abuse защита | Есть локальные auth/admin rate limits, но публичный demo anti-spam/registration guard не обнаружен; in-memory limits не шарятся между инстансами. | Не готово |
| Отключение платных операций | В явных payment routes/flows инвентаризации нет. С внешними интеграциями возможны письма и API mutation. | Требует audit/config |
| Отключение реальных уведомлений | Email/Telegram/Postbox integration поддерживаются env; демо-specific kill switch не подтверждён. | Не готово |
| Защита PII | Безопасный синтетический seed не готов; локальная DB 29,5 МБ, содержимое не проверялось. | Blocker |
| Восстановление/reset | Backup/restore runbooks существуют для прежнего VM/Postgres track, но demo DB reset/seed automation нет. | Не готово |
| Запрет индексации | Admin host имеет X-Robots-Tag согласно README; общая demo noindex/robots policy не найдена. | Не готово |
| HTTPS | Для live production/staging описаны сертификаты и HTTPS; отдельный demo host не выделен. | Требует выделенного deployment |
| Мониторинг доступности | Есть `/api/health`, workflow smoke checks и infra documentation; demo-specific alert/owner не подтверждены. | Частично готово |
| Production build | Сборка не завершилась из-за отсутствующей сети до Google Fonts. | Не подтверждено |
| Текущая схема PostgreSQL | В незакоммиченном коде migration 0028, но required migration константа остаётся 0027. | Blocker |

## Предлагаемая безопасная конфигурация

- Отдельный environment/контейнер и отдельная база (не production/staging DB), с отдельными credentials и минимальными правами.
- Seed с синтетическими профилями и контентом без копирования реальных имен, текстов, фотографий или email.
- Включить гостевое чтение; закрыть signup либо использовать выдаваемые временные accounts; для demo accounts запретить изменение email/password, удаление пользователей, upload, создание публичного контента и admin actions.
- Stub/no-op email/SMS/Telegram/Hyvor calls; закрыть outgoing network где возможно, оставить только необходимые assets.
- Добавить abuse throttling на edge/хранилище, rate limit/IP, reset через seed restore, ограниченный срок доступа.
- HTTP headers: HTTPS, noindex/no-follow для всех маршрутов и `X-Robots-Tag`, безопасные CSP/security headers, отдельное название demo host.
- Запись ошибок/uptime без body, auth token или персональных значений; owner и процедура остановки.

## Инфраструктурные параметры

Исходная production/staging конфигурация в workflow — Yandex Serverless Container: 1 vCPU, 512 MB RAM, concurrency 8, max execution 30s; Docker Node 22. Это baseline, не доказанная достаточность или ценовая смета. Для demo с 1–3 одновременными buyer sessions разумная стартовая цель — те же 1 vCPU/512 MB (при условии достаточного memory headroom); диск приложения мал, основной объем будет БД/логи/assets. Объектное хранилище для upload не подтверждено.

Публичный домен/DNS/TLS и Managed PostgreSQL являются отдельными ресурсами. Невозможно достоверно назвать ежемесячную стоимость без тарифной конфигурации, региона, storage/backup/egress, DB tier и существующих quota. В текущем аудите облачные цены и ресурсы не проверялись. Наиболее дешёвая первая демонстрация — локальный приватный запуск. Использование существующей облачной инфраструктуры может не создавать новые ресурсы лишь если есть подходящая квота, отдельная БД и разрешение на выделение; ни одно из этого не подтверждено.

## JobPilot, VPN и иные сервисы

Не изучались host machine ports/processes, проекты JobPilot/VPN, их базы и ресурсы; никаких ресурсов не создавалось. Не размещать Внутри на общем порту или в общей БД. Для публичного demo необходимы отдельные project/environment, database name/credentials, container/service account, secrets namespace и resource limits. Текущие Yandex docs показывают отдельные staging/production контейнеры, но не отдельную buyer demo среду.

## Минимальный пакет перед публичным URL

1. Синтетический seed и отсутствие production/user data.
2. Clean commit; runtime/migrations на одной версии и успешный PostgreSQL migration check на отдельной БД.
3. Успешный production build и browser smoke на desktop/mobile.
4. Отключённые outbound email/Telegram/Hyvor и public registration mutations или безопасные ограничения.
5. HTTPS/noindex/abuse limits/reset/monitoring.
6. Проверка owner/stop procedure и краткое предупреждение о demo данных.
