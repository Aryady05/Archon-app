import React from 'react';
import '../styles.css';

const GracefulError = ({ error, resetErrorBoundary }) => {
    return (
        <div className="error-fallback-container">
            <h3>Something went wrong</h3>
            <p className="error-message">
                {error.toString()}
            </p>
            <button className="error-retry-button" onClick={resetErrorBoundary}>
                Reload Component
            </button>
        </div>
    );
};

export default GracefulError;
