import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import SearchOverlay from './components/SearchOverlay';
import SettingsModal from './components/SettingsModal';
import ErrorBoundary from './components/ErrorBoundary';

function App() {
    const [apps, setApps] = useState([]);
    const [activeAppId, setActiveAppId] = useState(null);
    const [showSearch, setShowSearch] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [crashedApps, setCrashedApps] = useState(new Set());

    const [settings, setSettings] = useState({
        theme: 'dark',
        accentColor: '#4CAF50',
        sidebarPosition: 'left',
        compactMode: 'false'
    });

    const initData = useCallback(async () => {
        const api = globalThis.api;
        if (!api) return;

        const appList = await api.getApps?.();
        if (appList) {
            setApps(appList);
            if (appList.length > 0) {
                setActiveAppId(appList[0].id);
                api.switchView?.(appList[0].id);
            }
        }

        const savedSettings = await api.getSettings?.();
        if (savedSettings) {
            setSettings(prev => ({ ...prev, ...savedSettings }));
            if (savedSettings.accentColor) {
                document.documentElement.style.setProperty('--accent-color', savedSettings.accentColor);
            }
        }
    }, []);

    useEffect(() => {
        initData();

        const api = globalThis.api;
        if (!api) return;

        api.onShortcutSwitch?.((id) => setActiveAppId(id));
        api.onNotificationUpdate?.(({ appId, count }) => {
            setApps(prev => prev.map(app => app.id === appId ? { ...app, notificationCount: count } : app));
        });
        api.onToggleSearch?.(() => setShowSearch(prev => !prev));
        api.onAppCrashed?.((id) => {
            setCrashedApps(prev => {
                const next = new Set(prev);
                next.add(id);
                return next;
            });
        });
    }, [initData]);

    const handleAppSwitch = (appId) => {
        setActiveAppId(appId);
        globalThis.api?.switchView?.(appId);
    };

    const handleSettingChange = (key, value) => {
        setSettings(prev => ({ ...prev, [key]: value }));
        if (key === 'accentColor') {
            document.documentElement.style.setProperty('--accent-color', value);
        }
        globalThis.api?.saveSetting?.(key, value);
    };

    const toggleNotifications = () => {
        setSettings(prev => {
            const newValue = !prev.notificationsMuted;
            handleSettingChange('notificationsMuted', newValue);
            return { ...prev, notificationsMuted: newValue };
        });
    };

    const sidebarSettings = {
        ...settings,
        onToggleNotifications: toggleNotifications
    };

    return (
        <div className={`app-container ${settings.theme}-theme`}>
            <div className="title-bar">Archon</div>
            <ErrorBoundary>
                <Sidebar
                    apps={apps}
                    activeAppId={activeAppId}
                    onAppSelect={handleAppSwitch}
                    settings={sidebarSettings}
                    onOpenSettings={() => {
                        setShowSettings(true);
                        globalThis.api?.toggleSettingsView?.(true);
                    }}
                    crashedApps={crashedApps}
                />
            </ErrorBoundary>
            <ErrorBoundary>
                <div className="content-placeholder">
                    {activeAppId && crashedApps.has(activeAppId) ? (
                        <div className="error-fallback-container">
                            <h3>{apps.find(a => a.id === activeAppId)?.name || 'App'} Crashed</h3>
                            <button className="error-retry-button" onClick={() => {
                                setCrashedApps(prev => {
                                    const next = new Set(prev);
                                    next.delete(activeAppId);
                                    return next;
                                });
                                globalThis.api?.switchView?.(activeAppId);
                            }}>Restart App Instance</button>
                        </div>
                    ) : (
                        <div className="placeholder-text">Select an app to view</div>
                    )}
                </div>
            </ErrorBoundary>
            {showSearch && <SearchOverlay onClose={() => setShowSearch(false)} />}
            {showSettings && (
                <SettingsModal
                    settings={settings}
                    onClose={() => {
                        setShowSettings(false);
                        globalThis.api?.toggleSettingsView?.(false);
                    }}
                    onSave={handleSettingChange}
                />
            )}
        </div>
    );
}

export default App;
