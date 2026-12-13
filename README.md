# Cars Dashboard API

Backend для сервісу оголошень про продаж авто.

## Стек

- Node.js (ES modules)
- Express
- TypeScript
- PostgreSQL (в Docker)
- Zod (валідація)
- Biome (лінтер і форматер)
- Yarn

## Вимоги

- Node.js 22+
- Yarn
- Docker з Docker Compose

## Запуск

```bash
yarn install
cp .env.example .env
docker compose up -d
yarn dev
```

Перед запуском відкрий `.env` і задай свій `POSTGRES_PASSWORD` (він же має бути в `DATABASE_URL`).

Сервер стартує на `http://localhost:3000`.

## Змінні оточення

Шаблон лежить у `.env.example`. Скопіюй його в `.env` і за потреби зміни значення. Змінні перевіряються при старті через Zod: якщо значення некоректне, сервер не запуститься й покаже причину.

| Змінна              | Опис                                                         | За замовчуванням |
| ------------------- | ------------------------------------------------------------ | ---------------- |
| `NODE_ENV`          | режим: `development`, `production` або `test`                | `development`    |
| `PORT`              | порт, на якому запускається сервер                           | `3000`           |
| `DATABASE_URL`      | рядок підключення до PostgreSQL (обов'язкова)                | немає            |
| `POSTGRES_PASSWORD` | пароль бази, його читає лише Docker Compose (обов'язкова)    | немає            |

Пароль у `POSTGRES_PASSWORD` і в `DATABASE_URL` має збігатися. Файл `.env` у git не потрапляє, у `.env.example` лежать лише заглушки.

## База даних

PostgreSQL працює в Docker-контейнері, налаштування в `docker-compose.yml`.

```bash
docker compose up -d      # запустити базу у фоні
docker compose ps         # перевірити статус
docker compose logs postgres  # логи
docker compose stop       # зупинити, дані лишаються
docker compose down       # видалити контейнер, дані лишаються
docker compose down -v    # видалити контейнер І дані (обережно)
```

Дані зберігаються в Docker volume `postgres_data`. Пароль застосовується лише при першому створенні тому: щоб його змінити, потрібно виконати `docker compose down -v` (це видалить дані).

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
.
├── src/
│   ├── config/
│   │   └── env.ts  # валідація змінних оточення (Zod)
│   ├── app.ts      # налаштування Express
│   └── server.ts   # запуск сервера
├── docker-compose.yml  # PostgreSQL у контейнері
└── .env.example        # шаблон змінних оточення
```
