import React, { useState } from 'react';
import './index.css';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import PolicyPage from './pages/PolicyPage';
import Claims from './pages/Claims';
import AdminPortal from './pages/AdminPortal';

// Detect if this is the admin route — supports /admin path or ?admin=1 param
function isAdminRoute() {
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/') ||
    new URLSearchParams(window.location.search).get('admin') === '1'
  );
}

function WorkerApp() {
  const { worker, logout, loading } = useAuth();
  const [page, setPage] = useState('dashboard');
  const [authMode, setAuthMode] = useState('login');

  if (loading) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🛡️</div>
        <div style={{ color: 'var(--accent)', fontSize: 18, fontWeight: 600 }}>GigRakshak</div>
        <div style={{ color: 'var(--text2)', fontSize: 14, marginTop: 8 }}>Loading...</div>
      </div>
    </div>
  );

  if (!worker) {
    return authMode === 'login'
      ? <Login onSwitch={() => setAuthMode('register')} />
      : <Register onSwitch={() => setAuthMode('login')} />;
  }

  const tabs = [
    { id: 'dashboard', label: '🏠 Dashboard' },
    { id: 'policy', label: '📋 My Policy' },
    { id: 'claims', label: '⚡ Claims' },
  ];

  const renderPage = () => {
    switch (page) {
      case 'dashboard': return <Dashboard onNavigate={setPage} />;
      case 'policy': return <PolicyPage />;
      case 'claims': return <Claims />;
      default: return <Dashboard onNavigate={setPage} />;
    }
  };

  return (
    <>
      <nav className="nav">
        <div className="nav-brand">🛡️ GigRakshak</div>
        <div className="nav-tabs">
          {tabs.map(t => (
            <button key={t.id} className={`nav-tab ${page === t.id ? 'active' : ''}`} onClick={() => setPage(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="nav-user">
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, textAlign: 'right' }}>{worker.name}</div>
            <div style={{ fontSize: 11, color: 'var(--text2)', textAlign: 'right' }}>{worker.platform} · {worker.zone}</div>
          </div>
          <div className="nav-avatar">{worker.name?.charAt(0)}</div>
          <button className="btn btn-ghost btn-sm" onClick={logout}>Logout</button>
        </div>
      </nav>
      {renderPage()}
    </>
  );
}

export default function App() {
  // Admin portal is completely separate — no shared auth context with workers
  if (isAdminRoute()) {
    return <AdminPortal />;
  }
  return (
    <AuthProvider>
      <WorkerApp />
    </AuthProvider>
  );
}
