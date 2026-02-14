import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Sidebar from './components/Sidebar';
import SearchOverlay from './components/SearchOverlay';
import SettingsModal from './components/SettingsModal';
import ErrorBoundary from './components/ErrorBoundary';
import InboxView from './components/InboxView';

import AppLibrary from './components/AppLibrary';

function App() {
    const [apps, setApps] = useState([]);
    const [activeAppId, setActiveAppId] = useState(null);
    const [secondaryAppId, setSecondaryAppId] = useState(null);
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

        let appList = await api.getApps?.();
        if (appList) {
            const savedOrder = await api.getAppOrder?.();
            if (savedOrder && savedOrder.length > 0) {
                const orderMap = new Map(savedOrder.map((id, index) => [id, index]));
                appList.sort((a, b) => {
                    const indexA = orderMap.has(a.id) ? orderMap.get(a.id) : 999;
                    const indexB = orderMap.has(b.id) ? orderMap.get(b.id) : 999;
                    return indexA - indexB;
                });
            }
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

        // Listen for split screen updates from main process (triggered by context menu)
        api.onSplitUpdated?.(({ primaryId, secondaryId }) => {
            setActiveAppId(primaryId);
            setSecondaryAppId(secondaryId);
        });

        api.onSettingsOverlay?.(({ show, screenshot }) => {
            setSettingsOverlay(show ? screenshot : null);
        });

        api.onAppListUpdate?.((updatedApps) => {
            setApps(prev => {
                // Merge updates (keep notifications/order if needed, or just replace?)
                // If updatedApps comes from ViewManager.getAppList(), it has fresh pinned state.
                // We should respect the order if savedOrder exists, but usually re-sorting happens.
                // Let's just setApps and let the init logic sort it? 
                // Or better, just map the new properties to existing state to preserve ephemeral things?
                // ViewManager sends full list.
                // We need to re-apply saved order if we overwrite.
                // For now, simpler to just set it, but we might lose order if we don't re-sort.
                // ViewManager.getAppList sorts by pinned status now. 
                // If we want custom order, we need to apply it.

                // Let's just Use the new list.
                return updatedApps;
            });
        });

        // Listen for context menu commands from main process
        api.onContextMenuCommand?.((command, data) => {
            console.log(`[App] Context Menu Command: ${command}`, data);
            if (command === 'toggle-pin') {
                api.togglePin?.(data);
            }
            if (command === 'reload') {
                api.reloadApp?.(data);
            }
            if (command === 'split-view') {
                // Determine logic for split view (set as secondary)
                // For now, just try setting as secondary. 
                // In future, might need current active logic.
                api.setSecondaryView?.(data);
            }
            if (command === 'clear-notifications') {
                api.clearNotifications?.(data);
            }
            // 'reset-icon' not yet implemented in API/Main, skipping for now or adding if needed.
        });
    }, [initData]);

    // Use a separate variable if you want to keep 'settingsOverlay' state logic clean
    const [settingsOverlay, setSettingsOverlay] = useState(null);



    const handleAppSwitch = (appId) => {
        setActiveAppId(appId);
        setSecondaryAppId(null);
        globalThis.api?.switchView?.(appId);
    };

    const handleSettingChange = (key, value) => {
        setSettings(prev => ({ ...prev, [key]: value }));
        if (key === 'accentColor') {
            document.documentElement.style.setProperty('--accent-color', value);
            document.body.style.setProperty('--accent-color', value);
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

    const handleReorder = (newApps) => {
        setApps(newApps);
        const newOrder = newApps.map(app => app.id);
        globalThis.api?.saveAppOrder?.(newOrder);
    };

    const sidebarSettings = {
        ...settings,
        onToggleNotifications: toggleNotifications
    };

    return (
        <div className={`app-container ${settings.theme}-theme`}>
            <div className="title-bar">
                <span>Archon</span>
                <AppLibrary />
            </div>
            <ErrorBoundary>
                <Sidebar
                    apps={apps.filter(app => app.pinned)}
                    activeAppId={activeAppId}
                    secondaryAppId={secondaryAppId}
                    onAppSelect={handleAppSwitch}
                    settings={sidebarSettings}
                    onOpenSettings={() => {
                        setShowSettings(true);
                        globalThis.api?.toggleSettingsView?.(true);
                    }}
                    onReorder={handleReorder}
                    crashedApps={crashedApps}
                />
            </ErrorBoundary>
            <ErrorBoundary>
                <div className="content-placeholder">
                    {activeAppId === 'inbox' ? (
                        <InboxView onSelectMessage={(appId) => handleAppSwitch(appId)} />
                    ) : activeAppId && crashedApps.has(activeAppId) ? (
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
                        <div className="placeholder-text">
                            {secondaryAppId ? 'Split-Screen Active' : 'Select an app to view'}
                        </div>
                    )}
                </div>
            </ErrorBoundary>
            <AnimatePresence>
                {settingsOverlay && (
                    <motion.div
                        key="settings-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            backgroundImage: `url(${settingsOverlay})`,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                            filter: 'blur(10px) brightness(0.7)',
                            zIndex: 900 // Below Settings (1000) but above everything else
                        }}
                    />
                )}
            </AnimatePresence>
            {showSearch && <SearchOverlay onClose={() => setShowSearch(false)} />}
            <AnimatePresence>
                {showSettings && (
                    <SettingsModal
                        key="settings-modal"
                        settings={settings}
                        onClose={() => {
                            setShowSettings(false);
                            globalThis.api?.toggleSettingsView?.(false);
                        }}
                        onSave={handleSettingChange}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}

export default App;
