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
- Mailpit (локальний SMTP для листів, в Docker)
- AWS SDK for JavaScript v3 (клієнт S3)
- nodemailer (відправка листів)
- multer (приймання файлів), file-type (перевірка типу за вмістом), sharp (варіанти зображень)
- helmet і cors (заголовки безпеки і CORS)
- express-rate-limit (обмеження запитів)
- Vitest і Supertest (тести)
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

Сервер стартує на `http://localhost:3000`. Консоль сховища доступна на `http://localhost:9001`, листи з Mailpit на `http://localhost:8025`.

Перед першим запуском створи в консолі сховища бакет `listings` (назва має збігатися з `S3_BUCKET`) і зроби його публічним для читання.

Довідник населених пунктів імпортуй один раз (див. розділ «Довідник населених пунктів»).

## Змінні оточення

Шаблон лежить у `.env.example`. Скопіюй його в `.env` і за потреби зміни значення. Змінні перевіряються при старті через Zod: якщо значення некоректне, сервер не запуститься й покаже причину.

| Змінна              | Опис                                                       | За замовчуванням |
| ------------------- | ---------------------------------------------------------- | ---------------- |
| `NODE_ENV`          | режим: `development`, `production` або `test`              | `development`    |
| `PORT`              | порт, на якому запускається сервер                         | `3000`           |
| `DATABASE_URL`      | рядок підключення до PostgreSQL (обов'язкова)              | немає            |
| `POSTGRES_PASSWORD` | пароль бази, його читає лише Docker Compose (обов'язкова)  | немає            |
| `JWT_SECRET`        | ключ підпису токенів, мінімум 32 символи (обов'язкова)     | немає            |
| `CORS_ORIGINS`      | дозволені адреси фронтенду через кому                      | немає            |
| `APP_URL`           | адреса фронтенду, на її основі будується посилання з листа | немає            |
| `SMTP_HOST`         | адреса SMTP-сервера (для локальної розробки `localhost`)   | немає            |
| `SMTP_PORT`         | порт SMTP-сервера (Mailpit: `1025`)                        | немає            |
| `MAIL_FROM`         | адреса відправника в листах                                | немає            |
| `S3_ENDPOINT`       | адреса S3-сервера                                          | немає            |
| `S3_REGION`         | регіон S3 (для локального сервера будь-яке значення)       | `us-east-1`      |
| `S3_BUCKET`         | назва бакета для фото                                      | немає            |
| `S3_ACCESS_KEY`     | ключ доступу до сховища (обов'язкова)                      | немає            |
| `S3_SECRET_KEY`     | секретний ключ сховища, мінімум 16 символів (обов'язкова)  | немає            |
| `S3_PUBLIC_URL`     | базова публічна адреса фото, без кінцевого `/`             | немає            |

Пароль у `POSTGRES_PASSWORD` і в `DATABASE_URL` має збігатися. Файл `.env` у git не потрапляє, у `.env.example` лежать лише заглушки.

## Тести

Тести використовують окрему базу `cars_test`, основна база `cars` не чіпається. Створити її один раз:

```bash
docker compose exec postgres psql -U cars -d cars -c "CREATE DATABASE cars_test OWNER cars;"
DATABASE_URL=postgresql://cars:ПАРОЛЬ@localhost:5432/cars_test yarn prisma migrate deploy
```

Якщо база вже існує, `CREATE DATABASE` видасть `already exists`, це безпечно. Міграції треба застосовувати після кожної нової міграції, інакше тести впадуть на відсутній таблиці.

Змінні для тестів беруться з `.env.test` (не в git). Шаблон із заглушками: `.env.test.example`. У `.env.test` обов'язково має бути `DATABASE_URL` на `cars_test`.

```bash
yarn test
```

`vitest.global-setup.ts` перед стартом перевіряє, що клієнт підключений саме до `cars_test`, і інакше зупиняє запуск. Ліміти запитів у тестах вимкнені, окремий тест вмикає їх через `RATE_LIMIT_TEST=on`.

## База даних

PostgreSQL та інші сервіси працюють у Docker-контейнерах, налаштування в `docker-compose.yml`.

```bash
docker compose up -d          # запустити сервіси у фоні
docker compose ps             # перевірити статус
docker compose logs postgres  # логи
docker compose stop           # зупинити, дані лишаються
docker compose down           # видалити контейнери, дані лишаються
docker compose down -v        # видалити контейнери І дані (обережно)
```

Дані зберігаються в Docker volume `postgres_data` (база) і `rustfs_data` (фото). Пароль Postgres застосовується лише при першому створенні тому: щоб його змінити, потрібно виконати `docker compose down -v` (це видалить дані).

Перед `down -v` варто перевірити `docker volume ls`: після переміщення папки проєкту Compose може створити новий том з іншим іменем.

## Довідник населених пунктів

Області, міста і села беруться з офіційного класифікатора КАТОТТГ (дамп `settlements.csv`, ліцензія CC BY 4.0, джерело: державні класифікатори України). Файл не зберігається в git.

1. Поклади файл у `data/settlements.csv` (папка `data/` в `.gitignore`).
2. Запусти імпорт:

```bash
yarn import:settlements
```

Імпорт пропускає дублі, повторний запуск безпечний. Усього близько 29,7 тисяч рядків. Назви населених пунктів неунікальні (є однакові села в різних областях), тому ключ — `code` з колонки `id` файлу.

Оголошення посилається на населений пункт через `settlementCode`. Область і район беруться з довідника, у самому оголошенні їх немає.

## Сховище фото

Фото зберігаються в S3-сумісному сховищі RustFS у бакеті `listings`. Бакет створюється вручну в консолі `http://localhost:9001`. Читання файлів публічне, запис і видалення доступні лише серверу з ключами.

Для кожного фото сервер створює три формати: `.avif`, `.webp` і `.jpg` (fallback). У базі зберігається базове ім'я без розширення (`listingId/uuid`), адреси збираються з `S3_PUBLIC_URL`.

Обкладинка оголошення це фото з `position = 0`. Змінити її можна ендпоінтом `PATCH`, а видалення фото перенумеровує залишки.

## Листи

Локально листи не надсилаються назовні: Mailpit ловить їх і показує в веб-інтерфейсі `http://localhost:8025`. Для продакшену SMTP-налаштування замінюються змінними оточення.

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

| Команда                   | Опис                                                  |
| ------------------------- | ----------------------------------------------------- |
| `yarn dev`                | запуск у режимі розробки (watch)                      |
| `yarn build`              | збірка TypeScript у `dist/`                           |
| `yarn start`              | запуск зібраного коду                                 |
| `yarn test`               | запуск тестів на `cars_test`                          |
| `yarn import:settlements` | імпорт довідника населених пунктів з `data/`          |
| `yarn lint`               | перевірка коду лінтером Biome                         |
| `yarn format`             | форматування коду                                     |
| `yarn check`              | форматування, лінт і сортування імпортів              |

## Ендпоінти

| Метод  | URL                                    | Доступ          | Опис                                                               |
| ------ | -------------------------------------- | --------------- | ------------------------------------------------------------------ |
| GET    | `/health`                              | публічний       | перевірка роботи API                                               |
| GET    | `/api/v1/ping`                         | публічний       | повертає `pong` і поточний час                                     |
| POST   | `/api/v1/auth/register`                | публічний       | реєстрація нового користувача                                      |
| POST   | `/api/v1/auth/login`                   | публічний       | вхід, повертає JWT-токен                                           |
| GET    | `/api/v1/auth/me`                      | з токеном       | поточний користувач                                                |
| POST   | `/api/v1/auth/forgot-password`         | публічний       | надсилає лист зі способом скидання пароля                          |
| POST   | `/api/v1/auth/reset-password`          | публічний       | встановлює новий пароль за токеном з листа                         |
| GET    | `/api/v1/settlements?q=...`            | публічний       | пошук населених пунктів (від 2 символів, до 20 результатів)        |
| GET    | `/api/v1/settlements/oblasts`          | публічний       | список областей                                                    |
| GET    | `/api/v1/listings`                     | публічний       | список активних оголошень з обкладинкою                            |
| GET    | `/api/v1/listings/moderation`          | модератор/адмін | список прихованих оголошень                                        |
| GET    | `/api/v1/listings/:id`                 | публічний       | одне оголошення з контактами автора (приховані лише для модерації) |
| POST   | `/api/v1/listings`                     | з токеном       | створити оголошення (див. «Поля оголошення»)                       |
| PATCH  | `/api/v1/listings/:id`                 | автор або адмін | змінити оголошення (будь-які поля, крім статусу `HIDDEN`)          |
| PATCH  | `/api/v1/listings/:id/moderation`      | модератор/адмін | приховати (`HIDDEN`) або повернути (`ACTIVE`) оголошення           |
| DELETE | `/api/v1/listings/:id`                 | автор або адмін | видалити оголошення разом з фото                                   |
| POST   | `/api/v1/listings/:id/images`          | автор або адмін | додати фото (multipart, поле `images`)                             |
| PATCH  | `/api/v1/listings/:id/images/:imageId` | автор або адмін | зробити фото обкладинкою                                           |
| DELETE | `/api/v1/listings/:id/images/:imageId` | автор або адмін | видалити одне фото                                                 |
| POST   | `/api/v1/listings/:id/reports`         | з токеном       | поскаржитися на оголошення                                         |

Захищені ендпоінти вимагають заголовок `Authorization: Bearer <токен>`.

Приклад:

```bash
curl -X POST localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@mail.com","password":"secret123"}'
```

Кирилицю в query-параметрах у `curl` треба кодувати: `curl -G localhost:3000/api/v1/settlements --data-urlencode "q=київ"`. Браузер і `fetch` кодують самі.

### Ролі

- `USER`: звичайний користувач, керує своїми оголошеннями.
- `MODERATOR`: бачить приховані оголошення, приховує і повертає їх.
- `ADMIN`: усе вище, і може змінювати чужі оголошення.

Роль береться з бази при кожному запиті, тож зміна ролі діє одразу.

Статус `HIDDEN` автор не може ні поставити, ні зняти, і не може редагувати приховане оголошення. Це робить тільки модерація.

### Поля оголошення

Обов'язкові для всіх категорій: `title`, `description`, `price`, `brand`, `model`, `year`, `mileage`, `fuelType`, `plateNumber` (держномер), `settlementCode`.

Категорія `category`: `CAR` (за замовчуванням), `MOTORCYCLE`, `TRUCK`, `BUS`. Для легкових (`CAR`) обов'язкові `transmission` і `bodyType`. Для мотоциклів, вантажних і автобусів вони не потрібні.

Об'єм двигуна `engineVolume` обов'язковий для всіх видів палива, крім `ELECTRIC`. Для електро обов'язковий запас ходу `batteryRange`.

Якщо `isImported = true`, обов'язкова країна пригону `importCountry`. Прапорець `isCustomsCleared` (розмитнено) має сенс лише для пригнаних авто.

Необов'язкові: `color`, `isNew` (нове або вживане), `hasGasEquipment` (ГБО), `currency` (за замовчуванням `USD`).

### Відновлення пароля

1. Клієнт надсилає `POST /api/v1/auth/forgot-password` з `{"email": "..."}`. Відповідь завжди `202` з однаковим текстом, незалежно від того, чи є такий email. Це не дає перебором дізнатися, хто зареєстрований.
2. Якщо email існує, на пошту йде лист із посиланням `APP_URL/reset-password?token=...`. Токен діє 30 хвилин і використовується один раз. У базі зберігається лише його хеш.
3. Клієнт надсилає `POST /api/v1/auth/reset-password` з `{"token": "...", "password": "..."}`. Пароль має бути від 8 символів.

Після зміни пароля всі токени, видані раніше, відкликаються: `401 Token revoked, please log in again`.

### Обмеження запитів (rate limit)

- Загальний ліміт на `/api/v1`: 300 запитів за 15 хвилин з однієї IP.
- Логін: 10 запитів за 15 хвилин.
- Скидання пароля і скарги: 20 запитів за годину.

При перевищенні відповідь `429 Too Many Requests`. Лічильник зберігається в пам'яті процесу, тож після перезапуску `yarn dev` обнуляється.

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

### Скарги на оголошення

`POST /api/v1/listings/:id/reports` з тілом `{"reason": "SPAM"}`. Причини: `SPAM`, `FRAUD`, `WRONG_INFO`, `OTHER`.

- Скаржитись можна один раз на оголошення.
- Власне оголошення скаргою позначити не можна (`400`).
- Коли скарг стає 3, оголошення автоматично переходить у статус `HIDDEN`: зникає зі списку й віддає `404` для всіх, крім модераторів і адмінів.

### Список оголошень

`GET /api/v1/listings` приймає параметри в query-рядку. Усі необов'язкові.

| Параметр               | Опис                                                                              |
| ---------------------- | --------------------------------------------------------------------------------- |
| `page`                 | сторінка, від 1 (за замовчуванням 1)                                              |
| `limit`                | оголошень на сторінці, від 1 до 50 (за замовчуванням 20)                          |
| `brand`                | марка, без урахування регістру                                                    |
| `model`                | модель, без урахування регістру                                                   |
| `settlementCode`       | населений пункт з довідника                                                       |
| `category`             | `CAR`, `MOTORCYCLE`, `TRUCK`, `BUS`                                               |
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
├── data/                        # довідник settlements.csv (не в git)
├── prisma/
│   ├── migrations/              # історія змін бази (SQL)
│   └── schema.prisma            # моделі даних
├── scripts/
│   └── import-settlements.ts    # імпорт довідника в базу
├── src/
│   ├── config/
│   │   └── env.ts               # валідація змінних оточення (Zod)
│   ├── generated/               # згенерований Prisma Client (не в git)
│   ├── lib/
│   │   ├── http-error.ts        # помилка з HTTP-статусом
│   │   ├── image.ts             # перевірка типу і створення варіантів фото (sharp)
│   │   ├── jwt.ts               # видача й перевірка токенів
│   │   ├── mailer.ts            # відправка листів (nodemailer)
│   │   ├── password.ts          # хешування паролів
│   │   ├── prisma.ts            # спільний екземпляр Prisma Client
│   │   ├── s3.ts                # клієнт S3 і функції завантаження й видалення
│   │   └── tokens.ts            # генерація і хешування токенів скидання
│   ├── middleware/
│   │   ├── auth.ts              # перевірка токена і відкликання після зміни пароля
│   │   ├── error-handler.ts     # єдиний обробник помилок
│   │   ├── rate-limit.ts        # обмеження запитів (express-rate-limit)
│   │   ├── upload.ts            # приймання файлів (multer)
│   │   └── validate.ts          # валідація тіла запиту через Zod
│   ├── modules/
│   │   ├── auth/                # реєстрація, логін, відновлення пароля
│   │   ├── listings/            # оголошення, модерація, фото, скарги
│   │   └── settlements/         # довідник населених пунктів: пошук і області
│   ├── types/
│   │   └── express.d.ts         # розширення типу Request
│   ├── app.test.ts              # базові тести ендпоінтів
│   ├── app.ts                   # налаштування Express
│   └── server.ts                # запуск сервера
├── docker-compose.yml           # PostgreSQL, RustFS і Mailpit у контейнерах
├── prisma.config.ts             # конфіг Prisma CLI
├── vitest.config.ts             # конфіг тестів
├── vitest.global-setup.ts       # перевірка, що тести йдуть у cars_test
├── .env.example                 # шаблон змінних оточення
└── .env.test.example            # шаблон змінних для тестів
```
