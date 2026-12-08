import { invoke } from '@tauri-apps/api/core';
import { SAVED_CUSTOM_BACKGROUND_KEY } from '../storageKeys';

export async function disableCustomBackground(): Promise<void> {
    await invoke('clear_custom_background', { allowMissing: true });
    localStorage.removeItem(SAVED_CUSTOM_BACKGROUND_KEY);
}
