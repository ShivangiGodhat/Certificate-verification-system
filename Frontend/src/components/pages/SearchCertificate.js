import React, { useState } from 'react';
import { certificateAPI } from '../../services/api';

const SearchCertificate = () => {
    const [certId, setCertId] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [certificate, setCertificate] = useState(null);

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!certId.trim()) return;

        setLoading(true);
        setError('');
        setCertificate(null);

        try {
            const response = await certificateAPI.search(certId);
            if (response.data.success) {
                setCertificate(response.data.certificate);
            }
        } catch (err) {
            if (err.response && err.response.status === 404) {
                setError('Certificate not found. Please check the ID and try again.');
            } else {
                setError('An error occurred while verifying the certificate.');
            }
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async () => {
        try {
            // Typically we'd trigger a PDF download. The backend route exists.
            await certificateAPI.download(certId);
            alert('Certificate generated! (PDF download implementation pending)');
        } catch (err) {
            alert('Failed to download certificate.');
        }
    };

    return (
        <div className="container">
            <div className="search-container glass-panel">
                <div className="search-box">
                    <h2 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>Verify Credential</h2>
                    <p className="text-muted" style={{ marginBottom: '2rem' }}>
                        Enter your Certificate ID provided by the institution.
                    </p>

                    <form onSubmit={handleSearch}>
                        <div className="input-group">
                            <input
                                type="text"
                                className="input-field"
                                placeholder="e.g. CERT-2026-X8Y9"
                                value={certId}
                                onChange={(e) => setCertId(e.target.value)}
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            style={{ width: '100%' }}
                            disabled={loading}
                        >
                            {loading ? <div className="spinner"></div> : 'Verify Now'}
                        </button>
                    </form>

                    {error && (
                        <div className="alert alert-error" style={{ marginTop: '1.5rem' }}>
                            {error}
                        </div>
                    )}

                    {certificate && (
                        <div className="search-card">
                            <h3 className="text-gradient" style={{ marginBottom: '1.5rem', fontSize: '1.5rem' }}>
                                Certificate Verified Successfully!
                            </h3>

                            <div className="cert-detail">
                                <span className="text-muted">Certificate ID:</span>
                                <span style={{ fontWeight: 600 }}>{certificate.certificateId}</span>
                            </div>
                            <div className="cert-detail">
                                <span className="text-muted">Student Name:</span>
                                <span style={{ fontWeight: 600 }}>{certificate.studentName}</span>
                            </div>
                            <div className="cert-detail">
                                <span className="text-muted">Internship Domain:</span>
                                <span>{certificate.internshipDomain}</span>
                            </div>
                            <div className="cert-detail">
                                <span className="text-muted">Duration:</span>
                                <span>
                                    {new Date(certificate.startDate).toLocaleDateString()} - {new Date(certificate.endDate).toLocaleDateString()}
                                </span>
                            </div>

                            <button
                                className="btn btn-outline"
                                style={{ width: '100%', marginTop: '2rem' }}
                                onClick={handleDownload}
                            >
                                Download PDF
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SearchCertificate;
