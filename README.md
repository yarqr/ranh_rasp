# <3 — расписание

- **Telegram-бот:** перед первым запуском откройте бота расписания с того аккаунта, чьё расписание нужно показывать, и выберите всё, что он попросит (например, группу или преподавателя). Без этого API вернёт ошибку, и публикация не пройдёт.
- **Секрет `TG_ID`:** в Settings → Secrets and variables → Actions создайте секрет `TG_ID` — идентификатор того самого Telegram-аккаунта, с которого вы настраивали бота (узнать его можно у бота https://t.me/myidbot).
- **Pages:** в Settings → Pages → Build and deployment → Source выберите **GitHub Actions**.
- **Ручной запуск:** вкладка Actions → «Update schedule and deploy PWA» → Run workflow.
