# Cars Dashboard API

Backend для сервісу оголошень про продаж авто.

## Стек

- Node.js (ES modules)
- Express
- TypeScript
- Biome (лінтер і форматер)
- Yarn

## Вимоги

- Node.js 20+
- Yarn

## Запуск

```bash
yarn install
yarn dev
```

Сервер стартує на `http://localhost:3000`.

## Скрипти

| Команда       | Опис                                     |
| ------------- | ---------------------------------------- |
| `yarn dev`    | запуск у режимі розробки (watch)         |
| `yarn build`  | збірка TypeScript у `dist/`              |
| `yarn start`  | запуск зібраного коду                    |
| `yarn lint`   | перевірка коду лінтером Biome            |
| `yarn format` | форматування коду                        |
| `yarn check`  | форматування, лінт і сортування імпортів |

## Ендпоінти

| Метод | URL            | Опис                           |
| ----- | -------------- | ------------------------------ |
| GET   | `/health`      | перевірка роботи API           |
| GET   | `/api/v1/ping` | повертає `pong` і поточний час |

## Структура

```
src/
├── app.ts      # налаштування Express
└── server.ts   # запуск сервера
```
