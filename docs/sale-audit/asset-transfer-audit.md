# Аудит отчуждаемости и передаваемости активов

## Предварительный вывод

Исходный код и схема данных могут быть предметом передачи/лицензии, но готовность к безусловной передаче сейчас **условная**. Не подтверждены чистый release commit, chain of title всех ресурсов и контента, ownership облачных и доменных аккаунтов, статус секретов Git history и перечень пользовательских данных. Содержимое `data/app.db` не проверялось и не должно входить в пакет передачи или демо по умолчанию.

## Матрица активов

| Актив | Наблюдение | Проверка перед сделкой |
|---|---|---|
| Код приложения | Частный репозиторий; папки feature и миграции находятся в Git. В текущей рабочей копии десятки изменений некоммитнуты. | Зафиксировать точный commit, проверить авторство/договоры с разработчиками, внести изменения только после принятого review, сохранить tag/source archive. |
| Третьесторонние зависимости | `package.json`/`yarn.lock` перечисляют Next, React, HeroUI, Tiptap, React Aria, libphonenumber-js, emoji-mart и др. | Генерировать SBOM и автоматический license report по resolved dependency tree; отдельно проверить copyleft, notice obligations, коммерческие ограничения и nested dependencies. В ходе аудита этот анализ не выполнялся. |
| Vendored emoji-mart | `src/vendor/emoji-mart` содержит локальный код/README со ссылкой на upstream. | Сверить точный upstream commit, license и условия изменения/notice; установить историю копирования. |
| Шрифт Golos Text | `next/font/google` импортируется в `src/app/layout.tsx`; build пытается скачать Google Fonts во время компиляции. | Проверить лицензию/условия распространения, как шрифт запечён в образ и может ли покупатель self-host; устранить зависимость от сетевого скачивания контролируемым способом до передачи. |
| Иконки и визуальные ассеты | SVG avatar-assets в `public/avatar-assets`; иконки частично inline/vendor. Файловых LICENSE/NOTICE/COPYING в корне не найдено. | Установить автора и права на каждую оригинальную иллюстрацию/иконку, проверить сторонние наборы. Само отсутствие license file не доказывает отсутствие права, но требует подтверждающих документов. |
| Контент в БД | Локальная `data/app.db` размером ~29,5 МБ; происхождение и персональные данные не проверялись. В репозитории есть `features/feed/mocks`. | Не раскрывая содержимое, владелец должен классифицировать данные; проверить consent/контракты и удалить/анонимизировать всё, что не передаётся по отдельному законному основанию. Для демо использовать synthetic seed. |
| Юридические тексты | Есть terms/privacy/personal-data/cookies/community guidelines в коде. | Проверить авторство, актуальность и передачу прав; юрист должен адаптировать к новому оператору/обработчику данных и бизнес-модели. |
| Домены и TLS | Документы указывают `vnutri.live`, `staging.vnutri.live`, сертификаты и Yandex DNS/Gateway. | Подтвердить регистратора, legal holder, renewal/transfer, подтверждённый certificate account, DNS record inventory. Не считать, что упоминание в docs даёт право передачи. |
| Облако/CI | Yandex Cloud container, registry, API Gateway и GitHub workflows. Yandex service account и secrets — внешние управляемые объекты. | Передавать ownership через новый service account и ротацию secrets по cutover; не передавать JSON credentials из локальных файлов. Утвердить права/оплату/квоты и migration window. |
| Email и комментарии | Postbox/SMTP/Telegram/Yandex OAuth/Hyvor настройки возможны через env secrets. | Каждый аккаунт/service contract проверяется и переносится отдельно. Удалить прежние API keys и проверить отдельный tenant/site; webhook Postbox delivery/bounce не подключён по docs. |
| База и backup | SQLite + managed PostgreSQL схемы; миграции и отдельные auth migration scripts. | Проверить полный migration path на копии, определить data owner/processor, подписать export format и порядок удаления исходных копий. |
| Торговое имя/бренд | Имя «Внутри», домен/wordmark в UI и материалы. | Поиск товарных знаков и подтверждение владения доменом/логотипом; отчуждение бренда включать отдельным приложением к сделке. |

## Секреты и приватные данные

В корне есть ignored `.env.local`, локальный database file и JSON service-account-подобный файл `yc-sa-staging-secure.json`. Их значения в отчёт не включались. Даже если файлы не tracked, нужно проверить `git log --all --objects`, историю веток и GitHub artifacts на случай прошлой публикации. Если ключ попадал в историю/логи, считать его скомпрометированным и ротировать. Передаваемый пакет следует собирать из чистого clone, а не копировать рабочую директорию.

## Рекомендуемый пакет сделки

1. Immutable source snapshot и commit hash; build/deploy instructions на чистой машине.
2. SBOM + license obligations и таблица provenance оригинальных активов.
3. Перечень внешних сервисов, текущего owner, контрактных условий и метода смены владельца.
4. Схема БД, migrations, data dictionary и согласованный export, если передача данных законна.
5. Исключение из source package для `.env*`, `data/*.db`, cloud credentials, backup dumps, personal data и build artifacts.
6. DNS/domain transfer plan, CI/CD ownership transfer, rotation and rollback window.
7. Отдельные документы assignment/license IP и прав на бренд, content, designs; критерии приёмки и срок поддержки.

## Вывод по вариантам

- **Продажа всего кода:** возможна после due diligence; не означает автоматическую передачу пользовательских данных, домена или облака.
- **Лицензирование модулей:** возможно после модульного scope и стороннего license review; vendored code и дизайн-ресурсы — отдельная проверка.
- **Адаптация под покупателя:** наиболее простой технический путь; внешний auth/database/integrations ownership потребуется сменить.
- **Передача платформы с данными:** не рекомендовать до отдельной privacy/contract review; данные пользователей не включать в демонстрацию и сделку по умолчанию.
