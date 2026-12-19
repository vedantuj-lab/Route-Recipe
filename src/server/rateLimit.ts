import type { Request } from 'express';
import { dbIncrementActionCounter } from './db.ts';
import { AppError } from './errors.ts';

export async function enforceRateLimit(
  req: Request,
  bucket: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<void> {
  const clientIp = req.ip || 'unknown';
  const counterKey = `${bucket}:${clientIp}`;
  const { hitCount } = await dbIncrementActionCounter(counterKey, windowSeconds);
  if (hitCount > maxRequests) {
    throw new AppError(
      429,
      'RATE_LIMIT_EXCEEDED',
      `Rate limit exceeded for ${bucket}. Please wait ${windowSeconds}s and try again.`,
    );
  }
}
