import React, { useState, useEffect } from 'react';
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
            if (window.api && window.api.clearCache) {
                window.api.clearCache();
                alert('Cache and cookies cleared.');
            }
        }
    };

    return (
        <div className={`search-overlay ${localSettings.theme || 'dark'}-theme`} onClick={onClose}>
            <div className={`search-modal settings-modal ${localSettings.theme || 'dark'}-theme`} onClick={e => e.stopPropagation()}>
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
                                        if (window.api && window.api.updateAdvanced) {
                                            window.api.updateAdvanced('userAgent', e.target.value);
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
                                        if (window.api && window.api.updateAdvanced) {
                                            window.api.updateAdvanced('customCss', e.target.value);
                                        }
                                    }}
                                    rows="6"
                                    style={{ fontFamily: 'monospace' }}
                                />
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
                                <label>{strings.incognito}</label>
                                <label className="switch">
                                    <input
                                        type="checkbox"
                                        checked={localSettings.incognitoMode === 'true'}
                                        onChange={(e) => handleChange('incognitoMode', e.target.checked ? 'true' : 'false')}
                                    />
                                    <span className="slider round"></span>
                                </label>
                                <p style={{ fontSize: '12px', color: '#888', marginTop: '5px' }}>
                                    {strings.restartRequired}
                                </p>
                            </div>

                            <div className="setting-item">
                                <label>{strings.adBlocker}</label>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <input
                                        type="range"
                                        min="0"
                                        max="2"
                                        step="1"
                                        value={localSettings.adBlockerSensitivity || 0}
                                        onChange={(e) => handleChange('adBlockerSensitivity', e.target.value)}
                                        style={{ width: '100px' }}
                                    />
                                    <span>{['Low', 'Medium', 'High'][localSettings.adBlockerSensitivity || 0]}</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Behavior Content */}
                    {activeTab === 'behavior' && (
                        <div className="settings-section">
                            <div className="setting-item">
                                <label>{strings.hibernation}</label>
                                <input
                                    type="range"
                                    min="5"
                                    max="60"
                                    step="5"
                                    value={localSettings.hibernationTime || 15}
                                    onChange={(e) => {
                                        handleChange('hibernationTime', e.target.value);
                                        if (window.api && window.api.updateHibernation) {
                                            window.api.updateHibernation(e.target.value);
                                        }
                                    }}
                                    style={{ width: '200px' }}
                                />
                                <span style={{ marginLeft: '10px' }}>{localSettings.hibernationTime || 15} min</span>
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
                                            if (window.api && window.api.toggleStartup) {
                                                window.api.toggleStartup(e.target.checked);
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
                                            if (window.api && window.api.updateSpellcheck) {
                                                window.api.updateSpellcheck(e.target.checked);
                                            }
                                        }}
                                    />
                                    <span className="slider round"></span>
                                </label>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SettingsModal;
