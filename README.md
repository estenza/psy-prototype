# внутри

Платформа для психологических историй и поддержки. В приложении есть учётные записи, профили пользователей и специалистов, публикации, комментарии, заявки и административная модерация.

## Локальный запуск

```bash
corepack enable
yarn install --immutable
yarn dev
```

Локальная авторизация использует SQLite в `data/app.db`. Для PostgreSQL задайте `AUTH_DATABASE_URL`. Не копируйте пользовательскую базу в тестовый контур.

## Проверки

```bash
yarn lint
yarn exec tsc --noEmit
yarn test:integration
yarn build
```

Production build собирает standalone-приложение без подключения к рабочей базе. Полный процесс публикации описан в [production deployment](./docs/production-deployment.md). GitHub Actions запускает те же проверки, собирает standalone release и выкладывает его на VPS Beget после push в `main`.

## Переменные окружения

Пример production-конфигурации находится в [`infra/vm/app.env.example`](./infra/vm/app.env.example). Реальные пароли, URL базы и ключи интеграций хранятся только в runtime env на сервере. Настройки администрирования должны включать ограничение по разрешённым адресам и штатную проверку сессии и роли.

## Структура

- `src/app` — маршруты и страницы
- `src/features/auth` — вход, регистрация и профили
- `src/features/feed` — публикации и лента
- `src/features/comments` — комментарии
- `src/features/specialists` — каталог и заявки специалистов
- `src/features/admin` — административные функции и модерация
- `scripts/server` — серверные операции и release deploy
- `infra/vm` — конфигурация VPS
- `docs` — эксплуатационная документация
