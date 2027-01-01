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
    res.status(err.status).json({
      ...(err.code && { code: err.code }),
      message: err.message,
    });
    return;
  }

  if (err instanceof z.ZodError) {
    res.status(400).json({
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      errors: z.flattenError(err).fieldErrors,
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({ code: 'UPLOAD_FAILED', message: err.message });
    return;
  }

  console.error(err);
  res
    .status(500)
    .json({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
}
