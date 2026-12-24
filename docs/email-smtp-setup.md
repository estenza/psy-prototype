# SMTP для production

Production отправляет OTP и системные уведомления через почтовый ящик `noreply@vadimzaripov.ru` на Beget. Yandex Cloud Postbox не требуется. DNS продолжает обслуживаться REG.RU.

## Настройка в панели Beget

1. Ящик `noreply@vadimzaripov.ru` создан в панели Beget. Дополнительный ящик на поддомене `vnutri.vadimzaripov.ru` не нужен.
2. Публичная зона обслуживается `ns1.reg.ru` и `ns2.reg.ru`. Проверены MX `mx1.beget.com` и `mx2.beget.com`, SPF `v=spf1 redirect=beget.com`.
3. Beget настраивает DKIM для SMTP по обращению в поддержку из панели. Запросите DKIM для `vadimzaripov.ru` и получите точные имя и значение записи. Не угадывайте selector и не меняйте другие записи DNS. В [справке Beget по DKIM/SPF/DMARC](https://beget.com/ru/kb/how-to/mail/nastrojka-dkim) указано, что DKIM настраивается для оплаченных аккаунтов. Перед обращением проверьте, что настройка входит в текущую услугу, и не подключайте платные опции.
4. Публичной DMARC TXT-записи сейчас нет. После согласования с владельцем зоны добавьте отдельную запись `_dmarc` со значением `v=DMARC1; p=none; rua=mailto:noreply@vadimzaripov.ru`. Это мониторинговый режим, он не меняет обработку почты получателями. Не заменяйте SPF или записи сайта.

## Переменные production

В `/etc/vnutri/app.env` используйте:

```dotenv
EMAIL_DELIVERY_MODE=real
EMAIL_PROVIDER=smtp
EMAIL_FROM=noreply@vadimzaripov.ru
EMAIL_REPLY_TO=
AUTH_SMTP_HOST=smtp.beget.com
AUTH_SMTP_PORT=465
AUTH_SMTP_SECURE=true
AUTH_SMTP_USERNAME=noreply@vadimzaripov.ru
AUTH_SMTP_PASSWORD=<пароль почтового ящика>
AUTH_SMTP_HELO_HOST=vnutri.vadimzaripov.ru
YANDEX_OAUTH_ENABLED=false
```

Файл должен иметь владельца `root:vnutri` и права `0640`. Пароль вводится только через интерактивный помощник [configure-beget-smtp.py](../scripts/server/configure-beget-smtp.py), запущенный по SSH с `-t`. Помощник читает его без отображения, проверяет SMTP AUTH, отправляет тестовое письмо на `estenza@gmail.com`, а затем атомарно обновляет `app.env`. Не передавайте пароль в чат, Git, аргументах команды или переменных CI. При SMTP AUTH приложение требует TLS или STARTTLS. Порт 465 использует TLS с момента подключения.

После первого production-деплоя проверьте отправку OTP и статус доставки/ошибку в журнале приложения. Не выводите OTP или пароль в журнал.

## SPF, DKIM и DMARC

Публичный SPF-запрос возвращает `v=spf1 redirect=beget.com`. Оставьте существующую запись единственной SPF-записью. DKIM проверяется по `DKIM-Signature` и `Authentication-Results` в письме, доставленном Gmail. Запись публикуется в REG.RU только с точными значениями, предоставленными Beget. Для DMARC используйте существующую новую TXT-запись `_dmarc` в режиме `p=none`; переход к `quarantine` или `reject` без анализа отчётов не выполняйте.

Для диагностики используйте `journalctl -u vnutri.service`. У Beget указаны ограничения SMTP до 30 писем в минуту и 1500 писем в час. Превышение бесплатной квоты внешнего почтового сервиса не используется как fallback.
