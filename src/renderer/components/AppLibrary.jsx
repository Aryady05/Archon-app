import React, { useRef } from 'react';

const AppLibrary = () => {
    const buttonRef = useRef(null);

    const handleMouseEnter = () => {
        if (buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            // Send coordinates to main process to popup menu at the correct location
            // x: rect.left, y: rect.bottom
            globalThis.api?.showAppLibrary?.({ x: rect.left, y: rect.bottom });
        }
    };

    const handleMouseLeave = () => {
        globalThis.api?.hideAppLibrary?.();
    };

    const styles = {
        container: {
            position: 'relative',
            marginLeft: '15px',
            WebkitAppRegion: 'no-drag',
            display: 'flex',
            alignItems: 'center',
            height: '100%',
            zIndex: 9999
        },
        button: {
            background: 'transparent',
            border: 'none',
            color: '#aaa',
            fontSize: '14px',
            cursor: 'default',
            padding: '5px 10px',
            borderRadius: '4px',
            transition: 'color 0.2s, background 0.2s'
        }
    };

    return (
        <div
            style={styles.container}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
        >
            <div
                ref={buttonRef}
                style={styles.button}
                onMouseEnter={(e) => {
                    e.target.style.color = '#fff';
                    e.target.style.background = 'rgba(255, 255, 255, 0.1)';
                }}
                onMouseLeave={(e) => {
                    e.target.style.color = '#aaa';
                    e.target.style.background = 'transparent';
                }}
            >
                App Library ▾
            </div>
        </div>
    );
};

export default AppLibrary;
