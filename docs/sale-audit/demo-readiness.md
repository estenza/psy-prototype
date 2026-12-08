# Готовность демонстрационной версии

## Вердикт

- **Приватный показ:** CONDITIONAL GO после локальной подготовки isolated synthetic build; для первой встречи безопаснее локальный walkthrough без общедоступной ссылки.
- **Публичная ссылка:** NO-GO в текущем состоянии.
- **Использовать live staging как demo:** не подтверждено и не рекомендуется без проверки DB/service isolation и полной конфигурации данных.

## Проверка готовности

| Требование | Наблюдение | Статус |
|---|---|---|
| Гостевой доступ | Публичный Host ограничен серверным GET/HEAD allowlist; проверены чтение ленты, публикации, профили, каталог и поиск. | Проверено локально |
| Демонстрационные аккаунты ролей | Seed создаёт synthetic accounts пользователя, специалиста, заявителя и модератора; private host требует ingress key плюс обычную аутентификацию/роль. | Проверено локально |
| Синтетические данные | Воспроизводимый reset seed создаёт 18 публикаций, 12 профилей специалистов и связанные synthetic social/moderation данные. | Проверено локально |
| Отдельная база данных | Изолированная `vnutri_demo` на тестовой PostgreSQL; runtime-role — владелец только этой БД, без SUPERUSER/CREATEDB/CREATEROLE. | Проверено локально |
| Ограничение демонстрационных прав | Публичные мутации и Server Actions блокируются сервером; private actions требуют отдельного host/header и session/role checks. | Проверено локально |
| Спам/abuse защита | Публичные записи закрыты; административные и авторизованные private действия не предназначены для открытой регистрации. Edge rate limits на реальном хосте пока не проверены. | Локальный gate проверен |
| Отключение платных операций | В продукте платежный flow не обнаружен; внешние auth/email/outbox вызовы отключены в demo mode. | Проверено по коду |
| Отключение реальных уведомлений | Email провайдеры заменены на локальный stub; OAuth и background outbox отключены. | Проверено локально |
| Защита PII | Seed содержит вымышленные профили и адреса `@vnutri.invalid`; не читает локальную SQLite и не содержит фото. | Проверено по seed |
| Восстановление/reset | Seed повторно очищает и восстанавливает только подтверждённую dedicated demo DB. | Проверено локально |
| Запрет индексации | Admin host имеет X-Robots-Tag согласно README; общая demo noindex/robots policy не найдена. | Не готово |
| HTTPS | Для live production/staging описаны сертификаты и HTTPS; отдельный demo host не выделен. | Требует выделенного deployment |
| Мониторинг доступности | Есть `/api/health`, workflow smoke checks и infra documentation; demo-specific alert/owner не подтверждены. | Частично готово |
| Production build | Production build собран без сетевой загрузки Google Fonts; шрифт включён локально. | Проверено |
| Текущая схема PostgreSQL | Runtime берёт последнюю миграцию из каталога; 0028 является последней. Полный каталог миграций применён на чистом PostgreSQL, health и DB identity проверены. | Проверено |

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
