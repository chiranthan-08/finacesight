import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3800,
            style: {
              borderRadius: '14px',
              background: '#0A1428',
              color: '#F8FAFC',
              fontSize: '13px',
              fontWeight: 500,
              boxShadow: '0 12px 32px -8px rgba(10, 20, 40, 0.25)',
            },
            success: { iconTheme: { primary: '#10B981', secondary: '#ffffff' } },
            error: { iconTheme: { primary: '#F43F5E', secondary: '#ffffff' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
