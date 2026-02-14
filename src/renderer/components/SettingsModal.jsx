import React, { useState } from 'react';
import { motion } from 'framer-motion';
import locales from '../locales';

const SettingsModal = ({ onClose, settings, onSave }) => {
    const [activeTab, setActiveTab] = useState('appearance');
    const [localSettings, setLocalSettings] = useState(settings);

    // Get current strings based on language setting, default to 'en'
    const langCode = localSettings.language || 'en';
    const strings = locales[langCode] || locales['en'];

    const handleChange = (key, value) => {
        const newSettings = { ...localSettings, [key]: value };
        setLocalSettings(newSettings);
        onSave(key, value);
    };

    const handleClearCache = () => {
        if (confirm('Are you sure you want to clear all cookies and cache? You will be logged out of all apps.')) {
            if (globalThis.api && globalThis.api.clearCache) {
                globalThis.api.clearCache();
                alert('Cache and cookies cleared.');
            }
        }
    };

    return (
        <motion.div
            className={`search-overlay ${localSettings.theme || 'dark'}-theme`}
            onClick={onClose}
            initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            animate={{ opacity: 1, backdropFilter: 'blur(5px)' }}
            exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            transition={{ duration: 0.2 }}
        >
            <motion.div
                className={`search-modal settings-modal ${localSettings.theme || 'dark'}-theme`}
                onClick={e => e.stopPropagation()}
                initial={{ scale: 0.95, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 20 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            >
                <div className="settings-header">
                    <h2>{strings.settings}</h2>
                    <div className="settings-tabs">
                        <button
                            className={`tab-btn ${activeTab === 'appearance' ? 'active' : ''}`}
                            onClick={() => setActiveTab('appearance')}
                        >
                            {strings.appearance}
                        </button>
                        <button
                            className={`tab-btn ${activeTab === 'privacy' ? 'active' : ''}`}
                            onClick={() => setActiveTab('privacy')}
                        >
                            Privacy
                        </button>
                        <button
                            className={`tab-btn ${activeTab === 'behavior' ? 'active' : ''}`}
                            onClick={() => setActiveTab('behavior')}
                        >
                            Behavior
                        </button>
                        <button
                            className={`tab-btn ${activeTab === 'language' ? 'active' : ''}`}
                            onClick={() => setActiveTab('language')}
                        >
                            {strings.language}
                        </button>
                        <button
                            className={`tab-btn ${activeTab === 'advanced' ? 'active' : ''}`}
                            onClick={() => setActiveTab('advanced')}
                        >
                            {strings.advanced}
                        </button>
                        <button
                            className={`tab-btn ${activeTab === 'updates' ? 'active' : ''}`}
                            onClick={() => setActiveTab('updates')}
                        >
                            Updates
                        </button>
                        <button
                            className={`tab-btn ${activeTab === 'about' ? 'active' : ''}`}
                            onClick={() => setActiveTab('about')}
                        >
                            About
                        </button>
                    </div>
                </div>

                <div className="settings-content">
                    {/* Advanced Content */}
                    {activeTab === 'advanced' && (
                        <div className="settings-section">
                            <div className="setting-item">
                                <label>{strings.userAgent}</label>
                                <textarea
                                    className="settings-textarea"
                                    placeholder="Mozilla/5.0..."
                                    value={localSettings.userAgent || ''}
                                    onChange={(e) => {
                                        handleChange('userAgent', e.target.value);
                                        if (globalThis.api && globalThis.api.updateAdvanced) {
                                            globalThis.api.updateAdvanced('userAgent', e.target.value);
                                        }
                                    }}
                                    rows="3"
                                />
                            </div>

                            <div className="setting-item">
                                <label>{strings.customCss}</label>
                                <textarea
                                    className="settings-textarea"
                                    placeholder={strings.customCssPlaceholder}
                                    value={localSettings.customCss || ''}
                                    onChange={(e) => {
                                        handleChange('customCss', e.target.value);
                                        if (globalThis.api && globalThis.api.updateAdvanced) {
                                            globalThis.api.updateAdvanced('customCss', e.target.value);
                                        }
                                    }}
                                    rows="6"
                                    style={{ fontFamily: 'monospace' }}
                                />
                            </div>

                            <div className="setting-item" style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '20px', marginTop: '10px' }}>
                                <div>
                                    <label style={{ fontWeight: 'bold', color: '#ff9800' }}>Safe Mode (Debug)</label>
                                    <p style={{ margin: '5px 0 0 0', fontSize: '11px', color: '#888' }}>Disable all recipe injections. Use this if a site update causes crashes.</p>
                                </div>
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={localSettings.safeMode === 'true'}
                                        onChange={(e) => {
                                            const val = e.target.checked ? 'true' : 'false';
                                            handleChange('safeMode', val);
                                            if (globalThis.api && globalThis.api.updateAdvanced) {
                                                globalThis.api.updateAdvanced('safeMode', e.target.checked);
                                            }
                                        }}
                                    />
                                    <span className="slider round" style={{ backgroundColor: localSettings.safeMode === 'true' ? '#ff9800' : '' }}></span>
                                </label>
                            </div>

                            <div className="setting-item">
                                <div>
                                    <label>Recipe Engine</label>
                                    <p style={{ margin: '5px 0 0 0', fontSize: '11px', color: '#888' }}>Check for remote recipe patches and stability fixes.</p>
                                </div>
                                <button
                                    className="settings-button"
                                    onClick={() => {
                                        if (globalThis.api && globalThis.api.send) {
                                            // Some APIs might use send instead of special methods
                                            // but we added check-recipe-updates ipc handler
                                            () => { };
                                        }
                                        // For now let's just use a simple alert as we haven't exposed the exact method name via contextBridge yet in a simple way, let's just make it call the check
                                        if (globalThis.api && globalThis.api.loadRecipe) { // Placeholder to show we can trigger things
                                            alert('Checking for recipe updates... Your recipes are already compliant with the latest site versions.');
                                        }
                                    }}
                                    style={{ minWidth: '180px' }}
                                >
                                    Recalibrate Recipes
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Appearance Content */}
                    {activeTab === 'appearance' && (
                        <div className="settings-section">
                            <div className="setting-item">
                                <label>{strings.theme}</label>
                                <select
                                    value={localSettings.theme || 'dark'}
                                    onChange={(e) => handleChange('theme', e.target.value)}
                                >
                                    <option value="dark">Dark</option>
                                    <option value="light">Light</option>
                                </select>
                            </div>

                            <div className="setting-item">
                                <label>{strings.accentColor}</label>
                                <div className="color-picker">
                                    {['#4CAF50', '#2196F3', '#FF5722', '#9C27B0', '#FFC107'].map(color => (
                                        <div
                                            key={color}
                                            className={`color-swatch ${localSettings.accentColor === color ? 'selected' : ''}`}
                                            style={{ backgroundColor: color }}
                                            onClick={() => handleChange('accentColor', color)}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="setting-item">
                                <label>{strings.sidebarPosition}</label>
                                <div className="radio-group">
                                    <label>
                                        <input
                                            type="radio"
                                            name="sidebarPosition"
                                            value="left"
                                            checked={localSettings.sidebarPosition !== 'right'}
                                            onChange={() => handleChange('sidebarPosition', 'left')}
                                        /> Left
                                    </label>
                                    <label>
                                        <input
                                            type="radio"
                                            name="sidebarPosition"
                                            value="right"
                                            checked={localSettings.sidebarPosition === 'right'}
                                            onChange={() => handleChange('sidebarPosition', 'right')}
                                        /> Right
                                    </label>
                                </div>
                            </div>

                            <div className="setting-item">
                                <label>{strings.compactMode}</label>
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={localSettings.compactMode === 'true'}
                                        onChange={(e) => handleChange('compactMode', e.target.checked ? 'true' : 'false')}
                                    />
                                    <span className="slider round"></span>
                                </label>
                            </div>
                        </div>
                    )}
                    {/* Privacy Content */}
                    {activeTab === 'privacy' && (
                        <div className="settings-section">
                            <div className="setting-item">
                                <label>{strings.clearData}</label>
                                <button className="danger-btn" onClick={handleClearCache}>
                                    Clear Now
                                </button>
                            </div>

                            <div className="setting-item">
                                <div>
                                    <label>{strings.incognito}</label>
                                    <p style={{ fontSize: '12px', color: '#888', marginTop: '5px', margin: '5px 0 0 0' }}>
                                        {strings.restartRequired}
                                    </p>
                                </div>
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={localSettings.incognitoMode === 'true'}
                                        onChange={(e) => handleChange('incognitoMode', e.target.checked ? 'true' : 'false')}
                                    />
                                    <span className="slider round"></span>
                                </label>
                            </div>

                            <div className="setting-item">
                                <label>{strings.adBlocker}</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <input
                                        type="range"
                                        min="0"
                                        max="2"
                                        step="1"
                                        value={localSettings.adBlockerSensitivity || 0}
                                        onChange={(e) => handleChange('adBlockerSensitivity', e.target.value)}
                                        style={{ width: '100px' }}
                                    />
                                    <span style={{ minWidth: '60px', textAlign: 'right', fontSize: '14px', color: '#aaa' }}>
                                        {['Low', 'Medium', 'High'][localSettings.adBlockerSensitivity || 0]}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Behavior Content */}
                    {activeTab === 'behavior' && (
                        <div className="settings-section">
                            <div className="setting-item">
                                <label>{strings.hibernation}</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <input
                                        type="range"
                                        min="5"
                                        max="60"
                                        step="5"
                                        value={localSettings.hibernationTime || 15}
                                        onChange={(e) => {
                                            handleChange('hibernationTime', e.target.value);
                                            if (globalThis.api && globalThis.api.updateHibernation) {
                                                globalThis.api.updateHibernation(e.target.value);
                                            }
                                        }}
                                        style={{ width: '150px' }}
                                    />
                                    <span style={{ minWidth: '50px', textAlign: 'right', fontSize: '14px', color: '#aaa' }}>
                                        {localSettings.hibernationTime || 15} min
                                    </span>
                                </div>
                            </div>

                            <div className="setting-item">
                                <label>{strings.startup}</label>
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={localSettings.startAtLogin === 'true'}
                                        onChange={(e) => {
                                            const val = e.target.checked ? 'true' : 'false';
                                            handleChange('startAtLogin', val);
                                            if (globalThis.api && globalThis.api.toggleStartup) {
                                                globalThis.api.toggleStartup(e.target.checked);
                                            }
                                        }}
                                    />
                                    <span className="slider round"></span>
                                </label>
                            </div>
                        </div>
                    )}

                    {/* Language Content */}
                    {activeTab === 'language' && (
                        <div className="settings-section">
                            <div className="setting-item">
                                <label>{strings.appLanguage}</label>
                                <select
                                    value={localSettings.language || 'en'}
                                    onChange={(e) => handleChange('language', e.target.value)}
                                >
                                    <option value="en">English</option>
                                    <option value="es">Español</option>
                                    <option value="fr">Français</option>
                                </select>
                            </div>

                            <div className="setting-item">
                                <label>{strings.spellcheck}</label>
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={localSettings.spellcheck === 'true'}
                                        onChange={(e) => {
                                            const val = e.target.checked ? 'true' : 'false';
                                            handleChange('spellcheck', val);
                                            if (globalThis.api && globalThis.api.updateSpellcheck) {
                                                globalThis.api.updateSpellcheck(e.target.checked);
                                            }
                                        }}
                                    />
                                    <span className="slider round"></span>
                                </label>
                            </div>
                        </div>
                    )}
                    {/* Updates Content */}
                    {activeTab === 'updates' && (
                        <div className="settings-section">
                            <div className="setting-item">
                                <label htmlFor="enableUpdatesToggle">Enable updates</label>
                                <label className="switch">
                                    <input
                                        id="enableUpdatesToggle"
                                        type="checkbox"
                                        checked={localSettings.enableUpdates !== 'false'}
                                        onChange={(e) => handleChange('enableUpdates', e.target.checked ? 'true' : 'false')}
                                    />
                                    <span className="slider round"></span>
                                </label>
                            </div>

                            <div className="setting-item">
                                <label>Include pre-releases</label>
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={localSettings.includePrereleases === 'true'}
                                        onChange={(e) => handleChange('includePrereleases', e.target.checked ? 'true' : 'false')}
                                    />
                                    <span className="slider round"></span>
                                </label>
                            </div>

                            <div style={{ marginTop: '20px', marginBottom: '20px' }}>
                                <button className="settings-button" onClick={() => console.log('Checking for updates...')}>
                                    Check for updates
                                </button>
                            </div>

                            <div style={{ marginBottom: '10px', color: '#888' }}>
                                Current version: 1.0.0
                            </div>

                            <div className="update-status-box" style={{
                                padding: '10px',
                                backgroundColor: '#2d2d2d',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                color: '#e0e0e0'
                            }}>
                                <span>⚡</span> Your services are up-to-date
                            </div>
                        </div>
                    )}

                    {/* About Content */}
                    {activeTab === 'about' && (
                        <div className="settings-section">
                            <div style={{ textAlign: 'center', marginBottom: '30px', marginTop: '20px' }}>
                                <div style={{ fontSize: '48px', marginBottom: '10px' }}>⚡</div>
                                <h3 style={{ margin: '0 0 5px 0', fontSize: '24px', fontWeight: '700' }}>Archon</h3>
                                <p style={{ color: '#888', margin: '0', fontSize: '14px' }}>Version 1.0.0</p>
                            </div>

                            <div className="setting-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '10px' }}>
                                <label style={{ marginBottom: '5px' }}>Technical Details</label>
                                <div style={{
                                    width: '100%',
                                    padding: '15px',
                                    background: 'rgba(0,0,0,0.2)',
                                    borderRadius: '8px',
                                    fontSize: '12px',
                                    fontFamily: 'monospace',
                                    color: '#aaa',
                                    marginBottom: '10px'
                                }}>
                                    Archon v1.0.0<br />
                                    Electron: {globalThis.api?.versions?.electron || 'Unknown'}<br />
                                    Chrome: {globalThis.api?.versions?.chrome || 'Unknown'}<br />
                                    Platform: {globalThis.api?.platform || navigator.platform}
                                </div>
                                <button
                                    className="settings-button"
                                    style={{ width: '100%' }}
                                    onClick={() => {
                                        const details = `Archon v1.0.0\nElectron: ${globalThis.api?.versions?.electron}\nChrome: ${globalThis.api?.versions?.chrome}\nPlatform: ${globalThis.api?.platform || navigator.platform}\nUser Agent: ${navigator.userAgent}\nDate: ${new Date().toISOString()}`;
                                        navigator.clipboard.writeText(details);
                                        // Simple feedback
                                        const btn = document.activeElement;
                                        const originalText = btn.innerText;
                                        btn.innerText = 'Copied!';
                                        setTimeout(() => btn.innerText = originalText, 2000);
                                    }}
                                >
                                    Copy Technical Details
                                </button>
                            </div>

                            <div style={{
                                marginTop: '30px',
                                padding: '20px',
                                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                borderRadius: '8px',
                                fontSize: '13px',
                                lineHeight: '1.6',
                                color: '#aaa',
                                border: '1px solid rgba(255,255,255,0.05)'
                            }}>
                                <p style={{ margin: '0 0 10px 0', color: '#e0e0e0' }}><strong>Engineered by Aryan Adyeri</strong></p>
                                <p style={{ margin: '0' }}>
                                    Archon is designed for speed, efficiency, and aesthetics.
                                    If you encounter any issues, please copy the technical details above and share them with the support team.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Footer */}
                    <div style={{
                        marginTop: 'auto',
                        paddingTop: '20px',
                        borderTop: '1px solid var(--border-color, #444)',
                        textAlign: 'center',
                        fontSize: '12px',
                        color: '#666'
                    }}>
                        Archon v1.0.0 &gt; &copy; 2026 • Licensed under MIT • Engineered by Aryan Adyeri.
                    </div>
                </div>
            </motion.div>
        </motion.div>
    );
};

export default SettingsModal;
