import React, { useState, useEffect } from 'react';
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

    // Default Settings
    const [settings, setSettings] = useState({
        theme: 'dark',
        accentColor: '#4CAF50',
        sidebarPosition: 'left',
        compactMode: 'false'
    });

    useEffect(() => {
        const init = async () => {
            if (window.api) {
                // Load Apps
                if (window.api.getApps) {
                    const appList = await window.api.getApps();
                    console.log('App List Loaded:', appList);
                    setApps(appList);
                    if (appList.length > 0) {
                        setActiveAppId(appList[0].id);
                        if (window.api.switchTab) {
                            window.api.switchTab(appList[0].id);
                        }
                    }
                }

                // Load Settings
                if (window.api.getSettings) {
                    const savedSettings = await window.api.getSettings();
                    console.log('Settings Loaded:', savedSettings);
                    setSettings(prev => ({ ...prev, ...savedSettings }));
                    // Apply initial accent color
                    if (savedSettings.accentColor) {
                        document.documentElement.style.setProperty('--accent-color', savedSettings.accentColor);
                    }
                }
            } else {
                console.warn('window.api not available!');
            }
        };
        init();

        // Listeners
        if (window.api && window.api.onShortcutSwitch) {
            window.api.onShortcutSwitch((id) => setActiveAppId(id));
        }

        if (window.api && window.api.onNotificationUpdate) {
            window.api.onNotificationUpdate(({ appId, count }) => {
                setApps(prevApps => prevApps.map(app =>
                    app.id === appId ? { ...app, notificationCount: count } : app
                ));
            });
        }

        if (window.api && window.api.onToggleSearch) {
            window.api.onToggleSearch(() => setShowSearch(prev => !prev));
        }

        if (window.api && window.api.onAppCrashed) {
            window.api.onAppCrashed((id) => {
                console.log('App crashed:', id);
                setCrashedApps(prev => {
                    const next = new Set(prev);
                    next.add(id);
                    return next;
                });
            });
        }
    }, []);

    const handleAppSwitch = (appId) => {
        setActiveAppId(appId);
        if (window.api && window.api.switchTab) {
            window.api.switchTab(appId);
        } else if (window.api && window.api.switchView) {
            window.api.switchView(appId);
        }
    };

    const handleSettingChange = (key, value) => {
        setSettings(prev => ({ ...prev, [key]: value }));
        // Apply CSS variables dynamically if needed
        if (key === 'accentColor') {
            document.documentElement.style.setProperty('--accent-color', value);
        }
        // Save to backend
        if (window.api && window.api.saveSetting) {
            window.api.saveSetting(key, value);
        }
    };

    // Derived classes
    const containerClasses = [
        'app-container',
        settings.theme === 'light' ? 'light-theme' : ''
    ].join(' ');

    return (
        <div className={containerClasses}>
            <div className="title-bar">Web Workspace OS</div>
            <ErrorBoundary>
                <Sidebar
                    apps={apps}
                    activeAppId={activeAppId}
                    onAppSelect={handleAppSwitch}
                    settings={settings}
                    onOpenSettings={() => {
                        setShowSettings(true);
                        if (window.api && window.api.toggleSettingsView) {
                            window.api.toggleSettingsView(true);
                        }
                    }}
                    crashedApps={crashedApps}
                />
            </ErrorBoundary>
            <ErrorBoundary>
                <div className="content-placeholder">
                    {activeAppId && crashedApps.has(activeAppId) ? (
                        <div className="error-fallback-container">
                            <h3>{apps.find(a => a.id === activeAppId)?.name || 'App'} Crashed</h3>
                            <p className="error-message">The process for this app has terminated unexpectedly.</p>
                            <button className="error-retry-button" onClick={() => {
                                setCrashedApps(prev => {
                                    const next = new Set(prev);
                                    next.delete(activeAppId);
                                    return next;
                                });
                                if (window.api && window.api.switchTab) window.api.switchTab(activeAppId);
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
                        if (window.api && window.api.toggleSettingsView) {
                            window.api.toggleSettingsView(false);
                        }
                    }}
                    onSave={handleSettingChange}
                />
            )}
        </div>
    );
}

export default App;
