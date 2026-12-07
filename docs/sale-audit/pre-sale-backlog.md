# Backlog подготовки к продаже

Трудоёмкость — ориентировочные рабочие дни одного опытного специалиста, не включая время ожидания владельцев внешних аккаунтов, юристов и покупателя.

## P0 — блокеры демонстрации

| Задача и критерии приёмки | Приоритет | Оценка | Зависимости | Риски |
|---|---|---:|---|---|
| **Зафиксировать срез.** Определить принимаемый commit/ветку; убедиться, что intended незакоммиченные правки включены или исключены; сборка воспроизводима из чистого clone. | Demo может показывать не тот код, что описан. | 0.5–1 д. | Решение владельца о baseline; до исправлений только review. | Может выявить неготовые правки/конфликты. |
| **Согласовать PostgreSQL schema version.** Runtime latest version, migration filenames, DB status и features 0028 согласованы; disposable DB проходит полный migration/health flow без касания live DB. | Код нового admin feature использует 0028, required migration константа = 0027. | 0.5–1.5 д. | Выбранный release snapshot; тестовая disposable БД. | Несовпадение между ветками; production migration риск. |
| **Построить synthetic demo dataset.** 8–12 историй, 6–10 специалистов, несколько ролей/комментариев/report; нет настоящих PII; повторный reset работает. | Нет проверенного demo seed, локальная DB содержит неизвестные данные. | 1–2 д. | Согласованный сценарий и доменная модель. | Случайное копирование реальных записей; надо исключить. |
| **Изолировать demo environment.** Отдельная база/secret space; приложение не подключается к production/staging data; сетевые интеграции отключены/stub; read/write права зафиксированы. | Нет demo-specific boundary; staging может трогать реальные integrations. | 1–2 д. | Доступность существующей квоты/инфраструктуры. | Новая среда может потребовать расходов; не использовать shared DB. |
| **Убрать build-time font blocker.** Production build проходит в чистом окружении по документированной процедуре; имя/лицензия шрифта сохранены. | Текущая проверка оборвалась на сетевой загрузке Golos Text. | 0.5–1 д. | Network либо self-hosted approved font file. | Изменение визуального рендеринга/лицензии, нужен review. |
| **Прогнать короткий browser walkthrough.** Desktop/mobile 4 сценария работают: guest browse, user post/comment, specialist directory/application, admin moderation; записаны PASS/FAIL и screenshots. | Нет E2E/browser evidence. | 1–2 д. | Изолированный запуск и тестовые аккаунты. | Реальные формы могут отправить письма/изменить DB; только в изоляции. |

## P1 — коммерческая презентация

| Задача и критерии приёмки | Приоритет | Оценка | Зависимости | Риски |
|---|---|---:|---|---|
| **Собрать 3–5 минут buyer walkthrough.** Маршрут и narration показывают strongest flows без внешнего login/email. | Снижает трение первого знакомства. | 0.5–1 д. | P0 seed и smoke. | Демонстрация не должна обещать несуществующие функции. |
| **Подготовить визуальные материалы.** Скриншоты 1440px и 390px ключевых экранов с synthetic content; один architecture/data-flow рисунок. | Сразу делает широкий scope понятным без публичного сервиса. | 0.5–1 д. | P0 walkthrough. | Утечка PII на скриншотах. |
| **Краткий one-page product brief.** Подтверждённое описание, modules, integrations, limitations, commercial options; нет выдуманных метрик. | Разговор можно начать до деплоя. | 0.5 д. | Executive summary; owner review. | Слишком широкие claims. |
| **UX first-impression fix list.** Проверить empty/error/loading/mobile/zoom/keyboard у ключевых flows; закрыть только замечания, мешающие buyer demo. | Убирает видимые дефекты с минимальной стоимостью. | 1–2 д. | Browser smoke. | Не превращать в полный redesign. |
| **Dependency and asset inventory.** Автоматизированный SBOM/license summary и provenance для font, icons, avatar art, vendor code, legal copy. | Критичен для IP и оценки передачи. | 1–2 д. | Установленные инструменты/lockfile; правообладатели. | Некоторые asset origins могут остаться неизвестны. |

## P2 — подготовка к передаче покупателю

| Задача и критерии приёмки | Приоритет | Оценка | Зависимости | Риски |
|---|---|---:|---|---|
| **Deployment handover.** Схема компонентов, secret names/owner (без значений), DNS/cert/container/DB/CI transfer and rollback steps. | Передача без владельца текущей инфраструктуры невозможна. | 1–2 д. | Подтверждение облачных аккаунтов. | Открытие IAM/credentials — только через новый owner и rotations. |
| **Database runbook.** Data dictionary, schema migration order, SQLite→Postgres path, clean restore check, backup/retention. | Снижает risk schema/data transition. | 1–2 д. | Disposable PostgreSQL. | Ошибочная процедура может затронуть production — проверять только копию. |
| **Контракт/rights register.** Доказательства assignment на code/design/content, brand/domain ownership и service transferability. | Юридическая отчуждаемость пока не установлена. | 2–4 д. техсбор + внешняя юр. работа | Договоры/владельцы. | Не выдать юридическое заключение за технический аудит. |
| **Security handover review.** Authz matrix, session/OTP/cookie/CSRF/rich content review; список открытых рисков/acceptance. | Критично для передачи platform с account data. | 2–4 д. | Чистый code snapshot. | Не заменяет полноценный pentest. |
| **Clean package process.** Проверенный source archive из чистого clone без `.env`, `data/*.db`, keys, backups, `.next`, local artifacts. | Предотвращает accidental disclosure. | 0.5–1 д. | P0 baseline. | Проверить Git history и release artifacts также. |

## P3 — отложенные улучшения

| Задача | Почему отложить | Когда возвращаться |
|---|---|---|
| Multi-tenancy и white-label framework | Высокая стоимость без подтверждённого buyer use case. | Подписан pilot/LOI и target architecture известна. |
| Native apps, видео, платежи, booking | Новые продуктовые вертикали; не усиливают доказательства текущего актива. | Покупатель явно считает их частью стратегического спроса. |
| Полный redesign и расширение design system | Риск и срок выше, чем value для первой переговорной демонстрации. | Demo review выявила повторяющиеся friction points или rebrand scope. |
| Микросервисы/переезд облака/отдельный search cluster | Текущая монолитная модель подходит для пилота; performance недоказан как проблема. | Метрики нагрузки/integration показывают необходимость. |
| Публичный маркетинг и acquisition | Нет подтверждённых юнит-экономики и moderation capacity. | Есть бизнес-покупатель/коммерческая стратегия и legal sign-off. |
| Масштабная аналитика/Lighthouse/load test/security pentest | Ценность ниже до конкретного production buyer и traffic profile. | Due diligence, pilot deployment или security procurement требует. |

## Рекомендуемый минимальный путь

Сначала установить buyer interest без public deployment. Если встреча подтверждена — один инженерный спринт 3–5 дней: clean snapshot, согласовать migration version на test DB, synthetic seed, закрытая локальная демо и walkthrough. Только если есть следующий этап — отдельная публичная demo среда и права/лицензии. Не брать P2/P3 заранее.
