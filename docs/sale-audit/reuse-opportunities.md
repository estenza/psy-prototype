# Возможности повторного использования

## Уровни reuse

| Уровень | Что переиспользовать | Оценка | Что потребуется |
|---|---|---|---|
| Переиспользовать как психологический community продукт | Feed, topics, profiles, comments, specialist directory, moderation | Наиболее готовый путь | Проверить текущий flow, data seed, integrations и ownership. |
| Встроить в существующую психологическую платформу | Каталог специалистов, intake/review, тематические профили, отдельные community surfaces | Реалистично как выделенный pilot | Adapter/API contract, SSO/user mapping, buyer design tokens, content/data consent, media storage. |
| Лицензировать admin/moderation | reports, admin workspaces, block/ban, review queues | Перспективно по модулю | Извлечь auth/permissions, задокументировать schema/contracts, tenant isolation и audit policy. |
| Универсальный expert community engine | post/comment/search/profile/follow/notification modules | Возможен, но не доказан | Отвязать terminology/taxonomy/legal copy, подготовить configurable roles/topics, multi-tenant model, storage adapters, theming. |
| Перенести в иную предметную область | Поддержка пациентов, образование, экспертные клубы, закрытые ассоциации | Средний путь | Заново подтвердить safety/legal policy, доверие/верификацию специалистов и модерацию. |

## Границы переносимости

**Универсальные компоненты:** layout primitives, profile image crop, feed/card, comments tree, reactions, notifications/outbox, user auth, reports admin UI, generic search patterns.

**Предметные зависимости:** психологические темы/prompts в `features/topic-creation/constants.ts`, профиль психолога и поля credentialing, status policy, legal documents, public copy, support/safety text и moderation rules. Эти элементы нельзя автоматически переносить, особенно в медицину/mental health.

## Предлагаемая последовательность

1. Проверить buyer use case.
2. Выбрать минимальный вертикальный slice (например, специалистский каталог + review queue).
3. Составить таблицу domain deps и API/schema contract.
4. Сравнить reuse с внедрением внутри архитектуры покупателя.
5. Только при подтверждённой выгоде выделять module boundary; сейчас не строить generic framework.

## Вердикт

Повторное использование как продукта для смежной психологической аудитории — **CONDITIONAL GO**. Перепрофилирование в универсальную платформу — исследовательская опция, а не уже реализованный продукт. Пока нет подтверждённого покупателя/кейса, нецелесообразно вводить multi-tenancy, plugin system, configurable schema или полноценный white-label overhaul.
