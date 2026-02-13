import React from 'react';

const Sidebar = ({ apps, activeAppId, onAppSelect, settings, onOpenSettings }) => {
    const handleAppClick = (appId) => {
        if (onAppSelect) {
            onAppSelect(appId);
        }
    };

    const sidebarClasses = [
        'sidebar',
        settings?.sidebarPosition === 'right' ? 'position-right' : '',
        settings?.compactMode === 'true' ? 'compact-mode' : ''
    ].join(' ');

    return (
        <div className={sidebarClasses}>
            <div className="apps-list" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                {apps.map((app) => (
                    <button
                        key={app.id}
                        onClick={() => handleAppClick(app.id)}
                        className={`sidebar-item ${activeAppId === app.id ? 'active' : ''}`}
                        title={app.name}
                    >
                        <div className="app-icon">
                            {app.iconUrl ? (
                                <img
                                    src={app.iconUrl}
                                    alt={app.name}
                                    className={`icon-image ${settings?.theme === 'light' && activeAppId !== app.id ? 'invert-icon' : ''}`}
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
                ))}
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
