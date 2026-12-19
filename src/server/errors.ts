import type { Response } from 'express';
import type { ApiErrorBody, ApiErrorCode } from '../lib/schemas.ts';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly details?: unknown;

  constructor(statusCode: number, code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function redactSensitiveString(value: string): string {
  return value
    .replace(/(sk-[a-zA-Z0-9_-]{8,})/g, 'sk-***REDACTED***')
    .replace(/(AIza[a-zA-Z0-9_-]{8,})/g, 'AIza***REDACTED***')
    .replace(/(re_[a-zA-Z0-9_-]{8,})/g, 're_***REDACTED***')
    .replace(/(sb_secret_[a-zA-Z0-9_-]{8,})/g, 'sb_secret_***REDACTED***')
    .replace(/(sbp_[a-zA-Z0-9_-]{8,})/g, 'sbp_***REDACTED***')
    .replace(/(eyJ[a-zA-Z0-9_-]{12,}\.[a-zA-Z0-9_-]{12,}\.[a-zA-Z0-9_-]*)/g, 'jwt***REDACTED***')
    .replace(/(Bearer\s+[a-zA-Z0-9._-]{8,})/gi, 'Bearer ***REDACTED***')
    .replace(/([?&](?:apikey|api_key|token|key)=)[^&\s]+/gi, '$1***REDACTED***')
    .replace(/([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '***@$2');
}

function sanitizeMeta(meta: unknown): unknown {
  if (meta === null || meta === undefined) return undefined;
  if (typeof meta === 'string') return redactSensitiveString(meta);
  if (typeof meta === 'number' || typeof meta === 'boolean') return meta;
  if (Array.isArray(meta)) return meta.map(sanitizeMeta);
  if (meta instanceof Error) {
    return {
      name: meta.name,
      message: redactSensitiveString(meta.message),
    };
  }
  if (typeof meta === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(meta as Record<string, unknown>)) {
      if (/key|secret|token|password|authorization|email|notes/i.test(k)) {
        out[k] = typeof v === 'string' && k.toLowerCase() === 'email' ? redactSensitiveString(v) : '***REDACTED***';
      } else {
        out[k] = sanitizeMeta(v);
      }
    }
    return out;
  }
  return String(meta);
}

export function safeLog(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta?: Record<string, unknown>,
): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event: redactSensitiveString(event),
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function sendError(res: Response, err: unknown): Response<ApiErrorBody> {
  if (err instanceof AppError) {
    const body: ApiErrorBody = {
      error: err.message,
      code: err.code,
      ...(err.details !== undefined ? { details: err.details } : {}),
    };
    return res.status(err.statusCode).json(body);
  }

  safeLog('error', 'Unhandled API error', { err });
  return res.status(500).json({
    error: 'An unexpected server error occurred.',
    code: 'INTERNAL_ERROR',
  } satisfies ApiErrorBody);
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  upstreamLabel: string,
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AppError(
        504,
        'UPSTREAM_TIMEOUT',
        `${upstreamLabel} timed out after ${Math.round(timeoutMs / 1000)}s.`,
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
