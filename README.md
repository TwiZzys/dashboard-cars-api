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
- RustFS (S3-сумісне сховище для фото, в Docker)
- AWS SDK for JavaScript v3 (клієнт S3)
- multer (приймання файлів), file-type (перевірка типу за вмістом), sharp (варіанти зображень)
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

Перед запуском відкрий `.env` і задай свої значення: `POSTGRES_PASSWORD` (він же має бути в `DATABASE_URL`), `JWT_SECRET` (згенеруй командою `openssl rand -hex 32`), `S3_ACCESS_KEY` і `S3_SECRET_KEY` (секрет не коротший за 16 символів).

Сервер стартує на `http://localhost:3000`. Консоль сховища доступна на `http://localhost:9001`.

Перед першим запуском створи в консолі сховища бакет `listings` (назва має збігатися з `S3_BUCKET`).

## Змінні оточення

Шаблон лежить у `.env.example`. Скопіюй його в `.env` і за потреби зміни значення. Змінні перевіряються при старті через Zod: якщо значення некоректне, сервер не запуститься й покаже причину.

| Змінна              | Опис                                                      | За замовчуванням |
| ------------------- | --------------------------------------------------------- | ---------------- |
| `NODE_ENV`          | режим: `development`, `production` або `test`             | `development`    |
| `PORT`              | порт, на якому запускається сервер                        | `3000`           |
| `DATABASE_URL`      | рядок підключення до PostgreSQL (обов'язкова)             | немає            |
| `POSTGRES_PASSWORD` | пароль бази, його читає лише Docker Compose (обов'язкова) | немає            |
| `JWT_SECRET`        | ключ підпису токенів, мінімум 32 символи (обов'язкова)    | немає            |
| `S3_ENDPOINT`       | адреса S3-сервера                                         | немає            |
| `S3_REGION`         | регіон S3 (для локального сервера будь-яке значення)      | `us-east-1`      |
| `S3_BUCKET`         | назва бакета для фото                                     | немає            |
| `S3_ACCESS_KEY`     | ключ доступу до сховища (обов'язкова)                     | немає            |
| `S3_SECRET_KEY`     | секретний ключ сховища, мінімум 16 символів (обов'язкова) | немає            |
| `S3_PUBLIC_URL`     | базова публічна адреса фото, без кінцевого `/`            | немає            |

Пароль у `POSTGRES_PASSWORD` і в `DATABASE_URL` має збігатися. Файл `.env` у git не потрапляє, у `.env.example` лежать лише заглушки.

## База даних

PostgreSQL працює в Docker-контейнері, налаштування в `docker-compose.yml`.

```bash
docker compose up -d          # запустити базу і сховище у фоні
docker compose ps             # перевірити статус
docker compose logs postgres  # логи
docker compose stop           # зупинити, дані лишаються
docker compose down           # видалити контейнери, дані лишаються
docker compose down -v        # видалити контейнери І дані (обережно)
```

Дані зберігаються в Docker volume `postgres_data` (база) і `rustfs_data` (фото). Пароль Postgres застосовується лише при першому створенні тому: щоб його змінити, потрібно виконати `docker compose down -v` (це видалить дані).

## Сховище фото

Фото зберігаються в S3-сумісному сховищі RustFS у бакеті `listings`. Бакет створюється вручну в консолі `http://localhost:9001`. Читання файлів публічне, запис і видалення доступні лише серверу з ключами.

Для кожного фото сервер створює три формати: `.avif`, `.webp` і `.jpg` (fallback). У базі зберігається базове ім'я без розширення (`listingId/uuid`), адреси збираються з `S3_PUBLIC_URL`.

Обкладинка оголошення це фото з `position = 0`. Змінити її можна ендпоінтом `PATCH`, а видалення фото перенумеровує залишки.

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

| Метод  | URL                                    | Доступ          | Опис                                          |
| ------ | -------------------------------------- | --------------- | --------------------------------------------- |
| GET    | `/health`                              | публічний       | перевірка роботи API                          |
| GET    | `/api/v1/ping`                         | публічний       | повертає `pong` і поточний час                |
| POST   | `/api/v1/auth/register`                | публічний       | реєстрація нового користувача                 |
| POST   | `/api/v1/auth/login`                   | публічний       | вхід, повертає JWT-токен                      |
| GET    | `/api/v1/auth/me`                      | з токеном       | поточний користувач                           |
| GET    | `/api/v1/listings`                     | публічний       | список активних оголошень з обкладинкою       |
| GET    | `/api/v1/listings/:id`                 | публічний       | одне оголошення з контактами автора           |
| POST   | `/api/v1/listings`                     | з токеном       | створити оголошення                           |
| PATCH  | `/api/v1/listings/:id`                 | автор або адмін | змінити оголошення (будь-які поля)            |
| DELETE | `/api/v1/listings/:id`                 | автор або адмін | видалити оголошення разом з фото              |
| POST   | `/api/v1/listings/:id/images`          | автор або адмін | додати фото (multipart, поле `images`)        |
| PATCH  | `/api/v1/listings/:id/images/:imageId` | автор або адмін | зробити фото обкладинкою                      |
| DELETE | `/api/v1/listings/:id/images/:imageId` | автор або адмін | видалити одне фото                            |

Захищені ендпоінти вимагають заголовок `Authorization: Bearer <токен>`.

Приклад:

```bash
curl -X POST localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@mail.com","password":"secret123"}'
```

### Завантаження фото

`POST /api/v1/listings/:id/images` приймає `multipart/form-data` з полем `images` (до 10 файлів за запит, до 5 МБ кожен). Приймаються JPEG, PNG, WebP і AVIF: тип визначається за вмістом файла, а не за розширенням. Загальна кількість фото в оголошенні не більша за 10.

Відповідь:

```json
{
  "images": [
    {
      "id": 7,
      "position": 0,
      "sources": {
        "avif": "http://localhost:9000/listings/1/0f3a….avif",
        "webp": "http://localhost:9000/listings/1/0f3a….webp",
        "fallback": "http://localhost:9000/listings/1/0f3a….jpg"
      }
    }
  ]
}
```

Для показу використовуй `<picture>`: `avif` і `webp` як `source`, `fallback` як `img`.

```html
<picture>
  <source srcset="ADDRESS.avif" type="image/avif" />
  <source srcset="ADDRESS.webp" type="image/webp" />
  <img src="ADDRESS.jpg" alt="..." />
</picture>
```

### Список оголошень

`GET /api/v1/listings` приймає параметри в query-рядку. Усі необов'язкові.

| Параметр               | Опис                                                                              |
| ---------------------- | --------------------------------------------------------------------------------- |
| `page`                 | сторінка, від 1 (за замовчуванням 1)                                              |
| `limit`                | оголошень на сторінці, від 1 до 50 (за замовчуванням 20)                          |
| `brand`                | марка, без урахування регістру                                                    |
| `model`                | модель, без урахування регістру                                                   |
| `city`                 | місто, без урахування регістру                                                    |
| `minPrice`, `maxPrice` | діапазон ціни                                                                     |
| `minYear`, `maxYear`   | діапазон року випуску                                                             |
| `fuelType`             | `PETROL`, `DIESEL`, `GAS`, `HYBRID`, `ELECTRIC`                                   |
| `transmission`         | `MANUAL`, `AUTOMATIC`                                                             |
| `bodyType`             | `SEDAN`, `HATCHBACK`, `WAGON`, `SUV`, `COUPE`, `CONVERTIBLE`, `MINIVAN`, `PICKUP` |
| `sort`                 | `newest` (за замовчуванням), `price_asc`, `price_desc`, `year_desc`, `mileage_asc` |

У списку лише оголошення зі статусом `ACTIVE`. Відповідь містить `items` і `meta` (`page`, `limit`, `total`, `totalPages`).

Кожне оголошення в `items` має поле `cover`: три адреси обкладинки (`avif`, `webp`, `fallback`) або `null`, якщо фото ще немає. Заглушку для `null` показує фронтенд.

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
│   │   ├── image.ts        # перевірка типу і створення варіантів фото (sharp)
│   │   ├── jwt.ts          # видача й перевірка токенів
│   │   ├── password.ts     # хешування паролів
│   │   ├── prisma.ts       # спільний екземпляр Prisma Client
│   │   └── s3.ts           # клієнт S3 і функції завантаження й видалення
│   ├── middleware/
│   │   ├── auth.ts         # перевірка токена
│   │   ├── error-handler.ts # єдиний обробник помилок
│   │   ├── upload.ts       # приймання файлів (multer)
│   │   └── validate.ts     # валідація тіла запиту через Zod
│   ├── modules/
│   │   ├── auth/           # реєстрація, логін, поточний користувач
│   │   └── listings/       # оголошення і фото
│   ├── types/
│   │   └── express.d.ts    # розширення типу Request
│   ├── app.ts              # налаштування Express
│   └── server.ts           # запуск сервера
├── docker-compose.yml      # PostgreSQL і RustFS у контейнерах
├── prisma.config.ts        # конфіг Prisma CLI
└── .env.example            # шаблон змінних оточення
```
