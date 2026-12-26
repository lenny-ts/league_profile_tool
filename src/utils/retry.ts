const DEFAULT_MAX_RETRIES = 3;
const BASE_DELAY_MS = 200;

function isRetryableError(error: unknown): boolean {
    const msg = String(error).toLowerCase();
    if (msg.includes("not connected")) return false;
    if (msg.includes("endpoint not allowed")) return false;
    if (msg.includes("invalid endpoint")) return false;
    if (msg.includes("invalid method")) return false;
    if (msg.includes("league client session changed")) return false;
    if (msg.includes("league of legends is not running")) return false;
    const status = Number(/\blcu error (\d{3})\b/.exec(msg)?.[1]);
    if (status >= 400 && status < 500 && status !== 408 && status !== 429) return false;
    return true;
}

export async function withRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = DEFAULT_MAX_RETRIES
): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await operation();
        } catch (err) {
            lastError = err;
            if (attempt >= maxRetries || !isRetryableError(err)) throw err;
            const delay = BASE_DELAY_MS * Math.pow(2, attempt);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
    throw lastError;
}
