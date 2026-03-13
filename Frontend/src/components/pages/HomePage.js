import React from 'react';
import { Link } from 'react-router-dom';

const HomePage = () => {
    return (
        <div className="container">
            <div className="home-hero">
                <h1 className="hero-title text-gradient">
                    Instant Certificate Verification
                </h1>
                <p className="hero-subtitle">
                    A secure and immutable way to verify your student certificates. Enter your unique Certificate ID to view and download your verified credentials.
                </p>

                <div className="hero-actions">
                    <Link to="/search" className="btn btn-primary">
                        Verify a Certificate
                    </Link>
                    <Link to="/admin/login" className="btn btn-outline">
                        Admin Portal
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default HomePage;
