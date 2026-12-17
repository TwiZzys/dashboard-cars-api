import nodemailer from 'nodemailer';

import { env } from '../config/env.js';

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: false,
});

export async function sendPasswordResetEmail(to: string, link: string) {
  await transport.sendMail({
    from: env.MAIL_FROM,
    to,
    subject: 'Скидання пароля',
    text: `Щоб задати новий пароль, перейдіть за посиланням (діє 30 хвилин):\n${link}\n\nЯкщо це були не ви, просто проігноруйте лист.`,
  });
}
