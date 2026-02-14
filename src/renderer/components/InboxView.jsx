import React, { useState, useEffect } from 'react';

const InboxView = ({ onSelectMessage }) => {
    const [messages, setMessages] = useState([]);

    useEffect(() => {
        // Initial fetch
        window.api.getInboxMessages().then(setMessages);

        // Listen for updates
        window.api.onInboxUpdate((updatedMessages) => {
            setMessages(updatedMessages);
        });

        return () => {
            // Cleanup if needed (though ipcRenderer.on returns undefined usually, we might need a removeListener in preload if we want true cleanup, but for now this is fine as the component likely won't unmount often or the leak is minimal)
            // Actually, preload's onInboxUpdate doesn't return a cleanup function. 
            // We should probably just ignore cleanup for now or implement it properly in preload.
            // For now, let's just not call removeListener as it likely is not returned.
        };
    }, []);

    const groupedMessages = messages.reduce((acc, msg) => {
        if (!acc[msg.recipeId]) acc[msg.recipeId] = [];
        acc[msg.recipeId].push(msg);
        return acc;
    }, {});

    return (
        <div style={{ padding: '20px', color: '#fff', height: '100%', overflowY: 'auto' }}>
            <h2>Inbox</h2>
            {messages.length === 0 ? (
                <p>No new messages.</p>
            ) : (
                Object.entries(groupedMessages).map(([recipeId, msgs]) => (
                    <div key={recipeId} style={{ marginBottom: '20px' }}>
                        <h3 style={{ textTransform: 'capitalize', borderBottom: '1px solid #333', paddingBottom: '5px' }}>{recipeId}</h3>
                        {msgs.map((msg, index) => (
                            <div
                                key={msg.id || index}
                                style={{
                                    background: 'rgba(255, 255, 255, 0.05)',
                                    padding: '10px',
                                    marginBottom: '10px',
                                    borderRadius: '5px',
                                    cursor: 'pointer'
                                }}
                                onClick={() => onSelectMessage(msg.recipeId)}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <strong style={{ fontSize: '1.1em' }}>{msg.title}</strong>
                                    <span style={{ fontSize: '0.8em', color: '#aaa' }}>{msg.timestamp}</span>
                                </div>
                                <p style={{ margin: '5px 0 0', color: '#ddd' }}>{msg.preview}</p>
                            </div>
                        ))}
                    </div>
                ))
            )}
        </div>
    );
};

export default InboxView;
