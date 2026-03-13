import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { ErrorBoundary, useErrorLogger } from './utils/errorLogger';
import HomePage from './components/pages/HomePage';
import SearchCertificate from './components/pages/SearchCertificate';
import AdminLogin from './components/pages/AdminLogin';
import AdminDashboard from './components/pages/AdminDashboard';
import AdminUpload from './components/pages/AdminUpload';
import AdminLogs from './components/pages/AdminLogs';
import NotFound from './components/pages/NotFound';
import PrivateRoute from './components/PrivateRoute';
import './App.css';

const Navbar = () => {
  const location = useLocation();
  const isAdminPath = location.pathname.startsWith('/admin') && location.pathname !== '/admin/login';

  if (isAdminPath) return null; // Admin has its own sidebar layout

  return (
    <nav className="navbar">
      <Link to="/" className="nav-brand">
        ✨ CertVerify
      </Link>
      <div className="nav-links">
        <Link to="/" className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}>Home</Link>
        <Link to="/search" className={`nav-link ${location.pathname === '/search' ? 'active' : ''}`}>Search & Download</Link>
        <Link to="/admin/login" className={`nav-link ${location.pathname === '/admin/login' ? 'active' : ''}`}>Admin Portal</Link>
      </div>
    </nav>
  );
};

function App() {
  useErrorLogger();

  return (
    <ErrorBoundary>
      <Router>
        <div className="app">
          <Navbar />
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchCertificate />} />
            <Route path="/admin/login" element={<AdminLogin />} />

            {/* Protected Admin Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <PrivateRoute>
                  <AdminDashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/admin/upload"
              element={
                <PrivateRoute>
                  <AdminUpload />
                </PrivateRoute>
              }
            />
            <Route
              path="/admin/logs"
              element={
                <PrivateRoute>
                  <AdminLogs />
                </PrivateRoute>
              }
            />

            {/* 404 */}
            <Route path="/404" element={<NotFound />} />
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Routes>
        </div>
      </Router>
    </ErrorBoundary>
  );
}

export default App;