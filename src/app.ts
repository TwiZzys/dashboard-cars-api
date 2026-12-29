import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { apiLimiter } from './middleware/rate-limit.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { chatRouter } from './modules/chat/chat.routes.js';
import { dealersRouter } from './modules/dealers/dealers.routes.js';
import { listingsRouter } from './modules/listings/listings.routes.js';
import { settlementsRouter } from './modules/settlements/settlements.routes.js';

export const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGINS,
    credentials: true,
  }),
);
app.disable('x-powered-by');
app.use('/api/v1', apiLimiter);
app.use(express.json()); // дозволяє читати JSON з тіла запиту

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/v1/ping', (_req, res) => {
  res.json({
    message: 'pong',
    time: new Date().toISOString(),
  });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/listings', listingsRouter);

app.use('/api/v1/settlements', settlementsRouter);

app.use('/api/v1/dealers', dealersRouter);

app.use('/api/v1', chatRouter);

app.use(errorHandler);
