import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';

import { HttpError } from '../lib/http-error.js';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message });
    return;
  }

  if (err instanceof z.ZodError) {
    res.status(400).json({
      message: 'Validation failed',
      errors: z.flattenError(err).fieldErrors,
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({ message: err.message });
    return;
  }

  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
}
