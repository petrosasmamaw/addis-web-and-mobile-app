import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { config } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

const fileSize = config.MAX_IMAGE_SIZE_MB * 1024 * 1024;

/** multipart field `image`, one file. */
export const singleImage = multer({ storage: multer.memoryStorage(), limits: { fileSize, files: 1 } }).single('image');

/** multipart field `images` (or `images[]`, both spellings are common in FormData), up to `max` files. */
export function imageArray(max: number) {
  const parse = multer({ storage: multer.memoryStorage(), limits: { fileSize, files: max } }).any();
  return (req: Request, res: Response, next: NextFunction) => {
    parse(req, res, (err?: unknown) => {
      if (err) return next(err);
      const stray = filesOf(req).find((f) => f.fieldname !== 'images' && f.fieldname !== 'images[]');
      if (stray) {
        return next(
          AppError.validation('Unexpected file field', [{ field: stray.fieldname, message: 'Send images as "images"' }]),
        );
      }
      next();
    });
  };
}

/** The files parsed by imageArray. */
export function filesOf(req: Request): Express.Multer.File[] {
  return Array.isArray(req.files) ? req.files : [];
}

/** The file parsed by singleImage, as a list (empty when none was sent). */
export function fileOf(req: Request): Express.Multer.File[] {
  return req.file ? [req.file] : [];
}
