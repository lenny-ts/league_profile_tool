export interface ProfilePreset {
    id: string;
    name: string;
    bio: string | null;
    availability: string | null;
    iconId: string | null;
    backgroundId: string | null;
    tokens: string | null;
    title?: string | null;
    bannerAccent?: string | null;
    crestBorder?: string | null;
}

const textFields = ['bio', 'availability', 'iconId', 'backgroundId', 'tokens', 'title', 'bannerAccent', 'crestBorder'] as const;
const supportedAvailability = new Set(['chat', 'away', 'dnd', 'offline', 'mobile']);

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isId(value: string): boolean {
    return /^\d+$/.test(value) && Number.isSafeInteger(Number(value));
}

function validTokens(value: string): boolean {
    try {
        const tokens: unknown = JSON.parse(value);
        return Array.isArray(tokens) && tokens.length <= 3 && tokens.every(id => Number.isSafeInteger(id) && id >= 0);
    } catch {
        return false;
    }
}

export function readPresetBackup(text: string) {
    const backup: unknown = JSON.parse(text);
    if (!isRecord(backup) || backup.version !== 1 || !Array.isArray(backup.presets)) {
        throw new Error('Expected a League Profile Tool preset backup (version 1).');
    }

    const presets: ProfilePreset[] = [];
    const errors: string[] = [];
    const seen = new Set<string>();
    let duplicates = 0;

    for (const [index, entry] of backup.presets.entries()) {
        if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id.trim()
            || typeof entry.name !== 'string' || !entry.name.trim()) {
            errors.push(`Entry ${index + 1}: requires a preset ID and name.`);
            continue;
        }

        const invalid = textFields.filter(field => {
            const value = entry[field];
            if (value === null || value === undefined) return false;
            if (typeof value !== 'string') return true;
            if (field === 'availability') return !supportedAvailability.has(value);
            if (field === 'iconId' || field === 'backgroundId') return !isId(value);
            if (field === 'tokens') return !validTokens(value);
            return false;
        });
        if (invalid.length) {
            errors.push(`Entry ${index + 1} (${entry.name}): invalid ${invalid.join(', ')}.`);
            continue;
        }

        if (seen.has(entry.id)) {
            duplicates++;
            continue;
        }
        seen.add(entry.id);
        const values = Object.fromEntries(textFields.map(field => [field, entry[field] ?? null])) as Pick<ProfilePreset, typeof textFields[number]>;
        presets.push({ id: entry.id, name: entry.name, ...values });
    }
    return { presets, errors, duplicates };
}
