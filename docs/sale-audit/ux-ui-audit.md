# Аудит UX/UI

## Метод и границы

Оценка выполнена по компонентам и страницам кода, не по браузерным скриншотам. Визуальный просмотр desktop/mobile и тест основных пользовательских сценариев не проводились: отдельного изолированного окружения с synthetic data не найдено, а действующий staging описан как подключённый к существующему PostgreSQL/Hyvor/email окружениям. Production build не завершился из-за недоступности Google Fonts в сети, поэтому live preview не поднимался.

## Сильные стороны по коду

- Сформирован узнаваемый бренд/wordmark, общие UI tokens, theme provider, русская типографика, светлая и тёмная тема: `src/styles/tokens.css`, `src/components/theme/*`, `src/components/typography/*`.
- Общий desktop app shell с навигационными колонками и отдельные mobile drawers/actions: `src/components/layout/desktop-app-shell.tsx`, `src/components/ui/mobile-selection-drawer.tsx`, `responsive-action-menu.tsx`, `mobile-bottom-sheet.tsx`.
- Сценарии продукта покрывают feed, карточку/просмотр статьи, создание темы, профиль, специалиста, поиск, настройки, уведомления и админку.
- Специалистский intake flow — самостоятельный сценарий с шагами, проверкой email и сбором профильных данных.
- Есть reusable component primitives, responsive layout, avatar builder assets, image crop UI.

Это признаки системности в реализации, но не подтверждение pixel consistency. Большинство визуальных решений всё ещё кастомные CSS/React primitives; доступность, visual regressions и брейкпоинты тестами не подтверждены.

## Зрелость и системность

**Предварительно: средняя.** UI уже шире типового кликабельного прототипа: много полноценных страниц связаны с серверными данными и сценариями. Дизайн-система содержит токены, тему и общие primitives, но полноценный каталог вариантов/компонентов, Figma source-of-truth и documented design tokens export не обнаружены. В текущей незакоммиченной ветке существенно меняются header, shell, feed toolbar, settings, search и admin; это признак активного доведения, но повышает риск демонстрации конкретного среза.

## Сценарии, наиболее убедительные для покупателя

1. **Гость:** лента → детальная публикация → профиль автора → каталог психологов.
2. **Пользователь:** регистрация/OTP → создание темы с предметными prompts → feed и комментарии → подписка/закладка → уведомления.
3. **Специалист:** заявка → профиль специалиста → просмотр в каталоге → контактные данные.
4. **Оператор:** заявка специалиста → admin review → жалоба на пост/комментарий → moderation action.

Для B17 особенно сильны два потока: «заявка и проверка специалиста» и «контент/обсуждение + модерация». Показывать до проверки безопасной базы стоит только synthetic account set.

## Риски первого впечатления

| Риск | Почему важен | Что проверить |
|---|---|---|
| Build зависит от Google Fonts | Текущая сборка остановилась, не скачав Golos Text. У покупателя без сети preview также может не стартовать. | Повторить build в доступной сети; затем проверить детерминированную self-host/font стратегию. |
| Нет готовых demo accounts/data | Пустая лента/каталог и необходимость регистрации ухудшат быстрый walkthrough; реальные данные небезопасны для показа. | Подготовить synthetic seed и гостевой/demo account set. |
| Mobile UI не проверен визуально | Ключевые responsive-компоненты есть, но нет скриншотов/viewport smoke результатов. | Пройти 390px/768px/1440px; проверить menu, editor, form, feed, search, profile. |
| Onboarding и OAuth требуют внешних интеграций | Пользователь может застрять на OTP/redirect при неполном env. | На приватной демо иметь account login или stub channel, не активировать реальные OTP. |
| `userScalable: false` | Может блокировать pinch zoom и снижать доступность. | Проверить accessibility и rationale; не превращать замечание в blocker переговоров. |
| Empty/error/loading states | Во многих потоках компоненты имеют serverError/null handling, но все состояния вручную не проверены. | Намеренно испытать пустые результаты/недоступный API/error/slow request. |
| Длинные русские строки и данные | Профильные поля, специализации, большие темы и nested comments могут ломать сетки. | Synthetic edge-case review на mobile и desktop. |
| Нет browser walkthrough evidence | Lint/typecheck не подтверждают визуальную пригодность. | Снять один набор скриншотов и запись основных flows после изолированной сборки. |

## Пустые состояния, ошибки, доступность

В коде встречаются placeholders, empty/error components и toast provider; полнота не подтверждена. Полноценная accessibility проверка отсутствует: keyboard focus, screen reader labels, contrast, dialog focus management, reduced motion и zoom не проверялись. Tiptap редактор и кастомные dropdown/drawers особенно требуют ручной проверки keyboard/assistive technology.

## Ребрендинг

Тексты/цвета частично сгруппированы в `src/styles/tokens.css`, app-brand и app metadata. Тематическая таксономия, legal copy, текст prompts, domain URLs, email templates, email from/redirects и Yandex cloud naming остаются предметно связанными. White-label вариант реалистичен, но требует карты theme tokens/brand/config, а не только смены логотипа.

## Рекомендуемый минимальный UX пакет (P1)

- Подготовить чистый synthetic dataset: 8–12 публикаций в 4–5 темах, 6–10 специалистов, несколько ролей/комментариев, одна moderation queue.
- Встроить стабильные демонстрационные учётные записи в изолированную demo БД; документировать reset.
- Собрать 4 walkthrough сценария выше; каждый за 2–3 минуты.
- Зафиксировать screenshots desktop/mobile и короткий маршрут, на который не влияют отправка email или live user data.
- Перед показом проверить empty/error/loading states главной, каталога и поиска.
