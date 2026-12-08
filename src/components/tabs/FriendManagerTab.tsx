import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Users, Trash2, Search, RefreshCw, CheckSquare, Square, AlertCircle } from 'lucide-react';
import { LcuInfo } from '../../hooks/useLcu';
import { LcuRequestFn } from '../../utils/chatMe';

interface FriendManagerTabProps {
    lcu: LcuInfo | null;
    showToast: (text: string, type: string) => void;
    addLog: (msg: string) => void;
    lcuRequest: LcuRequestFn;
}

interface Friend {
    id: string;
    summonerId: number;
    name: string;
    availability: string;
    statusMessage: string;
    icon: number;
    groupName: string;
}

const FriendManagerTab: React.FC<FriendManagerTabProps> = ({ lcu, showToast, addLog, lcuRequest }) => {
    const [loading, setLoading] = useState(false);
    const [friends, setFriends] = useState<Friend[]>([]);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [search, setSearch] = useState("");
    const [fetching, setFetching] = useState(false);
    const [progress, setProgress] = useState({ current: 0, total: 0 });
    const fetchVersion = useRef(0);

    const fetchFriends = useCallback(async () => {
        if (!lcu) return;
        const version = ++fetchVersion.current;
        setFetching(true);
        try {
            const data = await lcuRequest("GET", "/lol-chat/v1/friends") as Array<Record<string, unknown>> | null;
            if (version === fetchVersion.current && Array.isArray(data)) {
                const valid = data.filter(f => f && typeof f.id === 'string' && f.id.trim().length > 0);
                const refreshed = valid.map(f => {
                    const gameName = typeof f.gameName === 'string' ? f.gameName : '';
                    const gameTag = typeof f.gameTag === 'string' ? f.gameTag : '';
                    return {
                        id: f.id as string,
                        summonerId: f.summonerId as number,
                        name: gameName ? `${gameName}#${gameTag}` :
                            typeof f.name === 'string' ? f.name : 'Unknown',
                        availability: typeof f.availability === 'string' ? f.availability : 'offline',
                        statusMessage: typeof f.statusMessage === 'string' ? f.statusMessage : '',
                        icon: f.icon as number,
                        groupName: typeof f.groupName === 'string' ? f.groupName : ''
                    };
                });
                const currentIds = new Set(refreshed.map(friend => friend.id));
                setFriends(refreshed);
                setSelected(previous => new Set([...previous].filter(id => currentIds.has(id))));
            }
        } catch (err) {
            addLog(`Error fetching friends: ${err}`);
        } finally {
            if (version === fetchVersion.current) setFetching(false);
        }
    }, [lcu, lcuRequest, addLog]);

    useEffect(() => {
        if (lcu) {
            fetchFriends();
        } else {
            setFriends([]);
            setSelected(new Set());
            setFetching(false);
        }
        return () => { fetchVersion.current++; };
    }, [lcu, fetchFriends]);

    const filteredFriends = useMemo(() => {
        return friends.filter(f => 
            f.name.toLowerCase().includes(search.toLowerCase()) ||
            f.groupName.toLowerCase().includes(search.toLowerCase())
        );
    }, [friends, search]);

    const allVisibleSelected = filteredFriends.length > 0 && filteredFriends.every(f => selected.has(f.id));

    const toggleSelect = (id: string) => {
        const next = new Set(selected);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelected(next);
    };

    const deleteSelected = async () => {
        if (!lcu || fetching || loading) return;
        const currentIds = new Set(friends.map(friend => friend.id));
        const ids = [...selected].filter(id => currentIds.has(id));
        if (!ids.length || !confirm(`Are you sure you want to remove ${ids.length} friends?`)) return;
        const version = fetchVersion.current;

        setLoading(true);
        let successCount = 0;
        setProgress({ current: 0, total: ids.length });

        for (const id of ids) {
            if (version !== fetchVersion.current) break;
            try {
                await lcuRequest("DELETE", `/lol-chat/v1/friends/${id}`);
                successCount++;
                setProgress(prev => ({ ...prev, current: prev.current + 1 }));
            } catch (err) {
                addLog(`Failed to delete friend ${id}: ${err}`);
            }
        }

        if (version === fetchVersion.current) {
            if (successCount > 0) {
                showToast(`Successfully removed ${successCount} friends.`, "success");
            } else {
                showToast("No friends were removed.", "error");
            }
            setSelected(new Set());
            fetchFriends();
        }
        setLoading(false);
        setProgress({ current: 0, total: 0 });
    };

    return (
        <div className="tab-content fadeIn">
            <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Users size={24} color="var(--hextech-gold)" />
                        <h3 className="card-title" style={{ margin: 0 }}>Friend List Manager</h3>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <div className="token-picker-search" style={{ width: '250px' }}>
                            <Search size={16} />
                            <input 
                                type="text" 
                                placeholder="Search friends..." 
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <button type="button" className={`refresh-icon-btn ${fetching ? 'loading' : ''}`} disabled={loading} onClick={fetchFriends}>
                            <RefreshCw size={18} />
                        </button>
                    </div>
                </div>

                <div style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    padding: '12px 15px', 
                    background: 'rgba(255,255,255,0.03)', 
                    borderRadius: '8px',
                    marginBottom: '15px',
                    border: '1px solid rgba(255,255,255,0.05)'
                }}>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button type="button" 
                            className="secondary-btn" 
                            style={{ padding: '6px 12px', fontSize: '0.7rem', background: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '4px', cursor: 'pointer' }}
                            onClick={() => {
                                const next = new Set(selected);
                                if (allVisibleSelected) {
                                    for (const f of filteredFriends) next.delete(f.id);
                                } else {
                                    for (const f of filteredFriends) next.add(f.id);
                                }
                                setSelected(next);
                            }}
                        >
                            {allVisibleSelected ? "DESELECT VISIBLE" : "SELECT ALL VISIBLE"}
                        </button>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', alignSelf: 'center', marginLeft: '10px' }}>
                            Selected: <strong style={{ color: 'var(--hextech-gold)' }}>{selected.size}</strong>
                        </span>
                    </div>
                    
                    <button type="button" 
                        className="primary-btn"
                        style={{ 
                            background: selected.size > 0 ? '#ff4e50' : 'rgba(255,255,255,0.05)', 
                            color: selected.size > 0 ? 'white' : '#555',
                            padding: '8px 20px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            border: 'none',
                            cursor: selected.size > 0 ? 'pointer' : 'not-allowed'
                        }}
                        disabled={selected.size === 0 || loading || fetching}
                        onClick={deleteSelected}
                    >
                        <Trash2 size={16} /> DELETE SELECTED
                    </button>
                </div>

                {loading && progress.total > 0 && (
                    <div style={{ marginBottom: '15px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--hextech-gold)', marginBottom: '5px' }}>
                            <span>REMOVING FRIENDS...</span>
                            <span>{progress.current} / {progress.total}</span>
                        </div>
                        <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                            <div style={{ width: `${(progress.current / progress.total) * 100}%`, height: '100%', background: 'var(--hextech-gold)', transition: 'width 0.3s ease-out' }} />
                        </div>
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '10px', maxHeight: '550px', overflowY: 'auto' }}>
                    {filteredFriends.map(friend => {
                        const getAvailabilityColor = (avail: string) => {
                            if (avail === 'chat') return '#00ff88';
                            if (avail === 'away') return '#ffcc00';
                            return '#888';
                        };

                        const isSelected = selected.has(friend.id);

                        return (
                            <button type="button" 
                                key={friend.id}
                                className={`feature-card ${isSelected ? 'active' : ''}`}
                                onClick={() => toggleSelect(friend.id)}
                                style={{ 
                                    width: '100%',
                                    textAlign: 'left',
                                    fontFamily: 'inherit',
                                    color: 'inherit',
                                    padding: '12px', 
                                    border: isSelected ? '1px solid #ff4e50' : '1px solid rgba(255,255,255,0.05)',
                                    background: isSelected ? 'rgba(255, 78, 80, 0.05)' : 'rgba(0,0,0,0.2)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px',
                                    cursor: 'pointer'
                                }}
                            >
                                <div style={{ color: isSelected ? '#ff4e50' : 'var(--text-secondary)' }}>
                                    {isSelected ? <CheckSquare size={20} /> : <Square size={20} />}
                                </div>
                                
                                <div style={{ position: 'relative' }}>
                                    <img src={`https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/${friend.icon}.jpg`} alt="" style={{ width: '36px', height: '36px', borderRadius: '50%' }} />
                                    <div style={{ 
                                        position: 'absolute', bottom: 0, right: 0, width: '10px', height: '10px', borderRadius: '50%', 
                                        background: getAvailabilityColor(friend.availability),
                                        border: '1.5px solid black'
                                    }} />
                                </div>

                                <div style={{ flex: 1, overflow: 'hidden' }}>
                                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{friend.name}</div>
                                    <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>{friend.availability.toUpperCase()} {friend.groupName ? ` • ${friend.groupName}` : ''}</div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="card" style={{ marginTop: '15px', background: 'rgba(255, 78, 80, 0.05)', border: '1px solid rgba(255, 78, 80, 0.2)', padding: '12px' }}>
                <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                    <AlertCircle size={20} color="#ff4e50" />
                    <p style={{ fontSize: '0.8rem', margin: 0, color: '#ff4e50' }}><strong>Warning:</strong> Action is permanent. Friends will not be notified.</p>
                </div>
            </div>
        </div>
    );
};

export default React.memo(FriendManagerTab);
