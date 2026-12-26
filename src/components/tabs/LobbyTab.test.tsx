import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import LobbyTab from './LobbyTab';

describe('LobbyTab', () => {
    const mockLcu = { sessionId: 1234 };
    const mockShowToast = vi.fn();
    const mockAddLog = vi.fn();
    const mockLcuRequest = vi.fn();

    const mockFriends = [
        {
            summonerId: 201,
            name: 'Lobby Friend 1',
            gameName: 'Lobby Friend 1',
            gameTag: 'TAG',
            availability: 'chat'
        },
        {
            summonerId: 202,
            name: 'Lobby Friend 2',
            gameName: 'Lobby Friend 2',
            gameTag: 'TAG',
            availability: 'dnd'
        },
        {
            summonerId: 203,
            name: 'Offline Friend',
            gameName: 'Offline Friend',
            gameTag: 'TAG',
            availability: 'offline'
        }
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        mockLcuRequest.mockResolvedValue(mockFriends);
    });

    it('should render details and fetch online/dnd friends list', async () => {
        render(
            <LobbyTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        expect(screen.getByText('Lobby Manager')).toBeDefined();
        await waitFor(() => {
            expect(mockLcuRequest).toHaveBeenCalledWith('GET', '/lol-chat/v1/friends');
            expect(screen.getByText('Lobby Friend 1#TAG')).toBeDefined();
            expect(screen.getByText('Lobby Friend 2#TAG')).toBeDefined();
            expect(screen.queryByText('Offline Friend#TAG')).toBeNull();
        });
    });

    it('creates a lobby after an HTTP 404 lookup and then sends invitations', async () => {
        mockLcuRequest
            .mockResolvedValueOnce(mockFriends) // initial fetch
            .mockRejectedValueOnce('LCU Error 404 Not Found: {"errorCode":"RESOURCE_NOT_FOUND"}') // check lobby
            .mockResolvedValueOnce({}) // post lobby creation
            .mockResolvedValueOnce({}); // post invitations

        render(
            <LobbyTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        await screen.findByText('Lobby Friend 1#TAG');
        fireEvent.click(screen.getByText(/INVITE ALL AVAILABLE/));

        await waitFor(() => {
            expect(mockLcuRequest).toHaveBeenCalledWith('POST', '/lol-lobby/v2/lobby', { queueId: 430 });
            expect(mockLcuRequest).toHaveBeenCalledWith('POST', '/lol-lobby/v2/lobby/invitations', [
                { toSummonerId: 201 }, { toSummonerId: 202 }
            ]);
            expect(mockShowToast).toHaveBeenCalledWith('Invited 2 players!', 'success');
        });
    });

    it('should handle inviting all available online friends', async () => {
        mockLcuRequest
            .mockResolvedValueOnce(mockFriends) // initial fetch
            .mockResolvedValueOnce({ gameConfig: { gameMode: 'CLASSIC' } }) // check current lobby (exists)
            .mockResolvedValueOnce({}); // post invitations

        render(
            <LobbyTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        await screen.findByText('Lobby Friend 1#TAG');

        const inviteAllBtn = screen.getByText(/INVITE ALL AVAILABLE/);
        fireEvent.click(inviteAllBtn);

        await waitFor(() => {
            expect(mockLcuRequest).toHaveBeenCalledWith('POST', '/lol-lobby/v2/lobby/invitations', [
                { toSummonerId: 201 },
                { toSummonerId: 202 }
            ]);
            expect(mockShowToast).toHaveBeenCalledWith('Invited 2 players!', 'success');
        });
    });

    it('sends invitations without creating a lobby when lookup succeeds', async () => {
        mockLcuRequest
            .mockResolvedValueOnce(mockFriends)
            .mockResolvedValueOnce({ gameConfig: { gameMode: 'CLASSIC' } })
            .mockResolvedValueOnce({});

        render(<LobbyTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Lobby Friend 1#TAG');
        fireEvent.click(screen.getByText(/INVITE ALL AVAILABLE/));

        await waitFor(() => expect(mockLcuRequest).toHaveBeenCalledWith('POST', '/lol-lobby/v2/lobby/invitations', [
            { toSummonerId: 201 }, { toSummonerId: 202 }
        ]));
        expect(mockLcuRequest.mock.calls.some(([method, endpoint]) => method === 'POST' && endpoint === '/lol-lobby/v2/lobby')).toBe(false);
        expect(mockShowToast).toHaveBeenCalledWith('Invited 2 players!', 'success');
    });

    it.each([
        ['HTTP 500', 'LCU Error 500 Internal Server Error: {"message":"server failed"}', 'LCU Error 500 Internal Server Error'],
        ['HTTP 401', 'LCU Error 401 Unauthorized: {"message":"unauthorized"}', 'LCU Error 401 Unauthorized'],
        ['HTTP 403', 'LCU Error 403 Forbidden: {"message":"forbidden"}', 'LCU Error 403 Forbidden'],
        ['unrelated 404 text', 'LCU Error 404 unrelated: response body', 'LCU Error 404 unrelated'],
        ['transport failure', 'error sending request for url (https://127.0.0.1:1234/lol-lobby/v2/lobby): connection reset', 'error sending request for url (https://127.0.0.1:1234/lol-lobby/v2/lobby): connection reset'],
    ])('stops without creating a lobby or inviting after %s', async (_label, rejection, expectedError) => {
        mockLcuRequest
            .mockResolvedValueOnce(mockFriends)
            .mockRejectedValueOnce(rejection);

        render(<LobbyTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Lobby Friend 1#TAG');
        fireEvent.click(screen.getByText(/INVITE ALL AVAILABLE/));

        await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(`Failed to send invitations: ${expectedError}`, 'error'));
        expect(mockLcuRequest.mock.calls.some(([method, endpoint]) => method === 'POST' && endpoint === '/lol-lobby/v2/lobby')).toBe(false);
        expect(mockLcuRequest.mock.calls.some(([method, endpoint]) => method === 'POST' && endpoint === '/lol-lobby/v2/lobby/invitations')).toBe(false);
        expect(mockAddLog).toHaveBeenCalledWith(`Invite error: ${expectedError}`);
    });

    it('does not send invitations when lobby creation fails', async () => {
        const creationError = 'LCU Error 500 Internal Server Error: {"message":"creation failed"}';
        mockLcuRequest
            .mockResolvedValueOnce(mockFriends)
            .mockRejectedValueOnce('LCU Error 404 Not Found: {"errorCode":"RESOURCE_NOT_FOUND"}')
            .mockRejectedValueOnce(creationError);

        render(<LobbyTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Lobby Friend 1#TAG');
        fireEvent.click(screen.getByText(/INVITE ALL AVAILABLE/));

        await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith('Failed to send invitations: LCU Error 500 Internal Server Error', 'error'));
        expect(mockLcuRequest.mock.calls.some(([method, endpoint]) => method === 'POST' && endpoint === '/lol-lobby/v2/lobby/invitations')).toBe(false);
        expect(mockAddLog).toHaveBeenCalledWith('Invite error: LCU Error 500 Internal Server Error');
    });

    it('shows a fallback error if a rejection value cannot be converted to a string', async () => {
        const unconvertibleRejection = { [Symbol.toPrimitive]: () => { throw new Error('conversion failed'); } };
        mockLcuRequest
            .mockResolvedValueOnce(mockFriends)
            .mockRejectedValueOnce(unconvertibleRejection);

        render(<LobbyTab lcu={mockLcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />);
        await screen.findByText('Lobby Friend 1#TAG');
        fireEvent.click(screen.getByText(/INVITE ALL AVAILABLE/));

        await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith(
            'Failed to send invitations: Unknown error (could not convert rejection value)', 'error'
        ));
    });

    const lobbyTab = (lcu: typeof mockLcu | null) => (
        <LobbyTab lcu={lcu} showToast={mockShowToast} addLog={mockAddLog} lcuRequest={mockLcuRequest} />
    );
    const refreshButton = (container: HTMLElement) => container.querySelector('.refresh-icon-btn') as HTMLButtonElement;

    it('invites only selected friends that are still available after a refresh', async () => {
        const { container } = render(lobbyTab(mockLcu));
        fireEvent.click(await screen.findByText('Lobby Friend 1#TAG'));
        fireEvent.click(screen.getByText('Lobby Friend 2#TAG'));
        expect(screen.getByText('INVITE SELECTED (2)')).toBeDefined();

        mockLcuRequest.mockResolvedValue([{ ...mockFriends[0], availability: 'offline' }, mockFriends[1]]);
        fireEvent.click(refreshButton(container));
        fireEvent.click(await screen.findByText('INVITE SELECTED (1)'));

        await waitFor(() => expect(mockLcuRequest).toHaveBeenCalledWith(
            'POST', '/lol-lobby/v2/lobby/invitations', [{ toSummonerId: 202 }]
        ));
    });

    it('keeps the list and the selection when a refresh fails', async () => {
        const { container } = render(lobbyTab(mockLcu));
        fireEvent.click(await screen.findByText('Lobby Friend 1#TAG'));

        mockLcuRequest.mockRejectedValueOnce('LCU Error 500 Internal Server Error: {}');
        fireEvent.click(refreshButton(container));

        await waitFor(() => expect(mockAddLog).toHaveBeenCalledWith(expect.stringContaining('Failed to fetch friends')));
        expect(screen.getByText('INVITE SELECTED (1)')).toBeDefined();
        expect(screen.getByText('INVITE ALL AVAILABLE (2)')).toBeDefined();
    });

    it('clears the list and the selection on disconnect', async () => {
        const { rerender } = render(lobbyTab(mockLcu));
        fireEvent.click(await screen.findByText('Lobby Friend 1#TAG'));

        rerender(lobbyTab(null));
        expect(screen.queryByText('Lobby Friend 1#TAG')).toBeNull();
        expect(screen.getByText('INVITE SELECTED (0)')).toBeDefined();

        rerender(lobbyTab({ sessionId: 5678 }));
        await screen.findByText('Lobby Friend 1#TAG');
        expect(screen.getByText('INVITE SELECTED (0)')).toBeDefined();
    });

    it('drops the old list when the session changes and the new list does not load', async () => {
        const { rerender } = render(lobbyTab(mockLcu));
        fireEvent.click(await screen.findByText('Lobby Friend 1#TAG'));

        mockLcuRequest.mockRejectedValueOnce('LCU Error 500 Internal Server Error: {}');
        rerender(lobbyTab({ sessionId: 5678 }));

        await waitFor(() => expect(mockAddLog).toHaveBeenCalledWith(expect.stringContaining('Failed to fetch friends')));
        expect(screen.queryByText('Lobby Friend 1#TAG')).toBeNull();
        expect(screen.getByText('INVITE SELECTED (0)')).toBeDefined();
    });

    it('ignores a friend list that arrives after a disconnect', async () => {
        let answer: (friends: typeof mockFriends) => void = () => {};
        mockLcuRequest.mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
        const { container, rerender } = render(lobbyTab(mockLcu));

        rerender(lobbyTab(null));
        await act(async () => answer(mockFriends));

        expect(screen.queryByText('Lobby Friend 1#TAG')).toBeNull();
        expect(refreshButton(container).className).not.toContain('loading');
    });

    it('shows and invites only friends with a usable summoner ID', async () => {
        const withoutId = { gameName: 'Lobby Friend 2', gameTag: 'TAG', availability: 'chat' };
        mockLcuRequest.mockResolvedValue([null, withoutId, { ...withoutId, summonerId: null }, { ...withoutId, summonerId: 0 }, mockFriends[2], mockFriends[0]]);
        render(lobbyTab(mockLcu));

        await screen.findByText('Lobby Friend 1#TAG');
        expect(screen.queryByText('Lobby Friend 2#TAG')).toBeNull();
        expect(screen.queryByText('Offline Friend#TAG')).toBeNull();
        fireEvent.click(screen.getByText('INVITE ALL AVAILABLE (1)'));

        await waitFor(() => expect(mockLcuRequest).toHaveBeenCalledWith(
            'POST', '/lol-lobby/v2/lobby/invitations', [{ toSummonerId: 201 }]
        ));
    });
});
