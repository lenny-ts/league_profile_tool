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
        if (parsed) {
            delete parsed[LASTFM_KEY_FIELD];
            copy[MUSIC_BIO_SETTINGS_KEY] = JSON.stringify(parsed);
        }
    }
    return copy;
}

/** Keep the stored Last.fm API key when an imported backup does not include one. */
export function keepStoredLastFmKey(key: string, importedValue: string | null, existingValue: string | null): string | null {
    if (key !== MUSIC_BIO_SETTINGS_KEY || typeof importedValue !== 'string' || typeof existingValue !== 'string') {
        return importedValue;
    }
    const imported = parseSettingsObject(importedValue);
    if (!imported) return importedValue;

    const importedKey = imported[LASTFM_KEY_FIELD];
    if (typeof importedKey === 'string' && importedKey.trim() !== '') {
        return importedValue;
    }

    const existing = parseSettingsObject(existingValue);
    const existingKey = existing?.[LASTFM_KEY_FIELD];
    if (typeof existingKey !== 'string' || existingKey.trim() === '') return importedValue;

    return JSON.stringify({ ...imported, [LASTFM_KEY_FIELD]: existingKey });
}
