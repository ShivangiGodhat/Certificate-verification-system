import React, { useState, useEffect } from 'react';
import api from '../../services/api'; // using default export for generic logs fetch

const AdminLogs = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchLogs = async () => {
            try {
                const response = await api.get('/logs?limit=20');
                if (response.data.success) {
                    setLogs(response.data.logs);
                }
            } catch (err) {
                console.error('Failed to fetch logs', err);
            } finally {
                setLoading(false);
            }
        };

        fetchLogs();
    }, []);

    return (
        <div style={{ padding: '2rem' }}>
            <div style={{ marginBottom: '2rem' }}>
                <h2>System Logs</h2>
                <p className="text-muted">Real-time audit trail and application logs.</p>
            </div>

            <div className="glass-panel" style={{ padding: '2rem' }}>
                {loading ? (
                    <div className="spinner"></div>
                ) : logs.length === 0 ? (
                    <p className="text-muted">No logs found.</p>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid var(--border-light)' }}>
                                    <th style={{ padding: '1rem' }}>Timestamp</th>
                                    <th style={{ padding: '1rem' }}>Level</th>
                                    <th style={{ padding: '1rem' }}>Category</th>
                                    <th style={{ padding: '1rem' }}>Message</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map(log => (
                                    <tr key={log._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                        <td style={{ padding: '1rem', color: 'var(--text-muted)' }}>{new Date(log.timestamp).toLocaleString()}</td>
                                        <td style={{ padding: '1rem' }}>
                                            <span className={`alert alert-${log.level === 'error' ? 'error' : 'success'}`} style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem', display: 'inline-block', marginBottom: 0 }}>
                                                {log.level}
                                            </span>
                                        </td>
                                        <td style={{ padding: '1rem' }}>{log.category}</td>
                                        <td style={{ padding: '1rem' }}>{log.message}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AdminLogs;
