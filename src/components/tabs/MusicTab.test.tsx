import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import MusicTab from './MusicTab';
import { defaultMusicBioSettings } from '../../hooks/useMusicSync';

// Mock Tauri plugin-opener
vi.mock('@tauri-apps/plugin-opener', () => ({
    openUrl: vi.fn(),
}));

describe('MusicTab', () => {
    const mockProps = {
        lcu: { sessionId: 1234 },
        musicBio: defaultMusicBioSettings(),
        setMusicBio: vi.fn(),
        showToast: vi.fn(),
        addLog: vi.fn(),
        applyIdleBio: vi.fn().mockResolvedValue(undefined),
    };

    beforeEach(() => {
        vi.clearAllMocks();
        globalThis.fetch = vi.fn();
    });

    it('should render music auto bio card', () => {
        render(<MusicTab {...mockProps} />);
        expect(screen.getByText('Music Auto Bio')).toBeDefined();
    });

    it('should handle enabling music sync', () => {
        const musicBio = { ...defaultMusicBioSettings(), lastfmUsername: 'user', lastfmApiKey: 'key' };
        render(<MusicTab {...mockProps} musicBio={musicBio} />);

        const enableBtn = screen.getByText('START SYNC');
        fireEvent.click(enableBtn);

        expect(mockProps.setMusicBio).toHaveBeenCalled();
        expect(mockProps.showToast).toHaveBeenCalledWith("Music sync enabled", "success");
    });

    it('should handle connecting to Last.fm', async () => {
        const musicBio = { ...defaultMusicBioSettings(), lastfmUsername: 'user', lastfmApiKey: 'key' };
        vi.mocked(fetch).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ recenttracks: { track: [{ name: 'Song' }] } })
        } as Response);

        render(<MusicTab {...mockProps} musicBio={musicBio} />);

        const guideBtn = screen.getByText('Quick Setup Guide');
        fireEvent.click(guideBtn);

        const connectBtn = screen.getByText('Test Setup');
        fireEvent.click(connectBtn);

        await waitFor(() => {
            expect(fetch).toHaveBeenCalled();
            expect(mockProps.showToast).toHaveBeenCalledWith("Last.fm connected", "success");
        });
    });

    it('aborts a stalled connection test and allows a retry', async () => {
        vi.useFakeTimers();
        try {
            const musicBio = { ...defaultMusicBioSettings(), lastfmUsername: 'user', lastfmApiKey: 'key' };
            vi.mocked(fetch).mockImplementationOnce((_url, options) => new Promise((_resolve, reject) => {
                options?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
            }));
            render(<MusicTab {...mockProps} musicBio={musicBio} />);
            fireEvent.click(screen.getByText('Quick Setup Guide'));
            const testButton = screen.getByText('Test Setup');
            fireEvent.click(testButton);
            expect(testButton).toBeDisabled();
            await act(() => vi.advanceTimersByTimeAsync(10_000));
            expect(mockProps.showToast).toHaveBeenCalledWith('Last.fm connection timed out. Try again.', 'error');
            expect(testButton).toBeEnabled();
        } finally {
            vi.useRealTimers();
        }
    });

    it('should handle normalization in input', () => {
        render(<MusicTab {...mockProps} />);
        const userInput = screen.getByLabelText(/Username/i);
        fireEvent.change(userInput, { target: { value: 'https://www.last.fm/user/tester' } });

        expect(mockProps.setMusicBio).toHaveBeenCalled();
        const updateFn = mockProps.setMusicBio.mock.calls[0]![0];
        const newState = updateFn({ lastfmUsername: '' });
        expect(newState.lastfmUsername).toBe('tester');
    });

    it('should decode percent-encoded profile URLs', () => {
        render(<MusicTab {...mockProps} />);
        const userInput = screen.getByLabelText(/Username/i);
        fireEvent.change(userInput, { target: { value: 'https://www.last.fm/user/J%C3%BCrgen' } });

        const updateFn = mockProps.setMusicBio.mock.calls[0]![0];
        expect(updateFn({}).lastfmUsername).toBe('Jürgen');
    });

    it('should not throw on malformed percent-encoding', () => {
        render(<MusicTab {...mockProps} />);
        const userInput = screen.getByLabelText(/Username/i);

        for (const value of ['https://www.last.fm/user/bad%', 'https://www.last.fm/user/bad%zz']) {
            mockProps.setMusicBio.mockClear();
            fireEvent.change(userInput, { target: { value } });
            const updateFn = mockProps.setMusicBio.mock.calls[0]![0];
            expect(() => updateFn({})).not.toThrow();
            expect(updateFn({}).lastfmUsername).toBe(value);
        }
    });

    it('should handle disabling sync', async () => {
        const musicBio = { ...defaultMusicBioSettings(), enabled: true };
        render(<MusicTab {...mockProps} musicBio={musicBio} />);

        const disableBtn = screen.getByText('DISABLE');
        fireEvent.click(disableBtn);

        await waitFor(() => {
            expect(mockProps.applyIdleBio).toHaveBeenCalled();
            expect(mockProps.setMusicBio).toHaveBeenCalled();
        });
    });

    it('should handle normalization edge cases', () => {
        render(<MusicTab {...mockProps} />);
        const userInput = screen.getByLabelText(/Username/i);

        // Empty value
        fireEvent.change(userInput, { target: { value: '   ' } });
        expect(mockProps.setMusicBio).toHaveBeenCalled();

        // Non-URL value
        fireEvent.change(userInput, { target: { value: 'just_a_name' } });
        const updateFn = mockProps.setMusicBio.mock.calls[1]![0];
        expect(updateFn({}).lastfmUsername).toBe('just_a_name');
    });

    it('should handle Last.fm validation failure', async () => {
        const musicBio = { ...defaultMusicBioSettings(), lastfmUsername: 'user', lastfmApiKey: 'key' };
        vi.mocked(fetch).mockRejectedValueOnce(new Error("Network Error"));

        render(<MusicTab {...mockProps} musicBio={musicBio} />);

        const guideBtn = screen.getByText('Quick Setup Guide');
        fireEvent.click(guideBtn);

        const connectBtn = screen.getByText('Test Setup');
        fireEvent.click(connectBtn);

        await waitFor(() => {
            expect(mockProps.showToast).toHaveBeenCalledWith("Last.fm validation failed", "error");
        });
    });

    it('should handle interval changes', () => {
        render(<MusicTab {...mockProps} />);
        const intervalInput = screen.getByLabelText(/Sync Interval/i);

        fireEvent.change(intervalInput, { target: { value: '30' } });
        expect(mockProps.setMusicBio).toHaveBeenCalled();
    });

    it('should prevent enabling without credentials', () => {
        render(<MusicTab {...mockProps} musicBio={defaultMusicBioSettings()} />);
        const enableBtn = screen.getByText('START SYNC');
        fireEvent.click(enableBtn);
        expect(mockProps.showToast).toHaveBeenCalledWith("Complete account fields first", "error");
    });
});
