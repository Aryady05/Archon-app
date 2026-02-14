import React from 'react';
import { Reorder } from 'framer-motion';

const Sidebar = ({ apps, activeAppId, secondaryAppId, onAppSelect, settings, onOpenSettings, onReorder }) => {
    const handleAppClick = (appId) => {
        if (onAppSelect) {
            onAppSelect(appId);
        }
    };

    const handleContextMenu = (e, app) => {
        e.preventDefault();
        const menu = [
            { label: `Reload ${app.name}`, action: 'reload', data: app.id },
            { label: 'Unpin from Sidebar', action: 'toggle-pin', data: app.id },
            { label: 'Open in Split View', action: 'split-view', data: app.id },
            { type: 'separator' },
            { label: 'Reset Icon', action: 'reset-icon', data: app.id },
            { label: 'Unread: Mark as read', action: 'clear-notifications', data: app.id }
        ];

        // Handle unpin directly if supported, or let main process handle it via 'context-menu-command'
        // But main.js handles context-menu-command -> sends back to renderer? 
        // Let's check main.js 'show-context-menu' implementation.
        // It sends 'context-menu-command' back to sender.
        // So I need to handle 'context-menu-command' in App.jsx or Sidebar logic?
        // Wait, context menu is usually handled in main or passed back.
        // I will assume standard context menu flow.

        globalThis.api?.showContextMenu?.(menu);
    };

    const sidebarClasses = [
        'sidebar',
        settings?.sidebarPosition === 'right' ? 'position-right' : '',
        settings?.compactMode === 'true' ? 'compact-mode' : ''
    ].join(' ');

    return (
        <div className={sidebarClasses}>
            <div className="sidebar-divider"></div>

            <Reorder.Group
                axis="y"
                values={apps}
                onReorder={onReorder}
                className="apps-list"
                style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    width: '100%',
                    padding: 0,
                    margin: 0,
                    listStyle: 'none'
                }}
            >
                {apps.map((app) => (
                    <Reorder.Item
                        key={app.id}
                        value={app}
                        style={{ listStyle: 'none' }}
                    >
                        <button
                            onClick={() => handleAppClick(app.id)}
                            onContextMenu={(e) => handleContextMenu(e, app)}
                            className={`sidebar-item ${(activeAppId === app.id || secondaryAppId === app.id) ? 'active' : ''}`}
                            title={app.name}
                            style={{
                                outline: 'none',
                                borderLeft: secondaryAppId === app.id ? '3px solid var(--accent-color)' : 'none'
                            }}
                        >
                            <div className="app-icon">
                                {app.iconUrl ? (
                                    <img
                                        src={app.iconUrl}
                                        alt={app.name}
                                        className={`icon-image ${settings?.theme === 'light' && activeAppId !== app.id ? 'invert-icon' : ''}`}
                                        style={{ pointerEvents: 'none' }}
                                    />
                                ) : (
                                    app.name.substring(0, 2).toUpperCase()
                                )}
                            </div>
                            {app.notificationCount > 0 && settings?.compactMode !== 'true' && (
                                <div className="notification-badge">
                                    {app.notificationCount}
                                </div>
                            )}
                        </button>
                    </Reorder.Item>
                ))}
            </Reorder.Group>

            <div
                className={`sidebar-item ${activeAppId === 'inbox' ? 'active' : ''}`}
                onClick={() => onAppSelect('inbox')}
                title="Inbox"
            >
                <div className="app-icon">
                    <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                        <polyline points="22,6 12,13 2,6"></polyline>
                    </svg>
                    {/* Placeholder for unread count badge */}
                    {/* <div className="unread-badge"></div> */}
                </div>
            </div>

            <button
                className={`sidebar-item ${settings?.notificationsMuted ? 'active' : ''}`}
                onClick={settings?.onToggleNotifications}
                title={settings?.notificationsMuted ? "Enable Notifications" : "Disable Notifications"}
            >
                <div className="app-icon" style={{ backgroundColor: 'transparent', border: 'none' }}>
                    <span style={{ fontSize: '20px', filter: settings?.theme === 'light' ? 'invert(1)' : 'none' }}>
                        {settings?.notificationsMuted ? '🔕' : '🔔'}
                    </span>
                </div>
            </button>

            <button className="sidebar-item" onClick={onOpenSettings} title="Settings">
                <div className="app-icon" style={{ backgroundColor: 'transparent', border: '1px solid #555' }}>
                    <span style={{ fontSize: '20px', filter: settings?.theme === 'light' ? 'invert(1)' : 'none' }}>⚙️</span>
                </div>
            </button>
            <div style={{ height: 10 }}></div>
        </div>
    );
};

export default Sidebar;
