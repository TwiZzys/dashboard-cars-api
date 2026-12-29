import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

// у тестах ліміт вимкнений, якщо явно не ввімкнено RATE_LIMIT_TEST=on
const skipInTests = () =>
  process.env.NODE_ENV === 'test' && process.env.RATE_LIMIT_TEST !== 'on';

const tooMany = { message: 'Too many requests, try again later' };

// загальний ліміт для всього API
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  skip: skipInTests,
});

// логін: жорсткий захист від підбору паролів
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  skip: skipInTests,
});

// скидання пароля і скарги: помірний ліміт проти спаму
export const sensitiveLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTests,
});

export const viewLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  skip: skipInTests,
});

// ліміт на відправку повідомлень: ключ по користувачу, без токена — по IP
export const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.user ? `user:${req.user.userId}` : ipKeyGenerator(req.ip ?? ''),
  message: { message: 'Too many messages, try again later' },
  skip: skipInTests,
});
