# План размещения buyer demo

## Рекомендация

Для короткой демонстрации использовать отдельный VPS FirstVDS, если read-only инвентаризация владельца подтвердит, что доступная машина изолирована и JobPilot/VPN не занимают её ресурсы. Не размещать buyer demo в общей БД или на общем hostname. До подтверждения инвентаризации план считать предварительным.

Целевая минимальная конфигурация для одного Next.js процесса, PostgreSQL и reverse proxy: 2 vCPU, 4 GB RAM, 40 GB NVMe. Держать отдельную ОС/VM, отдельную PostgreSQL database и роль, закрытый PostgreSQL порт, firewall, TLS reverse proxy, host-only cookies, лимиты CPU/RAM и ежедневный backup. Synthetic seed — единственное содержимое базы.

## Оценка расходов

Официальная новость FirstVDS для новых заказов с 1 декабря 2026 указывает минимальный готовый NVMe тариф «Старт» 839 ₽/мес, «Разгон» 1 449 ₽/мес, дополнительный NVMe 12 ₽/GB в месяц, backup storage 1,5 ₽/GB в месяц и администрирование 1 200 ₽/мес. Тариф «Старт» — только нижняя ценовая граница и не подтверждает требуемые 2 vCPU/4 GB. Для бюджета закладывать от 1 449 ₽/мес за VPS плюс backup storage; подтвердить конфигурацию/цену в личном кабинете до заказа. Не включены домен/TLS, администрирование, трафик сверх лимита и мониторинг.

Источник: [официальный прайс FirstVDS, изменения с 1 декабря 2026](https://firstvds.ru/blog/izmenenie-cen-na-virtualnye-servery-i-uslugi-1-dekabrya-2026-i-1-yanvarya-2027-goda).

## Изоляция и конфликты

- Сначала инвентаризировать действующий аккаунт FirstVDS и VM; доступ к панели и подтверждение владельца в этой проверке отсутствовали.
- Локальный список listening sockets показал сервисы на 5000 и 7000 и ряд loopback-портов; владельцы и назначения не установлены. Не использовать эти порты и не делать вывод, что это JobPilot или VPN.
- Read-only запросы YC CLI не завершились ответом в доступном окружении. Наличие/состояние Yandex Cloud ресурсов, квоты и точная стоимость buyer demo не подтверждены.
- `vnutri.live` через web-инструмент недоступен, локальный DNS-запрос запрещён sandbox; состояние DNS и ownership не подтверждены.
- Развернуть Next.js и PostgreSQL на одной малой VM допустимо только для ограниченной демонстрации при изоляции процесса/DB и резервных копиях. Не использовать production/staging credentials, storage или общие секреты.

## Шаги после GO

1. Подтвердить владельца и свободную изолированную VM FirstVDS или выбрать новый VPS.
2. Утвердить бюджет и разместить staging-only VM с SSH allowlist, firewall и обновлённой ОС.
3. Создать отдельную demo DB, ограниченную роль и отдельное хранилище секретов.
4. Выполнить штатные миграции и seed, проверить DB counts, внешние вызовы и server-side read-only gate.
5. Подключить отдельный demo hostname и TLS после отдельного согласования DNS.
6. Провести smoke/browser проверки 390/768/1440, подтвердить отсутствие доступа к production/staging, настроить backup/rollback и срок удаления среды.

До отдельного согласования не создаются платные ресурсы, не изменяется DNS и не выполняется deploy.

## Конфигурация и операции

Шаблоны находятся в `infra/demo/nginx/vnutri-demo.conf` и `infra/demo/systemd/vnutri-demo.service`. Это отдельный service, который слушает только `127.0.0.1:3210`; PostgreSQL остаётся локальной и содержит отдельные database/role. Systemd ограничивает процесс 1.5 GB RAM и 150% CPU, запрещает внешний IP egress и разрешает loopback для PostgreSQL/Nginx. Перед применением проверить совместимость systemd `IPAddressDeny` на выбранном дистрибутиве и свободное место/адресный план.

`/etc/vnutri-demo/app.env` принадлежит root, mode `0600`; в нём только demo DB URL/identity, `DEMO_PRIVATE_ACCESS_KEY`, точные три hostnames, email console/disabled и demo allowlist. Не использовать env-файлы production/staging. Публичный Nginx vhost удаляет приватный header; private/admin vhost удаляет клиентский header и подключает root-only include `/etc/nginx/snippets/vnutri-demo-private-key.conf`, который выставляет `proxy_set_header x-demo-private-access` из того же секрета. Ключ не передаётся в HTML/JS.

Развертывание/обновление после согласования:

1. Создать `/opt/vnutri-demo/releases/<commit>` из чистого git checkout, собрать образ/приложение с отдельным env; не копировать `.env.local`, `data/`, SQLite или `yc-sa-*` файлы.
2. Остановить `systemctl stop vnutri-demo`, сделать PostgreSQL backup и проверить свободное место.
3. Применить штатную миграцию к `vnutri_demo`, выполнить `yarn check:demo-db`, при необходимости остановить приложение и выполнить защищённый seed reset.
4. Переключить `/opt/vnutri-demo/current` на release, выполнить `systemctl start vnutri-demo`, затем `curl -fsS -H 'Host: <public-host>' http://127.0.0.1:3210/api/health` и HTTPS smoke с публичного/private/admin vhost.
5. Остановка: `systemctl stop vnutri-demo`. Обновление: повторить backup → release → migrate → switch → smoke; rollback к предыдущему release выполняется переключением symlink и рестартом. Если миграция несовместима, сначала восстановить backup в отдельную demo DB, затем переключать app; не делать downgrade in-place.

Логи идут в journald под `vnutri-demo`; не логировать приватный ключ, OTP, request body, email bodies или connection strings. В demo health endpoint не раскрывает внутреннюю ошибку DB. HTTP Nginx конфиг включает HTTPS redirect, HSTS, noindex, rate/connection limits, body limit, host allowlist и health endpoint приложения. Сертификат/DNS/сервис/БД не создавались.
