import express from 'express';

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
