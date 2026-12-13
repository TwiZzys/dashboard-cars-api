# Cars Dashboard API

Backend для сервісу оголошень про продаж авто.

## Стек

- Node.js (ES modules)
- Express 5
- TypeScript
- PostgreSQL (в Docker)
- Prisma 7 (ORM і міграції)
- Zod (валідація)
- argon2 (хешування паролів) і jose (JWT)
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
yarn prisma migrate dev
yarn prisma generate
yarn dev
```

Перед запуском відкрий `.env` і задай свої значення: `POSTGRES_PASSWORD` (він же має бути в `DATABASE_URL`) та `JWT_SECRET`. Секрет можна згенерувати командою `openssl rand -hex 32`.

Сервер стартує на `http://localhost:3000`.

## Змінні оточення

Шаблон лежить у `.env.example`. Скопіюй його в `.env` і за потреби зміни значення. Змінні перевіряються при старті через Zod: якщо значення некоректне, сервер не запуститься й покаже причину.

| Змінна              | Опис                                                      | За замовчуванням |
| ------------------- | --------------------------------------------------------- | ---------------- |
| `NODE_ENV`          | режим: `development`, `production` або `test`             | `development`    |
| `PORT`              | порт, на якому запускається сервер                        | `3000`           |
| `DATABASE_URL`      | рядок підключення до PostgreSQL (обов'язкова)             | немає            |
| `POSTGRES_PASSWORD` | пароль бази, його читає лише Docker Compose (обов'язкова) | немає            |
| `JWT_SECRET`        | ключ підпису токенів, мінімум 32 символи (обов'язкова)    | немає            |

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

## Міграції та Prisma Client

Схема бази описана в `prisma/schema.prisma`. Історія змін структури бази лежить у `prisma/migrations/` і комітиться в git.

```bash
yarn prisma migrate dev --name <назва>  # створити й застосувати міграцію після зміни схеми
yarn prisma migrate deploy              # застосувати наявні міграції (для сервера)
yarn prisma generate                    # згенерувати Prisma Client
yarn prisma validate                    # перевірити схему
```

Згенерований клієнт лежить у `src/generated/prisma` і в git не потрапляє. Після клонування репозиторію й після кожної зміни схеми потрібно виконати `yarn prisma generate`.

Клієнт підключається через спільний екземпляр з `src/lib/prisma.ts`.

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

| Метод  | URL                      | Доступ          | Опис                                      |
| ------ | ------------------------ | --------------- | ----------------------------------------- |
| GET    | `/health`                | публічний       | перевірка роботи API                      |
| GET    | `/api/v1/ping`           | публічний       | повертає `pong` і поточний час            |
| POST   | `/api/v1/auth/register`  | публічний       | реєстрація нового користувача             |
| POST   | `/api/v1/auth/login`     | публічний       | вхід, повертає JWT-токен                  |
| GET    | `/api/v1/auth/me`        | з токеном       | поточний користувач                       |
| GET    | `/api/v1/listings`       | публічний       | список активних оголошень                 |
| GET    | `/api/v1/listings/:id`   | публічний       | одне оголошення з контактами автора       |
| POST   | `/api/v1/listings`       | з токеном       | створити оголошення                       |
| PATCH  | `/api/v1/listings/:id`   | автор або адмін | змінити оголошення (будь-які поля)        |
| DELETE | `/api/v1/listings/:id`   | автор або адмін | видалити оголошення                       |

Захищені ендпоінти вимагають заголовок `Authorization: Bearer <токен>`.

Приклад:

```bash
curl -X POST localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@mail.com","password":"secret123"}'
```

### Список оголошень

`GET /api/v1/listings` приймає параметри в query-рядку. Усі необов'язкові.

| Параметр       | Опис                                                                        |
| -------------- | --------------------------------------------------------------------------- |
| `page`         | сторінка, від 1 (за замовчуванням 1)                                        |
| `limit`        | оголошень на сторінці, від 1 до 50 (за замовчуванням 20)                    |
| `brand`        | марка, без урахування регістру                                              |
| `model`        | модель, без урахування регістру                                             |
| `city`         | місто, без урахування регістру                                              |
| `minPrice`, `maxPrice` | діапазон ціни                                                       |
| `minYear`, `maxYear`   | діапазон року випуску                                               |
| `fuelType`     | `PETROL`, `DIESEL`, `GAS`, `HYBRID`, `ELECTRIC`                             |
| `transmission` | `MANUAL`, `AUTOMATIC`                                                       |
| `bodyType`     | `SEDAN`, `HATCHBACK`, `WAGON`, `SUV`, `COUPE`, `CONVERTIBLE`, `MINIVAN`, `PICKUP` |
| `sort`         | `newest` (за замовчуванням), `price_asc`, `price_desc`, `year_desc`, `mileage_asc` |

У списку лише оголошення зі статусом `ACTIVE`. Відповідь містить `items` і `meta` (`page`, `limit`, `total`, `totalPages`).

Помилки повертаються у форматі `{ "message": "..." }`, а помилки валідації додатково містять `errors` з повідомленнями по полях.

## Структура

```
.
├── prisma/
│   ├── migrations/         # історія змін бази (SQL)
│   └── schema.prisma       # моделі даних
├── src/
│   ├── config/
│   │   └── env.ts          # валідація змінних оточення (Zod)
│   ├── generated/          # згенерований Prisma Client (не в git)
│   ├── lib/
│   │   ├── http-error.ts   # помилка з HTTP-статусом
│   │   ├── jwt.ts          # видача й перевірка токенів
│   │   ├── password.ts     # хешування паролів
│   │   └── prisma.ts       # спільний екземпляр Prisma Client
│   ├── middleware/
│   │   ├── auth.ts         # перевірка токена
│   │   ├── error-handler.ts # єдиний обробник помилок
│   │   └── validate.ts     # валідація тіла запиту через Zod
│   ├── modules/
│   │   ├── auth/           # реєстрація, логін, поточний користувач
│   │   └── listings/       # оголошення: створення, читання, зміна, видалення
│   ├── types/
│   │   └── express.d.ts    # розширення типу Request
│   ├── app.ts              # налаштування Express
│   └── server.ts           # запуск сервера
├── docker-compose.yml      # PostgreSQL у контейнері
├── prisma.config.ts        # конфіг Prisma CLI
└── .env.example            # шаблон змінних оточення
```
