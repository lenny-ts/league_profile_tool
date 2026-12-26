import { describe, expect, it, vi } from 'vitest';
import { withRetry } from './retry';

describe('LCU retries', () => {
    it('propagates a 404 immediately', async () => {
        const error = 'LCU Error 404 Not Found: no lobby';
        const request = vi.fn().mockRejectedValue(error);
        await expect(withRetry(request)).rejects.toBe(error);
        expect(request).toHaveBeenCalledTimes(1);
    });

    it.each([408, 429, 503])('retries HTTP %i with backoff', async status => {
        vi.useFakeTimers();
        try {
            const request = vi.fn()
                .mockRejectedValueOnce(`LCU Error ${status}: temporary failure`)
                .mockRejectedValueOnce(`LCU Error ${status}: temporary failure`)
                .mockResolvedValue('ok');
            const result = withRetry(request);
            await vi.advanceTimersByTimeAsync(199);
            expect(request).toHaveBeenCalledTimes(1);
            await vi.advanceTimersByTimeAsync(1);
            expect(request).toHaveBeenCalledTimes(2);
            await vi.advanceTimersByTimeAsync(400);
            await expect(result).resolves.toBe('ok');
        } finally {
            vi.useRealTimers();
        }
    });
});
