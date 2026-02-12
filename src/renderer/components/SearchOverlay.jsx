import React, { useState, useEffect, useRef } from 'react';

const SearchOverlay = ({ onClose }) => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const inputRef = useRef(null);

    useEffect(() => {
        if (inputRef.current) inputRef.current.focus();
    }, []);

    useEffect(() => {
        const doSearch = async () => {
            if (query.trim().length > 1 && window.api && window.api.search) {
                const res = await window.api.search(query);
                setResults(res);
            } else {
                setResults([]);
            }
        };
        // Debounce
        const timeoutId = setTimeout(doSearch, 300);
        return () => clearTimeout(timeoutId);
    }, [query]);

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') onClose();
    };

    return (
        <div className="search-overlay" onClick={onClose}>
            <div className="search-modal" onClick={e => e.stopPropagation()}>
                <input
                    ref={inputRef}
                    type="text"
                    placeholder="Search Workspace..."
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="search-input"
                />
                <div className="search-results">
                    {results.map(item => (
                        <div key={item.id} className="search-item" onClick={() => {
                            // Ideally navigate to item.url in the correct app
                            // identifying correct app from item.appId
                            // For now just log
                            console.log('Clicked', item);
                        }}>
                            <div className="search-item-title">{item.title}</div>
                            <div className="search-item-content">{item.content.substring(0, 100)}...</div>
                            <div className="search-item-meta">{item.appId} • {new Date(item.timestamp).toLocaleTimeString()}</div>
                        </div>
                    ))}
                    {results.length === 0 && query.length > 1 && (
                        <div className="no-results">No results found</div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SearchOverlay;
