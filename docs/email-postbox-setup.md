# Yandex Cloud Postbox Email Setup

Документ описывает реальную отправку сервисных писем проекта «внутри.» через Yandex Cloud Postbox.

Официальные страницы:

- [Getting started with Yandex Cloud Postbox](https://yandex.cloud/en/docs/postbox/quickstart)
- [Sending an email](https://yandex.cloud/en/docs/postbox/operations/send-email)
- [Domain ownership verification](https://yandex.cloud/en/docs/postbox/operations/check-domain)
- [Setting up a DMARC policy](https://yandex.cloud/en/docs/postbox/operations/setup-dmarc)

## Режимы доставки

Приложение выбирает доставку через единый `sendEmail`.

- `EMAIL_DELIVERY_MODE=real` и `EMAIL_PROVIDER=postbox` - реальная отправка через Postbox SMTP
- `EMAIL_DELIVERY_MODE=telegram` - dev/staging fallback через Telegram
- `EMAIL_DELIVERY_MODE=console` - локальный preview в server logs
- `EMAIL_DELIVERY_MODE=disabled` - письма не отправляются, но событие пишется как `skipped`

Если `EMAIL_DELIVERY_MODE` не указан, production требует real-доставку. Staging и локальная среда могут использовать безопасный fallback: Telegram при наличии `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID`, иначе console.

## Переменные окружения

Минимум для production:

```bash
EMAIL_DELIVERY_MODE=real
EMAIL_PROVIDER=postbox
EMAIL_FROM=no-reply@vnutri.live
EMAIL_REPLY_TO=support@vnutri.live
POSTBOX_SMTP_HOST=postbox.cloud.yandex.net
POSTBOX_SMTP_PORT=587
POSTBOX_API_KEY_ID=<api-key-id>
POSTBOX_API_KEY_SECRET=<api-key-secret>
```

Можно использовать display name, если env-хранилище поддерживает пробелы и угловые скобки:

```bash
EMAIL_FROM="внутри. <no-reply@vnutri.live>"
```

Алиасы для SMTP:

- `POSTBOX_SMTP_USERNAME` вместо `POSTBOX_API_KEY_ID`
- `POSTBOX_SMTP_PASSWORD` вместо `POSTBOX_API_KEY_SECRET`

Legacy SMTP переменные `AUTH_EMAIL_FROM` и `AUTH_SMTP_*` поддержаны только как fallback.

## Postbox

1. Создайте service account в той же folder, где будет Postbox address.
2. Назначьте role `postbox.sender`.
3. Создайте API key со scope `yc.postbox.send`.
4. Сохраните ID ключа в `POSTBOX_API_KEY_ID`, secret - в `POSTBOX_API_KEY_SECRET`.
5. Создайте address для домена `vnutri.live` или нужного отправочного домена.
6. Убедитесь, что `EMAIL_FROM` использует подтверждённый домен.

По документации Postbox для SMTP:

- host: `postbox.cloud.yandex.net`
- STARTTLS port: `587`
- SMTPS port: `465`
- username: ID API key
- password: secret part of API key

## DNS

DNS-записи нужно добавить вручную у DNS-провайдера домена.

Обязательные записи:

- DKIM: две `CNAME` записи из блока Email signature configuration при Simple setup в Postbox
- SPF: TXT для домена отправителя, если его ещё нет, например `v=spf1 include:_spf.yandex.net ~all`
- DMARC: TXT на `_dmarc.<domain>`, начать безопасно с `"v=DMARC1;p=none"`

После проверки доставляемости можно ужесточить DMARC до `quarantine` или `reject`.

## Локальная проверка

Для безопасной локальной проверки без реальной отправки:

```bash
EMAIL_DELIVERY_MODE=console yarn dev
```

Затем запросите код входа:

```bash
curl -X POST http://localhost:3000/api/auth/send-otp \
  -H 'content-type: application/json' \
  -d '{"email":"you@example.com","purpose":"sign-in"}'
```

В console-mode код вернётся в ответе и появится в server logs. В production-like окружениях OTP не логируется.

## Staging/Production проверка

1. Запустите миграции:

```bash
yarn migrate:auth:postgres:schema
```

2. Задеплойте с `EMAIL_DELIVERY_MODE=real`, `EMAIL_PROVIDER=postbox`, `EMAIL_FROM`, `POSTBOX_API_KEY_ID`, `POSTBOX_API_KEY_SECRET`.
3. Отправьте OTP на контролируемый адрес через `/api/auth/send-otp`.
4. Проверьте входящее письмо, DKIM/SPF/DMARC headers и отсутствие кода OTP в application logs.
5. Проверьте `email_events`: статус `sent`, provider `postbox`, template `auth_otp`.
6. Пройдите сценарии:
   - email-код заявки специалиста
   - письмо о полученной заявке
   - письмо о прохождении/отклонении проверки
   - смена email

## Логи и безопасность

`email_events` хранит metadata доставки: адрес получателя, template, category, subject, status, provider, provider message id, idempotency key и sanitized error. Тело письма, HTML и OTP-коды в таблицу не пишутся.

Ошибки провайдера не раскрываются пользователю. В production/staging при real-mode без обязательных credentials приложение падает с понятной configuration error вместо тихого console fallback.

## Текущие ограничения

- В админке пока нет отдельного UI для `email_events`; смотреть события можно SQL-запросом.
- Webhook/event notifications Postbox не подключены; таблица отражает результат отправки из приложения, а не финальную доставку до mailbox.
- Bounces/complaints можно добавить позже через Postbox configuration + logs/events.
