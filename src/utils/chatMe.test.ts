import { describe, expect, it, vi } from 'vitest';
import { patchChatLol } from './chatMe';

describe('patchChatLol', () => {
    it('merges requested fields into an existing JSON string lol payload and sends PUT', async () => {
        const lcuRequest = vi.fn(async (method: string) => {
            if (method === 'GET') {
                return { lol: JSON.stringify({ rankedLeagueTier: 'GOLD', challengeCrystalLevel: 'MASTER' }) };
            }
            return {};
        });

        const updated = await patchChatLol(lcuRequest, (current) => ({
            ...current,
            rankedLeagueTier: 'DIAMOND',
        }));

        expect(updated).toEqual({
            rankedLeagueTier: 'DIAMOND',
            challengeCrystalLevel: 'MASTER',
        });
        expect(lcuRequest).toHaveBeenCalledTimes(2);
        expect(lcuRequest).toHaveBeenNthCalledWith(1, 'GET', '/lol-chat/v1/me');
        expect(lcuRequest).toHaveBeenNthCalledWith(2, 'PUT', '/lol-chat/v1/me', {
            lol: {
                rankedLeagueTier: 'DIAMOND',
                challengeCrystalLevel: 'MASTER',
            },
        });
    });

    it('merges requested fields into an existing object lol payload and handles an empty object', async () => {
        const lcuRequest = vi.fn(async (method: string) => {
            if (method === 'GET') {
                return { lol: { backgroundSkinId: '1001' } };
            }
            return {};
        });

        const updated = await patchChatLol(lcuRequest, (current) => ({
            ...current,
            regalia: 'banner',
        }));

        expect(updated).toEqual({ backgroundSkinId: '1001', regalia: 'banner' });
        expect(lcuRequest).toHaveBeenCalledTimes(2);

        const emptyReq = vi.fn(async (method: string) => (method === 'GET' ? { lol: {} } : {}));
        const fromEmpty = await patchChatLol(emptyReq, (current) => ({ ...current, regalia: 'crest' }));
        expect(fromEmpty).toEqual({ regalia: 'crest' });
        expect(emptyReq).toHaveBeenCalledTimes(2);
    });

    it('rejects incomplete chat responses without issuing PUT', async () => {
        for (const response of [{}, { status: 'success' }, { data: 'not JSON' }, { lol: null }, { lol: '' }]) {
            const request = vi.fn(async () => response);
            await expect(patchChatLol(request, (current) => ({ ...current, regalia: 'crest' }))).rejects.toThrow();
            expect(request).toHaveBeenCalledTimes(1);
        }
    });

    it('rejects without issuing PUT when GET fails', async () => {
        const lcuRequest = vi.fn(async (method: string) => {
            if (method === 'GET') {
                throw new Error('LCU unavailable');
            }
            return {};
        });

        await expect(
            patchChatLol(lcuRequest, (current) => ({ ...current, rankedLeagueTier: 'DIAMOND' }))
        ).rejects.toThrow('LCU unavailable');

        expect(lcuRequest).toHaveBeenCalledTimes(1);
        expect(lcuRequest).toHaveBeenCalledWith('GET', '/lol-chat/v1/me');
    });

    it('rejects without issuing PUT when lol contains invalid JSON or non-object JSON', async () => {
        const badJsonReq = vi.fn(async (method: string) => {
            if (method === 'GET') {
                return { lol: '{not-valid-json' };
            }
            return {};
        });

        await expect(
            patchChatLol(badJsonReq, (current) => ({ ...current, rankedLeagueTier: 'DIAMOND' }))
        ).rejects.toThrow();
        expect(badJsonReq).toHaveBeenCalledTimes(1);

        const arrayJsonReq = vi.fn(async (method: string) => {
            if (method === 'GET') {
                return { lol: '[1,2,3]' };
            }
            return {};
        });

        await expect(
            patchChatLol(arrayJsonReq, (current) => ({ ...current, rankedLeagueTier: 'DIAMOND' }))
        ).rejects.toThrow();
        expect(arrayJsonReq).toHaveBeenCalledTimes(1);

        const nullResReq = vi.fn(async (method: string) => (method === 'GET' ? null : {}));
        await expect(
            patchChatLol(nullResReq, (current) => ({ ...current, rankedLeagueTier: 'DIAMOND' }))
        ).rejects.toThrow();
        expect(nullResReq).toHaveBeenCalledTimes(1);
    });

    it('keeps mutex usable for subsequent calls after a rejected read', async () => {
        const failingReq = vi.fn(async () => {
            throw new Error('transient error');
        });
        await expect(patchChatLol(failingReq, (c) => c)).rejects.toThrow('transient error');

        const okReq = vi.fn(async (method: string) => (method === 'GET' ? { lol: { a: '1' } } : {}));
        const res = await patchChatLol(okReq, (c) => ({ ...c, b: '2' }));
        expect(res).toEqual({ a: '1', b: '2' });
        expect(okReq).toHaveBeenCalledTimes(2);
    });
});
