import { AUTO_ENFORCE_CATEGORIES_KEY, SAVED_AUTO_ENFORCE_KEY, SAVED_ENFORCE_OFFLINE_KEY } from '../storageKeys';

export const AUTO_ENFORCE_CATEGORIES = {
    status: 'Bio & status',
    icon: 'Profile icon',
    tokens: 'Tokens & title',
    rank: 'Rank & challenge stats',
    background: 'Profile background',
};

export type AutoEnforceCategory = keyof typeof AUTO_ENFORCE_CATEGORIES;

export function isAutoEnforceEnabled(): boolean {
    return localStorage.getItem(SAVED_AUTO_ENFORCE_KEY) === 'true'
        || localStorage.getItem(SAVED_ENFORCE_OFFLINE_KEY) === 'true';
}

export function readAutoEnforceCategories(): Partial<Record<AutoEnforceCategory, boolean>> {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(AUTO_ENFORCE_CATEGORIES_KEY) ?? '{}');
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            return value;
        }
    } catch { /* Older settings have no category preferences. */ }
    return {};
}
