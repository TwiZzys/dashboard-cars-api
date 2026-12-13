import express from 'express';

import { errorHandler } from './middleware/error-handler.js';
import { authRouter } from './modules/auth/auth.routes.js';

export const app = express();

app.disable('x-powered-by');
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

app.use(errorHandler);
