import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import NavigateApp from './NavigateApp.jsx';

const rootEl = document.getElementById('react-navigate-root');
if (rootEl) {
    createRoot(rootEl).render(
        <StrictMode>
            <NavigateApp />
        </StrictMode>
    );
}