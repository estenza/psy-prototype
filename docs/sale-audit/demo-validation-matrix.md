# Проверочная матрица коммерческой демоверсии

Проверки выполнены в изолированной копии production build и отдельной PostgreSQL `vnutri_demo`. Секреты и `.env.local` из рабочего проекта не копировались. Тестовые пользователи, публикации, заявки, комментарии и жалобы синтетические.

## Пройдено

- `yarn build --webpack` — production build успешно завершён, сгенерировано 70 страниц. Google Fonts не загружаются из сети: Golos Text подключён локально.
- `yarn tsc --noEmit --incremental false` — успешно.
- `yarn lint` — успешно, включая проверки иконок и чётных пикселей.
- `yarn test:integration` — 25/25 тестов.
- `yarn check:demo-db` — выделенная БД, владелец/runtime-role `vnutri_demo_app`, права SUPERUSER/CREATEDB/CREATEROLE отсутствуют.
- Полный набор миграций с 0001 по `0028_admin_content_section_views` применён на заново инициализированном PostgreSQL-кластере. Проверка подтвердила 0028 последней миграцией, владельца DB и отсутствие расширенных прав.
- Synthetic seed: 18 публикаций (17 в ленте + один пример модерации), 12 специалистов, synthetic accounts пользователя/заявителей/модератора, 30 комментариев, 4 заявки, 4 жалобы. Reset запускается транзакционно и требует точного подтверждения имени demo DB.
- `tests/demo/http-gate.mjs` против production-сервера — PASS: public/private/unknown/absent hosts, приватный ключ, вход синтетическим пользователем, проверка блокировки публичной POST/PUT/PATCH/DELETE и Server Actions. Число публикаций, комментариев и реакций не изменилось.
- В браузере проверены главная, каталог, детали публикации, профиль специалиста, поиск и темы на 390/768/1440 px; private редактор, подача заявки и действия модератора проверены в изолированном production окружении. Для admin таблиц исправлена вложенная структура кнопок, profile-ссылки ведут на public host.
- Подготовлены desktop/tablet/mobile screenshots в `docs/sale-audit/screenshots/`.
- Email доставки, Yandex OAuth token exchange/config, background outbox и view tracking отключены в demo mode.

## Не пройдено / ограничения

- Открытая публичная среда не развёрнута. Domain/DNS/TLS, Yandex Cloud inventory и FirstVDS inventory не удалось подтвердить read-only средствами текущего окружения; совместимость ресурсов с JobPilot/VPN неизвестна.
- Nginx/systemd templates подготовлены, но не применялись на целевой машине; нужны проверка владельца инфраструктуры, TLS, firewall, egress, backup и бюджета.
- Реальную доступность публичного URL, edge abuse limits, мониторинг/дежурство и rollback на целевой VM нельзя подтвердить без deployment.
- Production build выдаёт предупреждение Node о SQLite experimental module при генерации страниц; demo runtime требует PostgreSQL identity и откажется от SQLite fallback. Build успешен.
- Коммиты будут указаны в итоговом статусе после фиксации.

## Решение

- **Локальный приватный walkthrough:** GO.
- **Публичная демонстрация через URL:** NO-GO до отдельного инфраструктурного аудита/выделения ресурсов, DNS/TLS, применения конфигурации и повторного smoke на целевом хосте.
- **Production/staging данные и секреты:** не подключались и для demo запрещены runtime identity guard.
