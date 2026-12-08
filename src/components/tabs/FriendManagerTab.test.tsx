import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FriendManagerTab from './FriendManagerTab';

describe('FriendManagerTab', () => {
    const mockLcu = { port: '1234', token: 'secret' };
    const mockShowToast = vi.fn();
    const mockAddLog = vi.fn();
    const mockLcuRequest = vi.fn();

    const mockFriends = [
        {
            id: 'friend-1',
            summonerId: 101,
            name: 'Friend One',
            gameName: 'Friend One',
            gameTag: 'EUW',
            availability: 'chat',
            statusMessage: 'Playing',
            icon: 1,
            groupName: 'General'
        },
        {
            id: 'friend-2',
            summonerId: 102,
            name: 'Friend Two',
            gameName: 'Friend Two',
            gameTag: 'NA',
            availability: 'away',
            statusMessage: 'AFK',
            icon: 2,
            groupName: 'Custom'
        }
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        mockLcuRequest.mockResolvedValue(mockFriends);
    });
    it('should handle incomplete friend records', async () => {
    mockLcuRequest.mockResolvedValueOnce([
        {
            id: 'friend-3',
            name: null,
            availability: null,
            groupName: null,
            statusMessage: null
        }
    ]);

    render(
        <FriendManagerTab
            lcu={mockLcu}
            showToast={mockShowToast}
            addLog={mockAddLog}
            lcuRequest={mockLcuRequest}
        />
    );

    expect(await screen.findByText('Unknown')).toBeDefined();
});
it('should ignore friends with invalid IDs', async () => {
    mockLcuRequest.mockResolvedValueOnce([
        { id: '', name: 'Invalid Friend' },
        { id: null, name: 'Missing ID' },
        { id: '   ', name: 'Whitespace ID' },
        mockFriends[0]
    ]);

    render(
        <FriendManagerTab
            lcu={mockLcu}
            showToast={mockShowToast}
            addLog={mockAddLog}
            lcuRequest={mockLcuRequest}
        />
    );

    expect(await screen.findByText(/Friend One/)).toBeDefined();
    expect(screen.queryByText('Invalid Friend')).toBeNull();
    expect(screen.queryByText('Missing ID')).toBeNull();
    expect(screen.queryByText('Whitespace ID')).toBeNull();
});
    it('should filter friends with missing group names safely', async () => {
        mockLcuRequest.mockResolvedValueOnce([
            { id: 'friend-4', name: 'Test Friend', groupName: null },
            mockFriends[0]
        ]);

        render(
            <FriendManagerTab
                lcu={mockLcu}
                showToast={mockShowToast}
                addLog={mockAddLog}
                lcuRequest={mockLcuRequest}
            />
        );

        await screen.findByText(/Test Friend/);

        const searchInput = screen.getByPlaceholderText('Search friends...');
        fireEvent.change(searchInput, { target: { value: 'General' } });

        expect(screen.getByText(/Friend One/)).toBeDefined();
        expect(screen.queryByText(/Test Friend/)).toBeNull();
    });
    it('should render component details and load friends list on mount', async () => {
        render(
            <FriendManagerTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        expect(screen.getByText('Friend List Manager')).toBeDefined();
        await waitFor(() => {
            expect(mockLcuRequest).toHaveBeenCalledWith('GET', '/lol-chat/v1/friends');
            expect(screen.getByText(/Friend One/)).toBeDefined();
            expect(screen.getByText(/Friend Two/)).toBeDefined();
        });
    });

    it('should handle offline/disconnected state', () => {
        render(
            <FriendManagerTab 
                lcu={null} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        expect(screen.queryByText(/Friend One/)).toBeNull();
        expect(mockLcuRequest).not.toHaveBeenCalled();
    });

    it('drops missing selections on refresh and clears the rest on disconnect', async () => {
        const props = { showToast: mockShowToast, addLog: mockAddLog, lcuRequest: mockLcuRequest };
        const { container, rerender } = render(<FriendManagerTab {...props} lcu={mockLcu} />);
        await screen.findByText(/Friend One/);
        fireEvent.click(screen.getByText('SELECT ALL VISIBLE'));

        mockLcuRequest.mockResolvedValue([mockFriends[1]]);
        fireEvent.click(container.querySelector('button.refresh-icon-btn')!);
        await waitFor(() => expect(screen.queryByText(/Friend One/)).toBeNull());
        expect(screen.getByText('DESELECT VISIBLE')).toBeInTheDocument();
        expect(screen.queryByText('2', { exact: true })).toBeNull();

        rerender(<FriendManagerTab {...props} lcu={null} />);
        rerender(<FriendManagerTab {...props} lcu={mockLcu} />);
        await screen.findByText(/Friend Two/);
        expect(screen.getByText('DELETE SELECTED')).toBeDisabled();
    });

    it('should filter friends by search query input', async () => {
        render(
            <FriendManagerTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        await screen.findByText(/Friend One/);

        const searchInput = screen.getByPlaceholderText('Search friends...');
        fireEvent.change(searchInput, { target: { value: 'Custom' } });

        expect(screen.queryByText(/Friend One/)).toBeNull();
        expect(screen.getByText(/Friend Two/)).toBeDefined();
    });

    it('should handle single selection and select all toggle buttons', async () => {
        render(
            <FriendManagerTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        await screen.findByText(/Friend One/);

        const selectAllBtn = screen.getByText('SELECT ALL VISIBLE');
        fireEvent.click(selectAllBtn);

        expect(screen.getByText('Selected:')).toBeDefined();
        expect(screen.getByText('2')).toBeDefined();

        fireEvent.click(screen.getByText('DESELECT VISIBLE'));
        expect(screen.getByText('0')).toBeDefined();
    });

    it('should prompt and delete selected friends list via LCU delete endpoints', async () => {
        vi.spyOn(window, 'confirm').mockImplementation(() => true);
        mockLcuRequest
            .mockResolvedValueOnce(mockFriends) // initial fetch
            .mockResolvedValueOnce({}) // delete friend 1
            .mockResolvedValueOnce([]); // refresh list after delete

        render(
            <FriendManagerTab 
                lcu={mockLcu} 
                showToast={mockShowToast} 
                addLog={mockAddLog} 
                lcuRequest={mockLcuRequest} 
            />
        );

        const friend1 = await screen.findByText(/Friend One/);
        const friendBtn = friend1.closest('button');
        if (!friendBtn) throw new Error('Friend selection item not found');
        
        fireEvent.click(friendBtn);

        const deleteBtn = screen.getByText(/DELETE SELECTED/);
        fireEvent.click(deleteBtn);

        expect(window.confirm).toHaveBeenCalled();
        await waitFor(() => {
            expect(mockLcuRequest).toHaveBeenCalledWith('DELETE', '/lol-chat/v1/friends/friend-1');
            expect(mockShowToast).toHaveBeenCalledWith('Successfully removed 1 friends.', 'success');
        });
    });
});
