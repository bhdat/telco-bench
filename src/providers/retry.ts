import { ProviderHttpError } from "./types.js";

export const DEFAULT_MAX_RETRIES = 5;
export const DEFAULT_BASE_DELAY_MS = 500;

const MAX_RETRY_DELAY_THRESHOLD_MS = 120_000;
const MAX_RETRY_WAIT_MS = 65_000;
const RETRY_DELAY_BUFFER_MS = 1_000;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
}

function extractRawRetryDelaySeconds(message: string): number | null {
  const jsonMatch = message.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (jsonMatch?.[1] !== undefined) {
    return Number(jsonMatch[1]);
  }
  const textMatch = message.match(/please retry in\s+(\d+(?:\.\d+)?)s/i);
  if (textMatch?.[1] !== undefined) {
    return Number(textMatch[1]);
  }
  return null;
}

export function parseRetryDelayMs(err: unknown): number | null {
  if (!(err instanceof ProviderHttpError)) {
    return null;
  }
  const seconds = extractRawRetryDelaySeconds(err.message);
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return null;
  }
  const rawMs = seconds * 1000;
  if (rawMs > MAX_RETRY_DELAY_THRESHOLD_MS) {
    return null;
  }
  return Math.min(Math.ceil(rawMs) + RETRY_DELAY_BUFFER_MS, MAX_RETRY_WAIT_MS);
}

export function isRetryableError(err: unknown): boolean {
  if (err instanceof ProviderHttpError) {
    if (err.status === 429) {
      if (/perday/i.test(err.message)) {
        return false;
      }
      const rawSeconds = extractRawRetryDelaySeconds(err.message);
      if (
        rawSeconds !== null &&
        rawSeconds * 1000 > MAX_RETRY_DELAY_THRESHOLD_MS
      ) {
        return false;
      }
      return true;
    }
    return err.status >= 500 && err.status <= 599;
  }
  if (err instanceof TypeError) {
    // Node fetch throws TypeError on transient network/DNS/socket errors
    return true;
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("econnreset") ||
      msg.includes("etimedout") ||
      msg.includes("econnrefused") ||
      msg.includes("fetch failed") ||
      msg.includes("network")
    );
  }
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries || !isRetryableError(err)) {
        throw err;
      }
      const backoffDelay = baseDelayMs * Math.pow(2, attempt);
      const parsedDelay = parseRetryDelayMs(err);
      const delayMs =
        parsedDelay !== null
          ? Math.max(backoffDelay, parsedDelay)
          : backoffDelay;
      await sleep(delayMs);
    }
  }

  throw lastError;
}
