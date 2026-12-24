# SMTP для production

Production отправляет OTP и системные уведомления через почтовый ящик домена на Beget. Yandex Cloud Postbox не требуется.

## Настройка в панели Beget

1. Откройте услугу хостинга/почты для домена `vnutri.vadimzaripov.ru` в панели Beget. Если почтовый сервис для домена не подключён, сначала проверьте доступность почты в текущем тарифе. Не подключайте платную услугу без согласования.
2. В разделе `Почта` создайте ящик отправителя, например `no-reply@vnutri.vadimzaripov.ru`, и задайте отдельный длинный пароль.
3. В DNS-настройках домена добавьте MX, SPF и DKIM записи, предложенные Beget. Если MX домена уже обслуживаются другим почтовым провайдером, не заменяйте их без проверки существующей почты. Для исходящей почты добавьте/объедините SPF, не создавая несколько SPF TXT записей.
4. Убедитесь в панели Beget, что ящик создан и DNS-проверка прошла. Сохраните логин и пароль для внесения на сервер.

## Переменные production

В `/etc/vnutri/app.env` используйте:

```dotenv
EMAIL_DELIVERY_MODE=real
EMAIL_PROVIDER=smtp
EMAIL_FROM=no-reply@vnutri.vadimzaripov.ru
EMAIL_REPLY_TO=
AUTH_SMTP_HOST=smtp.beget.com
AUTH_SMTP_PORT=465
AUTH_SMTP_SECURE=true
AUTH_SMTP_USERNAME=no-reply@vnutri.vadimzaripov.ru
AUTH_SMTP_PASSWORD=<пароль почтового ящика>
AUTH_SMTP_HELO_HOST=vnutri.vadimzaripov.ru
YANDEX_OAUTH_ENABLED=false
```

Файл должен иметь владельца `root:vnutri` и права `0640`. Не сохраняйте пароль в Git, CI или журнале команд. При SMTP AUTH приложение требует TLS или STARTTLS. Порт 465 использует TLS с момента подключения.

После изменения файла перезапустите `vnutri.service`, затем проверьте отправку OTP на контролируемый почтовый адрес и статус доставки/ошибку в журнале приложения. Не выводите OTP или пароль в журнал.

Для диагностики используйте `journalctl -u vnutri.service`. У Beget указаны ограничения SMTP до 30 писем в минуту и 1500 писем в час. Превышение бесплатной квоты внешнего почтового сервиса не используется как fallback.
