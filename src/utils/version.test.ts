import { describe, it, expect } from 'vitest';
import { compareVersions, isUpdateAvailable } from './version';

describe('version comparison', () => {
    it('detects when the published version is newer', () => {
        expect(isUpdateAvailable('1.3.7', '1.4.0')).toBe(true);
        expect(isUpdateAvailable('2.9.0', '2.10.0')).toBe(true);
        expect(isUpdateAvailable('v2.9.0', 'v2.10.0')).toBe(true);
        expect(isUpdateAvailable('2.1.0-beta.1', '2.1.0')).toBe(true);
    });

    it('returns false when versions are equal', () => {
        expect(isUpdateAvailable('2.10.0', '2.10.0')).toBe(false);
        expect(isUpdateAvailable('2.10.0', 'v2.10.0')).toBe(false);
    });

    it('returns false when the installed version is newer than the published release', () => {
        expect(isUpdateAvailable('2.10.0', '2.9.0')).toBe(false);
        expect(isUpdateAvailable('2.2.0', '2.1.0')).toBe(false);
        expect(isUpdateAvailable('2.1.0', '2.1.0-rc.1')).toBe(false);
    });

    it('returns false for empty or unparseable version strings', () => {
        expect(isUpdateAvailable('2.1.0', '')).toBe(false);
        expect(isUpdateAvailable('', '2.1.0')).toBe(false);
        expect(isUpdateAvailable('2.1.0', 'invalid')).toBe(false);
        expect(isUpdateAvailable('2.1.0', '2.10.0-beta..1')).toBe(false);
        expect(compareVersions('invalid', '2.1.0')).toBeNull();
    });

    it('compares large numeric identifiers exactly and ignores build metadata', () => {
        expect(isUpdateAvailable('2.1.0-beta.9007199254740992', '2.1.0-beta.9007199254740993')).toBe(true);
        expect(isUpdateAvailable('2.1.0+local', '2.1.0+published')).toBe(false);
    });
});
