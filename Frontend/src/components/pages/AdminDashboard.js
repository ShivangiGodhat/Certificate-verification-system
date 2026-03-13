import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

const AdminLayout = ({ children }) => {
    const location = useLocation();

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('admin');
        window.location.href = '/admin/login';
    };

    return (
        <div className="admin-layout">
            {/* Sidebar */}
            <aside className="admin-sidebar">
                <div style={{ padding: '0 2rem', marginBottom: '2rem' }}>
                    <h2 className="text-gradient">✨ CertAdmin</h2>
                </div>
                <nav>
                    <Link to="/admin/dashboard" className={`sidebar-link ${location.pathname === '/admin/dashboard' ? 'active' : ''}`}>
                        Dashboard
                    </Link>
                    <Link to="/admin/upload" className={`sidebar-link ${location.pathname === '/admin/upload' ? 'active' : ''}`}>
                        Upload Certificates
                    </Link>
                    <Link to="/admin/logs" className={`sidebar-link ${location.pathname === '/admin/logs' ? 'active' : ''}`}>
                        System Logs
                    </Link>
                    <button onClick={handleLogout} className="sidebar-link" style={{ width: '100%', textAlign: 'left', background: 'transparent', marginTop: 'auto' }}>
                        Logout
                    </button>
                </nav>
            </aside>

            {/* Main Content */}
            <main className="admin-content">
                {children}
            </main>
        </div>
    );
};

const AdminDashboard = () => {
    return (
        <AdminLayout>
            <div style={{ marginBottom: '2rem' }}>
                <h2>Overview Dashboard</h2>
                <p className="text-muted">Welcome back. Here is your system status.</p>
            </div>

            <div className="admin-stats">
                <div className="glass-panel stat-card">
                    <span className="text-muted">Total Certificates</span>
                    <span className="stat-value text-gradient">1,482</span>
                </div>
                <div className="glass-panel stat-card">
                    <span className="text-muted">Recent Views (24h)</span>
                    <span className="stat-value" style={{ color: 'var(--success)' }}>320</span>
                </div>
                <div className="glass-panel stat-card">
                    <span className="text-muted">Security Alerts</span>
                    <span className="stat-value" style={{ color: 'var(--error)' }}>2</span>
                </div>
            </div>

            <div className="glass-panel" style={{ padding: '2rem' }}>
                <h3>Recent Activity</h3>
                <p className="text-muted">API connection required to fetch real-time logs here.</p>
            </div>
        </AdminLayout>
    );
};

export default AdminDashboard;
