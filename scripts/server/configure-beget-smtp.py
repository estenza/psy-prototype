#!/usr/bin/env python3
"""Safely configure and verify the Beget SMTP mailbox on the VPS."""

from __future__ import annotations

import os
import shlex
import smtplib
import ssl
import sys
import tempfile
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import formatdate
from getpass import getpass
from pathlib import Path


ENV_FILE = Path("/etc/vnutri/app.env")
SMTP_HOST = "smtp.beget.com"
SMTP_PORT = 465
SMTP_USERNAME = "noreply@vadimzaripov.ru"
SMTP_SENDER = SMTP_USERNAME
TEST_RECIPIENT = "estenza@gmail.com"


def update_app_env(password: str) -> None:
    metadata = ENV_FILE.stat()
    lines = ENV_FILE.read_text(encoding="utf-8").splitlines()
    values = {
        "EMAIL_DELIVERY_MODE": "real",
        "EMAIL_PROVIDER": "smtp",
        "EMAIL_FROM": SMTP_SENDER,
        "AUTH_SMTP_HOST": SMTP_HOST,
        "AUTH_SMTP_PORT": str(SMTP_PORT),
        "AUTH_SMTP_SECURE": "true",
        "AUTH_SMTP_USERNAME": SMTP_USERNAME,
        "AUTH_SMTP_PASSWORD": password,
        "AUTH_SMTP_HELO_HOST": "vnutri.vadimzaripov.ru",
    }
    keys = set(values)
    retained = [line for line in lines if line.split("=", 1)[0].strip() not in keys]
    updated = "\n".join(retained + [f"{key}={shlex.quote(value)}" for key, value in values.items()]) + "\n"

    descriptor, temporary_name = tempfile.mkstemp(prefix=".app.env.", dir=ENV_FILE.parent)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as temporary_file:
            temporary_file.write(updated)
            temporary_file.flush()
            os.fsync(temporary_file.fileno())
        os.chmod(temporary_name, metadata.st_mode & 0o777)
        os.chown(temporary_name, metadata.st_uid, metadata.st_gid)
        os.replace(temporary_name, ENV_FILE)
    finally:
        if os.path.exists(temporary_name):
            os.unlink(temporary_name)


def main() -> int:
    if os.geteuid() != 0:
        print("Run this helper as root over an interactive SSH terminal.")
        return 2
    if not sys.stdin.isatty():
        print("A TTY is required. Start SSH with -t so the password prompt remains hidden.")
        return 2
    if not ENV_FILE.is_file():
        print("/etc/vnutri/app.env is missing.")
        return 2

    password = getpass("Пароль noreply@vadimzaripov.ru (ввод скрыт): ")
    if not password or "\n" in password or "\r" in password:
        print("An empty or invalid password was entered. No settings were changed.")
        return 2

    message = EmailMessage()
    message["From"] = SMTP_SENDER
    message["To"] = TEST_RECIPIENT
    message["Subject"] = "Проверка SMTP «Внутри»"
    message["Date"] = formatdate(localtime=False)
    message.set_content(
        "Тестовое письмо проверки SMTP Beget для production-подготовки «Внутри».\n"
        f"Время отправки UTC: {datetime.now(timezone.utc).isoformat()}\n"
    )

    try:
        context = ssl.create_default_context()
        with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=20, context=context) as smtp:
            smtp.login(SMTP_USERNAME, password)
            print("SMTP TLS and authentication: successful.")
            update_app_env(password)
            refused = smtp.send_message(message)
            if refused:
                print("SMTP accepted authentication, but refused the test recipient.")
                return 1
    except smtplib.SMTPAuthenticationError as error:
        print(f"SMTP authentication was rejected (code {error.smtp_code}). No settings were changed.")
        return 1
    except (OSError, smtplib.SMTPException) as error:
        print(f"SMTP check or protected config update failed ({type(error).__name__}).")
        return 1
    finally:
        password = ""

    print(f"Test message accepted for delivery to {TEST_RECIPIENT}.")
    print("Protected app.env updated. No password was printed or logged.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
