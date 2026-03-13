import React, { useState } from 'react';
import { adminAPI } from '../../services/api';

const AdminLayout = require('./AdminDashboard').AdminLayout || (({ children }) => <>{children}</>); // Rough fallback, we can decouple later or just duplicate the layout for UI purposes. Or better, we should extract Layout.

const AdminUpload = () => {
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!file) {
            setMessage({ type: 'error', text: 'Please select an Excel file first.' });
            return;
        }

        const formData = new FormData();
        formData.append('excel', file);

        setLoading(true);
        setMessage({ type: '', text: '' });

        try {
            const response = await adminAPI.upload(formData);
            if (response.data.success) {
                setMessage({ type: 'success', text: response.data.message });
                setFile(null); // Reset
            }
        } catch (err) {
            setMessage({ type: 'error', text: err.response?.data?.error || 'Upload failed' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ padding: '2rem' }}>
            <div style={{ marginBottom: '2rem' }}>
                <h2>Upload Certificates</h2>
                <p className="text-muted">Upload bulk student certificates using an Excel (.xlsx) file.</p>
            </div>

            {message.text && (
                <div className={`alert alert-${message.type}`}>
                    {message.text}
                </div>
            )}

            <div className="glass-panel" style={{ padding: '2rem', maxWidth: '800px' }}>
                <div
                    className="upload-zone"
                    onClick={() => document.getElementById('file-upload').click()}
                >
                    <input
                        type="file"
                        id="file-upload"
                        accept=".xlsx, .xls"
                        style={{ display: 'none' }}
                        onChange={handleFileChange}
                    />

                    <h3 style={{ marginBottom: '1rem', color: file ? 'var(--primary)' : 'white' }}>
                        {file ? file.name : 'Click to select an Excel file'}
                    </h3>
                    <p className="text-muted">
                        {file ? `${(file.size / 1024).toFixed(2)} KB` : 'Only .xlsx and .xls formats are supported.'}
                    </p>
                </div>

                <button
                    className="btn btn-primary"
                    style={{ width: '100%', marginTop: '2rem' }}
                    onClick={handleUpload}
                    disabled={loading || !file}
                >
                    {loading ? 'Uploading...' : 'Process Certificates'}
                </button>
            </div>
        </div>
    );
};

export default AdminUpload;
