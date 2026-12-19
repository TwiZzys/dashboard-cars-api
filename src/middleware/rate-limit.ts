import { rateLimit } from 'express-rate-limit';

const isTest = process.env.NODE_ENV === 'test';

const tooMany = { message: 'Too many requests, try again later' };

// загальний ліміт для всього API
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  skip: () => isTest,
});

// логін: жорсткий захист від підбору паролів
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  skip: () => isTest,
});

// скидання пароля і скарги: помірний ліміт проти спаму
export const sensitiveLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
  skip: () => isTest,
});
