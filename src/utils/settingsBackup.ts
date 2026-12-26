import { MUSIC_BIO_SETTINGS_KEY } from '../storageKeys';

const LASTFM_KEY_FIELD = 'lastfmApiKey';

function parseSettingsObject(value: string): Record<string, unknown> | null {
    try {
        const parsed: unknown = JSON.parse(value);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
        return parsed as Record<string, unknown>;
    } catch {
        return null;
    }
}

/** Return a copy of the exported settings with the Last.fm API key removed. */
export function stripSecretsForExport(data: Record<string, string | null>): Record<string, string | null> {
    const copy = { ...data };
    const musicBio = copy[MUSIC_BIO_SETTINGS_KEY];
    if (typeof musicBio === 'string') {
        const parsed = parseSettingsObject(musicBio);
        delete parsed?.[LASTFM_KEY_FIELD];
        copy[MUSIC_BIO_SETTINGS_KEY] = parsed ? JSON.stringify(parsed) : null;
    }
    return copy;
}

/** Keep the stored Last.fm API key when an imported backup does not include one. */
export function keepStoredLastFmKey(importedValue: string | null, existingValue: string | null): string | null {
    const imported = importedValue === null ? {} : parseSettingsObject(importedValue);
    if (!imported) return existingValue;

    const importedKey = imported[LASTFM_KEY_FIELD];
    if (typeof importedKey === 'string' && importedKey.trim() !== '') {
        return importedValue;
    }

    const existing = existingValue === null ? null : parseSettingsObject(existingValue);
    const existingKey = existing?.[LASTFM_KEY_FIELD];
    if (typeof existingKey !== 'string' || existingKey.trim() === '') return importedValue;

    return JSON.stringify({ ...imported, [LASTFM_KEY_FIELD]: existingKey });
}
