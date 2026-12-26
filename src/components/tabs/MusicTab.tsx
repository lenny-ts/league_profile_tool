import React, { useState, useRef, useEffect } from 'react';
import { openUrl } from "@tauri-apps/plugin-opener";
import { LcuInfo } from '../../hooks/useLcu';
import { MusicBioSettings, DEFAULT_IDLE_BIO, clampPollInterval } from '../../hooks/useMusicSync';
import { Disc3, HelpCircle, ChevronRight, ChevronDown, ExternalLink, Activity, Info } from 'lucide-react';
import { AutoExpandingTextarea } from '../../hooks/useAutoGrowingTextarea';

interface MusicTabProps {
    lcu: LcuInfo | null;
    musicBio: MusicBioSettings;
    setMusicBio: (updater: Partial<MusicBioSettings> | ((prev: MusicBioSettings) => MusicBioSettings)) => void;
    showToast: (text: string, type: string) => void;
    addLog: (msg: string) => void;
    applyIdleBio: () => Promise<void>;
}

const normalizeLastFmUsername = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return "";
    const lastFmUsernameRegex = /last\.fm\/user\/([^/?#]+)/i;
    const match = lastFmUsernameRegex.exec(trimmed);
    if (!match?.[1]) return trimmed;
    try {
        return decodeURIComponent(match[1]);
    } catch {
        // Malformed percent-encoding: keep the entered value instead of throwing
        return trimmed;
    }
};

const StatusBadge: React.FC<{
    ok: boolean;
    label: string;
    dotColor?: string;
    showGlow?: boolean;
}> = ({ ok, label, dotColor, showGlow }) => {
    const defaultDotColor = ok ? '#00ff88' : '#ffb347';
    const finalDotColor = dotColor || defaultDotColor;
    const glow = showGlow ?? ok;
    return (
        <span className={`music-badge ${ok ? "ok" : "warn"}`} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <div className="status-dot" style={{
                background: finalDotColor,
                boxShadow: glow ? `0 0 5px ${finalDotColor}` : 'none'
            }}></div> {label}
        </span>
    );
};

const MusicTab: React.FC<MusicTabProps> = ({ lcu, musicBio, setMusicBio, showToast, addLog, applyIdleBio }) => {
    const [lastFmCheckLoading, setLastFmCheckLoading] = useState(false);

    const canEnableCurrentSource = !!musicBio.lastfmUsername.trim() && !!musicBio.lastfmApiKey.trim();
    const musicIsActive = musicBio.enabled && !!lcu;

    // Auto-hide help if already setup
    const [showHelp, setShowHelp] = useState(!(musicBio.lastfmUsername.trim() && musicBio.lastfmApiKey.trim()));
    const helpAutoDismissedRef = useRef(!(musicBio.lastfmUsername.trim() && musicBio.lastfmApiKey.trim()));

    // Auto-dismiss help once credentials hydrate from storage
    useEffect(() => {
        if (!helpAutoDismissedRef.current && musicBio.lastfmUsername.trim() && musicBio.lastfmApiKey.trim()) {
            setShowHelp(false);
            helpAutoDismissedRef.current = true;
        }
    }, [musicBio.lastfmUsername, musicBio.lastfmApiKey]);

    const enableMusicSync = () => {
        if (!canEnableCurrentSource) {
            showToast("Complete account fields first", "error");
            return;
        }
        setMusicBio(prev => ({ ...prev, enabled: true }));
        showToast("Music sync enabled", "success");
    };

    const disableMusicSync = async () => {
        setMusicBio(prev => ({ ...prev, enabled: false }));
        try {
            await applyIdleBio();
        } catch (err) {
            addLog(`Failed to restore idle bio on disable: ${err}`);
        }
        showToast("Music sync disabled", "success");
    };

    const handleTestLastFm = async () => {
        const username = musicBio.lastfmUsername.trim();
        const apiKey = musicBio.lastfmApiKey.trim();
        if (!username || !apiKey) {
            showToast("Insert Last.fm username and API key", "error");
            return;
        }

        setLastFmCheckLoading(true);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10_000);
        try {
            const url = `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${encodeURIComponent(username)}&api_key=${encodeURIComponent(apiKey)}&format=json&limit=1`;
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const payload = await response.json();
            if (!payload?.recenttracks?.track) throw new Error("Invalid response");

            showToast("Last.fm connected", "success");
            addLog("Last.fm credentials validated.");
        } catch (err) {
            if (controller.signal.aborted) {
                showToast("Last.fm connection timed out. Try again.", "error");
                addLog("Last.fm connection test timed out.");
            } else {
                showToast("Last.fm validation failed", "error");
                addLog(`Last.fm validation failed: ${err}`);
            }
        } finally {
            clearTimeout(timeout);
            setLastFmCheckLoading(false);
        }
    };

    const openSetup = async () => {
        try {
            await openUrl("https://www.last.fm/api/account/create");
        } catch (err) {
            addLog(`Failed to open Last.fm setup: ${err}`);
        }
    };

    return (
        <div className="tab-content fadeIn">
            <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '15px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Disc3 size={20} style={{ color: 'var(--hextech-gold)' }} />
                        <h3 className="card-title" style={{ margin: 0 }}>Music Auto Bio</h3>
                    </div>

                    <div className="music-badges" style={{ margin: 0, gap: '6px' }}>
                        <StatusBadge ok={!!lcu} label="LCU" />
                        <StatusBadge ok={canEnableCurrentSource} label="Last.fm" />
                        <StatusBadge
                            ok={musicIsActive}
                            label="Auto Bio"
                            dotColor={musicBio.enabled ? '#00ff88' : '#a09b8c'}
                            showGlow={musicBio.enabled}
                        />
                    </div>
                </div>

                <p className="music-subtitle" style={{ marginBottom: '20px' }}>
                    Configure Last.fm once. Then your League bio updates automatically while you listen.
                </p>

                <div style={{ marginBottom: '20px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', borderRadius: '8px', overflow: 'hidden' }}>
                    <button
                        type="button"
                        onClick={() => setShowHelp(!showHelp)}
                        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: showHelp ? 'rgba(255,255,255,0.02)' : 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', transition: 'all 0.2s' }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <HelpCircle size={16} style={{ color: 'var(--hextech-gold)' }} />
                            <span style={{ fontSize: '0.80rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px' }}>Quick Setup Guide</span>
                        </div>
                        {showHelp ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    </button>

                    {showHelp && (
                        <div style={{ padding: '0 16px 16px 16px', borderTop: '1px solid rgba(255,255,255,0.05)', animation: 'fadeIn 0.2s' }}>
                            <div className="music-step-grid" style={{ marginTop: '16px', marginBottom: 0 }}>
                                <div className="music-step-card">
                                    <div className="music-step-kicker">Step 1</div>
                                    <h4>Get Last.fm API Key</h4>
                                    <p style={{ fontSize: '0.75rem' }}>Create your API key in one click.</p>
                                    <button type="button" className="ghost-btn" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }} onClick={openSetup}>
                                        <ExternalLink size={12} /> Open Last.fm
                                    </button>
                                </div>
                                <div className="music-step-card">
                                    <div className="music-step-kicker">Step 2</div>
                                    <h4>Connect Account</h4>
                                    <p style={{ fontSize: '0.75rem' }}>Paste username and API key below.</p>
                                    <button type="button" className="ghost-btn" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }} onClick={handleTestLastFm} disabled={lastFmCheckLoading || !canEnableCurrentSource}>
                                        <Activity size={12} /> {lastFmCheckLoading ? "Checking..." : "Test Setup"}
                                    </button>
                                </div>
                                <div className="music-step-card">
                                    <div className="music-step-kicker">Step 3</div>
                                    <h4>Enable Auto Bio</h4>
                                    <p style={{ fontSize: '0.75rem' }}>Keep your bio always updated.</p>
                                    <button type="button" className="primary-btn" style={{ width: '100%', padding: '6px 12px', fontSize: '0.75rem' }} onClick={enableMusicSync} disabled={!lcu}>
                                        Enable Sync
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="music-form-grid" style={{ marginBottom: '16px' }}>
                    <div className="input-group" style={{ margin: 0 }}>
                        <label htmlFor="lastfm-user">Last.fm Username / URL</label>
                        <input
                            id="lastfm-user"
                            value={musicBio.lastfmUsername}
                            onChange={(e) => {
                                const val = e.target.value;
                                setMusicBio(prev => ({ ...prev, lastfmUsername: normalizeLastFmUsername(val) }));
                            }}
                            placeholder="last.fm/user/yourname or yourname"
                        />
                    </div>
                    <div className="input-group" style={{ margin: 0 }}>
                        <label htmlFor="lastfm-key">Last.fm API Key</label>
                        <input
                            id="lastfm-key"
                            value={musicBio.lastfmApiKey}
                            onChange={(e) => setMusicBio(prev => ({ ...prev, lastfmApiKey: e.target.value.trim() }))}
                            placeholder="paste your Last.fm API key"
                        />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px', marginBottom: '16px' }}>
                    <div className="input-group" style={{ margin: 0 }}>
                        <label htmlFor="bio-template">Bio Template</label>
                        <AutoExpandingTextarea
                            id="bio-template"
                            value={musicBio.template}
                            onChange={(e) => setMusicBio(prev => ({ ...prev, template: e.target.value }))}
                            placeholder="Listening to {title} - {artist}"
                            minRows={5}
                            maxRows={200}
                            style={{ background: 'rgba(0, 0, 0, 0.3)', fontFamily: 'monospace', fontSize: '0.80rem' }}
                        />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '6px', fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
                            <Info size={10} /> Use: {"{title}"} {"{artist}"} {"{album}"} {"{source}"}
                        </div>
                    </div>
                    <div className="input-group" style={{ margin: 0 }}>
                        <label htmlFor="idle-text">Idle Text (When no music plays)</label>
                        <AutoExpandingTextarea
                            id="idle-text"
                            value={musicBio.idleText}
                            onChange={(e) => setMusicBio(prev => ({ ...prev, idleText: e.target.value }))}
                            placeholder={DEFAULT_IDLE_BIO}
                            minRows={5}
                            maxRows={200}
                            style={{ background: 'rgba(0, 0, 0, 0.3)', fontFamily: 'monospace', fontSize: '0.80rem' }}
                        />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px', fontSize: '0.65rem', color: 'var(--text-secondary)' }}>
                            <Info size={10} /> {musicBio.idleText.length} chars. This replaces your Profile Bio when music sync is active. Use multiple lines for ASCII art.
                        </div>
                    </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: '16px', borderTop: '1px solid var(--glass-border)' }}>
                    <div className="input-group" style={{ margin: 0, width: '140px' }}>
                        <label htmlFor="sync-interval">Sync Interval (sec)</label>
                        <input
                            id="sync-interval"
                            type="number"
                            min={5}
                            max={120}
                            step={1}
                            style={{ padding: '10px 14px' }}
                            value={musicBio.pollIntervalSec}
                            onChange={(e) => setMusicBio(prev => ({ ...prev, pollIntervalSec: clampPollInterval(Number(e.target.value)) }))}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button type="button" className="ghost-btn" onClick={disableMusicSync} disabled={!musicBio.enabled}>
                            DISABLE
                        </button>
                        <button type="button" className="primary-btn" style={{ padding: '10px 24px', display: 'flex', alignItems: 'center', gap: '8px' }} onClick={enableMusicSync} disabled={!lcu}>
                            {musicBio.enabled && <Activity size={16} className={musicBio.enabled ? "spin" : ""} />}
                            {musicBio.enabled ? "SYNCING BIO..." : "START SYNC"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default React.memo(MusicTab);
