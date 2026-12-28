# Хвощевая

[Скачать лаунчер для Windows или Linux](http://104.252.175.132/#download) · [Последний выпуск игры](https://github.com/hollowgxd/khvoshchevaya/releases/latest)

Лаунчер установит игру и проверит обновления. В Windows запустите `KhvoshLauncher.exe`. В Linux разрешите запуск `KhvoshLauncher-x86_64.AppImage` и убедитесь, что установлен WebKitGTK 4.1 или 4.0.

## Что находится в репозитории

- `public/launcher.html` и `public/night/` содержат страницу загрузки, иллюстрации и [два ролика](docs/night-films.md).
- `launcher-server.mjs` обслуживает сайт и запросы лаунчера. `shared/native-feed.js` проверяет доступность выпуска для каждой платформы и выбирает версию лаунчера. Резервный подписанный канал хранится в `launcher-update.json`.
- `shared/native-lobby.js` управляет комнатами и запускает выделенный сервер Unreal. `shared/native-match.js` проверяет допуск к матчу.
- [Deploy](.github/workflows/deploy.yaml) разворачивает готовый сервер на VPS. Выкладку запускают вручную. Пуш в `main` сам по себе не переключает активную версию.

## Локальный запуск

Для разработки используйте Node.js 22 или 24. В контейнере используется Node.js 24. Сервер работает на встроенных модулях Node.js.

```sh
npm start
```

Откройте [локальную страницу](http://127.0.0.1:4173/). Для автоматического перезапуска при изменении серверного кода используйте `npm run dev`. Адрес и порт задают `HOST` и `PORT`. Без настроенного лобби кнопки скачивания отключены, а `/health` возвращает режим `launcher`.

## Проверки

```sh
npm test
```

Для проверки страницы загрузки, переключения версий и воспроизведения роликов установите Playwright и Chromium.

```sh
npm ci
npx playwright install chromium
npm run test:site
```

Если Chromium или Edge уже установлен, можно указать путь к его исполняемому файлу в `CHROMIUM_PATH` и пропустить установку Chromium. В Linux дополнительно запустите `npm run test:crossplay` для проверки общей комнаты Windows и Linux с тестовым сервером матча.

## Разработка игры

[Проект Unreal Engine](https://github.com/hollowgxd/khvosh-ue) хранится отдельно. Для доступа [примите приглашение](https://github.com/hollowgxd/khvosh-ue/invitations). В проекте находятся [правила работы с общей картой](https://github.com/hollowgxd/khvosh-ue/blob/main/README.md), [настройка сборочных машин](https://github.com/hollowgxd/khvosh-ue/blob/main/docs/RUNNERS.md), [сборка игры](https://github.com/hollowgxd/khvosh-ue/actions/workflows/build.yml) и [инструкция по выпуску и откату](https://github.com/hollowgxd/khvosh-ue/blob/main/docs/RELEASE.md).
