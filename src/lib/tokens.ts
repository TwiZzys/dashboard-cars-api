import { createHash, randomBytes } from 'node:crypto';

// 32 випадкові байти: вгадати неможливо, у посиланні вони вміщаються як base64url
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

// Для випадкового токена достатньо звичайного SHA-256 (argon2 тут не потрібен,
// він для коротких людських паролів, які легко перебрати)
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
