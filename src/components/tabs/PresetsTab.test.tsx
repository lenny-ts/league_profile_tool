import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import PresetsTab from './PresetsTab';
import {
    SAVED_AVAILABILITY_KEY,
    SAVED_BIO_KEY,
    SAVED_ICON_KEY,
    SAVED_BACKGROUND_KEY,
    SAVED_CUSTOM_BACKGROUND_KEY,
    SAVED_TOKENS_KEY,
    SAVED_TITLE_KEY
} from '../../storageKeys';

// Mock Tauri invoke
vi.mock('@tauri-apps/api/core', () => ({
    invoke: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(), save: vi.fn() }));

import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';

describe('PresetsTab', () => {
    const mockLcu = { sessionId: 1234 };
    const mockShowToast = vi.fn();
    const mockAddLog = vi.fn();
    const mockLcuRequest = vi.fn();

    const mockPresets = [
        {
            id: 'preset-1',
            name: 'Classic Solo Queue',
            bio: 'Tryharding',
            availability: 'dnd',
            iconId: '500',
            backgroundId: '266000',
            tokens: '[1,2,3]',
            title: 'Challenger',
            bannerAccent: '3',
            crestBorder: '5'
        }
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        vi.mocked(invoke).mockResolvedValue(JSON.stringify(mockPresets));
        mockLcuRequest.mockImplementation((method: string, endpoint: string) => {
            if (method === 'GET' && endpoint.includes('summary-player-data')) {
                return Promise.resolve({ bannerAccent: '3', crestBorder: '5', prestigeCrestBorderLevel: 0 });
            }
            return Promise.resolve({});
        });
    });

    it('should render profiles presets header and load items from Tauri disk storage', async () => {
        render(
            <PresetsTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        expect(screen.getByText('Profile Presets')).toBeDefined();
        await waitFor(() => {
            expect(invoke).toHaveBeenCalledWith('load_presets');
            expect(screen.getByText('Classic Solo Queue')).toBeDefined();
        });
    });

    it('should fall back to localStorage migration if disk load fails', async () => {
        vi.mocked(invoke).mockRejectedValueOnce(new Error('Disk read failed'));
        localStorage.setItem('profile_presets_list_v1', JSON.stringify(mockPresets));

        render(
            <PresetsTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        await waitFor(() => {
            expect(screen.getByText('Classic Solo Queue')).toBeDefined();
            expect(invoke).toHaveBeenCalledWith('save_presets', { data: JSON.stringify(mockPresets) });
        });
    });

    it('exports a versioned backup of the saved presets', async () => {
        vi.mocked(save).mockResolvedValueOnce('/tmp/presets.json');
        render(<PresetsTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Classic Solo Queue');
        fireEvent.click(screen.getByRole('button', { name: 'Export presets' }));

        await waitFor(() => {
            expect(invoke).toHaveBeenCalledWith('save_logs_to_path', {
                path: '/tmp/presets.json',
                content: JSON.stringify({ version: 1, presets: mockPresets }, null, 2),
            });
        });
    });

    it('previews imports and merges without overwriting duplicate IDs', async () => {
        const newPreset = { ...mockPresets[0], id: 'new-id', name: 'New preset' };
        vi.mocked(open).mockResolvedValueOnce('/tmp/presets.json');
        render(<PresetsTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Classic Solo Queue');
        vi.mocked(invoke).mockResolvedValueOnce(JSON.stringify({
            version: 1, presets: [{ ...mockPresets[0], name: 'Same ID' }, newPreset, newPreset],
        }));
        fireEvent.click(screen.getByRole('button', { name: 'Import presets' }));

        const preview = await screen.findByRole('region', { name: 'Preset import preview' });
        expect(within(preview).getByText('New preset')).toBeInTheDocument();
        expect(within(preview).getByText(/Duplicate entries skipped: 1/)).toBeInTheDocument();
        expect(invoke).not.toHaveBeenCalledWith('save_presets', expect.anything());
        fireEvent.click(within(preview).getByRole('button', { name: 'Merge presets' }));
        await waitFor(() => expect(preview).not.toBeInTheDocument());
        expect(screen.getByText('Classic Solo Queue')).toBeInTheDocument();
        expect(screen.getByText('New preset')).toBeInTheDocument();
        expect(screen.queryByText('Same ID')).not.toBeInTheDocument();
    });

    it('rejects invalid entries without writing and can replace with a valid empty backup', async () => {
        vi.mocked(open).mockResolvedValue('/tmp/presets.json');
        render(<PresetsTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Classic Solo Queue');
        vi.mocked(invoke).mockResolvedValueOnce(JSON.stringify({
            version: 1,
            presets: [
                { ...mockPresets[0], tokens: 'invalid' },
                { ...mockPresets[0], id: 'four-tokens', tokens: '[1,2,3,4]' },
                { ...mockPresets[0], id: 'invalid-status', availability: 'unknown' },
                { ...mockPresets[0], id: 'nullable', name: 'Nullable preset', availability: null, tokens: null },
            ],
        }));
        fireEvent.click(screen.getByRole('button', { name: 'Import presets' }));

        expect(await screen.findByText(/Entry 1.*invalid tokens/)).toBeInTheDocument();
        expect(screen.getByText(/Entry 2.*invalid tokens/)).toBeInTheDocument();
        expect(screen.getByText(/Entry 3.*invalid availability/)).toBeInTheDocument();
        expect(screen.getByText('Nullable preset')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Replace all presets' })).toBeDisabled();
        expect(invoke).not.toHaveBeenCalledWith('save_presets', expect.anything());
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        vi.mocked(invoke).mockResolvedValueOnce(JSON.stringify({ version: 1, presets: [] }));
        fireEvent.click(screen.getByRole('button', { name: 'Import presets' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Replace all presets' }));
        expect(await screen.findByText('No presets saved yet.')).toBeInTheDocument();
        expect(invoke).toHaveBeenCalledWith('save_presets', { data: '[]' });
    });

    it('should support saving the current profile status as a new preset', async () => {
        localStorage.setItem(SAVED_BIO_KEY, 'Best Mid EUW');
        localStorage.setItem(SAVED_AVAILABILITY_KEY, 'chat');
        localStorage.setItem(SAVED_ICON_KEY, '23');
        localStorage.setItem(SAVED_BACKGROUND_KEY, '103001');
        localStorage.setItem(SAVED_TOKENS_KEY, '[1,2,3]');
        localStorage.setItem(SAVED_TITLE_KEY, 'Challenger');

        render(
            <PresetsTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        await screen.findByText('Classic Solo Queue');

        const nameInput = screen.getByPlaceholderText(/edgy setup/i);
        fireEvent.change(nameInput, { target: { value: 'My Custom Preset' } });

        const saveBtn = screen.getByText('SAVE PRESET');
        fireEvent.click(saveBtn);

        await waitFor(() => {
            expect(invoke).toHaveBeenCalledWith('save_presets', expect.any(Object));
            expect(mockShowToast).toHaveBeenCalledWith('Preset "My Custom Preset" saved!', 'success');
        });
    });

    it('can save again after both persistence methods fail', async () => {
        render(<PresetsTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Classic Solo Queue');
        const input = screen.getByPlaceholderText(/edgy setup/i);
        const fallback = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
            throw new Error('Storage full');
        });

        try {
            vi.mocked(invoke).mockRejectedValueOnce(new Error('Disk write failed'));
            fireEvent.change(input, { target: { value: 'First attempt' } });
            fireEvent.click(screen.getByText('SAVE PRESET'));
            await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('Failed to save preset.', 'error'));

            fireEvent.change(input, { target: { value: 'Second attempt' } });
            fireEvent.click(await screen.findByText('SAVE PRESET'));
            expect(await screen.findByText('Second attempt')).toBeInTheDocument();
            expect(screen.queryByText('First attempt')).toBeNull();
        } finally {
            fallback.mockRestore();
        }
    });

    it('prefers a saved fallback over the older disk data on remount', async () => {
        const props = { lcu: mockLcu, showToast: mockShowToast, addLog: mockAddLog, lcuRequest: mockLcuRequest };
        const { unmount } = render(<PresetsTab {...props} />);
        await screen.findByText('Classic Solo Queue');
        vi.mocked(invoke).mockRejectedValueOnce(new Error('Disk write failed'));
        fireEvent.change(screen.getByPlaceholderText(/edgy setup/i), { target: { value: 'Newer preset' } });
        fireEvent.click(screen.getByText('SAVE PRESET'));
        await screen.findByText('Newer preset');
        unmount();

        vi.mocked(invoke).mockClear();
        render(<PresetsTab {...props} />);
        expect(await screen.findByText('Newer preset')).toBeInTheDocument();
        expect(invoke).not.toHaveBeenCalledWith('load_presets');
        expect(invoke).toHaveBeenCalledWith('save_presets', { data: expect.stringContaining('Newer preset') });
    });

    it('should apply a chosen preset successfully to the League client via LCU endpoint triggers', async () => {
        render(
            <PresetsTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        await screen.findByText('Classic Solo Queue');

        const loadBtn = screen.getByText('LOAD');
        fireEvent.click(loadBtn);

        await waitFor(() => {
            expect(invoke).toHaveBeenCalledWith('update_bio', { sessionId: 1234, newBio: 'Tryharding' });
            expect(mockLcuRequest).toHaveBeenCalledWith('PUT', '/lol-chat/v1/me', { availability: 'dnd' });
            expect(mockLcuRequest).toHaveBeenCalledWith('PUT', '/lol-summoner/v1/current-summoner/icon', { profileIconId: 500 });
            expect(mockLcuRequest).toHaveBeenCalledWith('POST', '/lol-summoner/v1/current-summoner/summoner-profile', {
                key: 'backgroundSkinId',
                value: 266000
            });
            expect(invoke).toHaveBeenCalledWith('clear_custom_background', { allowMissing: true });
            expect(mockLcuRequest).toHaveBeenCalledWith('POST', '/lol-challenges/v1/update-player-preferences', {
                challengeIds: [1, 2, 3],
                title: 'Challenger',
                bannerAccent: '3',
                crestBorder: '5',
                prestigeCrestBorderLevel: 0
            });
            expect(mockShowToast).toHaveBeenCalledWith('Preset "Classic Solo Queue" applied successfully!', 'success');
        });
    });

    it('keeps the previous saved bio if League rejects it and saves successful fields', async () => {
        vi.mocked(invoke).mockImplementation(async command => {
            if (command === 'update_bio') throw new Error('Rejected bio');
            return JSON.stringify(mockPresets);
        });
        localStorage.setItem(SAVED_BIO_KEY, 'Previous bio');
        render(<PresetsTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        fireEvent.click(await screen.findByText('LOAD'));
        await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(
            'Preset "Classic Solo Queue" applied partially (see logs).', 'error'
        ));
        expect(localStorage.getItem(SAVED_BIO_KEY)).toBe('Previous bio');
        expect(localStorage.getItem(SAVED_AVAILABILITY_KEY)).toBe('dnd');
        expect(localStorage.getItem(SAVED_ICON_KEY)).toBe('500');
    });

    it('removes an active GIF when loading a preset with a Riot background', async () => {
        localStorage.setItem(SAVED_CUSTOM_BACKGROUND_KEY, '{"active":true,"fileName":"animated.gif"}');
        render(<PresetsTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Classic Solo Queue');
        fireEvent.click(screen.getByText('LOAD'));
        await waitFor(() => expect(invoke).toHaveBeenCalledWith('clear_custom_background', { allowMissing: true }));
        expect(localStorage.getItem(SAVED_CUSTOM_BACKGROUND_KEY)).toBeNull();
    });

    it('should not send title when preset title is -1', async () => {
        const presetWithMinusOneTitle = [{
            id: 'preset-2',
            name: 'No Title Preset',
            bio: null,
            availability: null,
            iconId: null,
            backgroundId: null,
            tokens: '[1]',
            title: '-1',
        }];
        vi.mocked(invoke).mockResolvedValue(JSON.stringify(presetWithMinusOneTitle));

        render(
            <PresetsTab
                lcu={mockLcu}
                showToast={mockShowToast}
                addLog={mockAddLog}
                lcuRequest={mockLcuRequest}
            />
        );

        await screen.findByText('No Title Preset');

        const loadBtn = screen.getByText('LOAD');
        fireEvent.click(loadBtn);

        await waitFor(() => {
            const updateCall = mockLcuRequest.mock.calls.find(
                (c: any[]) => c[0] === 'POST' && c[1].includes('update-player-preferences')
            );
            expect(updateCall).toBeDefined();
            expect(updateCall![2].title).toBeUndefined();
        });
    });

    it('should apply preset even when summary fetch fails', async () => {
        mockLcuRequest.mockImplementation((method: string, endpoint: string) => {
            if (method === 'GET' && endpoint.includes('summary-player-data')) {
                return Promise.reject(new Error('Summary unavailable'));
            }
            return Promise.resolve({});
        });

        render(
            <PresetsTab
                lcu={mockLcu}
                showToast={mockShowToast}
                addLog={mockAddLog}
                lcuRequest={mockLcuRequest}
            />
        );

        await screen.findByText('Classic Solo Queue');

        const loadBtn = screen.getByText('LOAD');
        fireEvent.click(loadBtn);

        await waitFor(() => {
            const updateCall = mockLcuRequest.mock.calls.find(
                (c: any[]) => c[0] === 'POST' && c[1].includes('update-player-preferences')
            );
            expect(updateCall).toBeDefined();
            expect(updateCall![2].challengeIds).toEqual([1, 2, 3]);
            expect(updateCall![2].title).toBe('Challenger');
        });
    });

    it('should delete a selected preset', async () => {
        render(
            <PresetsTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        await screen.findByText('Classic Solo Queue');

        const deleteBtn = screen.getByTitle('Delete preset');
        fireEvent.click(deleteBtn);

        await waitFor(() => {
            expect(invoke).toHaveBeenCalledWith('save_presets', { data: '[]' });
            expect(mockShowToast).toHaveBeenCalledWith('Preset deleted.', 'success');
        });
    });
});
