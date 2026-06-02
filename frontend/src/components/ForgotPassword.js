import React, { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase';
import { mapFirebaseError } from '../utils/firebaseErrors';
import '../styles/Auth.css';

const IconYoga = () => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="28" height="28">
        <circle cx="12" cy="4" r="2" fill="rgba(126,171,142,0.9)" />
        <path d="M10 8.5C6 9.5 4 12 4 14H8L10 11L12 14L14 11L16 14H20C20 12 18 9.5 14 8.5" stroke="rgba(126,171,142,0.9)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M9 14L8 19H16L15 14" stroke="rgba(126,171,142,0.9)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
);

const IconEnvelope = ({ className }) => (
    <svg className={className} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="2" y="4.5" width="16" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M2 7L10 12L18 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
);

function ForgotPassword({ onSwitchToLogin }) {
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [successMessage, setSuccessMessage] = useState('');
    const [formError, setFormError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError('');
        
        if (!email) {
            setFormError('Please enter your email address.');
            return;
        }

        setIsLoading(true);
        try {
            await sendPasswordResetEmail(auth, email);
            setSuccessMessage('If an account exists, a reset link has been sent to that email.');
        } catch (error) {
            console.error('Reset error:', error);
            setFormError(mapFirebaseError(error.code || error.message));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="auth-container">
            <div className="auth-background" aria-hidden="true" />
            <div className="auth-orb3" aria-hidden="true" />
            <div className="auth-noise" aria-hidden="true" />

            <div className="auth-card">
                <div className="auth-header">
                    <div className="auth-logo"><IconYoga /></div>
                    <h1 className="auth-title">Reset Password</h1>
                    <p className="auth-subtitle">Enter your email to receive a reset link</p>
                </div>

                {formError && (
                    <div className="error-banner" style={{
                        backgroundColor: '#ef4444',
                        color: '#ffffff',
                        padding: '12px',
                        borderRadius: '8px',
                        marginBottom: '16px',
                        textAlign: 'center',
                        animation: 'fadeSlideDown 0.3s ease-out forwards',
                        opacity: 0,
                        transform: 'translateY(-10px)'
                    }}>
                        {formError}
                    </div>
                )}
                {successMessage && (
                    <div className="success-banner" style={{
                        backgroundColor: '#7eab8e',
                        color: '#ffffff',
                        padding: '12px',
                        borderRadius: '8px',
                        marginBottom: '16px',
                        textAlign: 'center',
                        animation: 'fadeSlideDown 0.3s ease-out forwards',
                        opacity: 0,
                        transform: 'translateY(-10px)'
                    }}>
                        {successMessage}
                    </div>
                )}
                
                <style>{`
                    @keyframes fadeSlideDown {
                        to { opacity: 1; transform: translateY(0); }
                    }
                `}</style>

                {!successMessage ? (
                    <form className="auth-form" onSubmit={handleSubmit} noValidate>
                        <div className="form-group has-icon">
                            <IconEnvelope className="input-icon" />
                            <input
                                type="email"
                                name="email"
                                id="resetEmail"
                                className="form-input"
                                placeholder=" "
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                disabled={isLoading}
                                autoComplete="email"
                            />
                            <label htmlFor="resetEmail" className="form-label">Email address</label>
                        </div>

                        <button type="submit" className="auth-button" disabled={isLoading}>
                            <span className="auth-button-inner">
                                {isLoading ? (
                                    <><span className="button-spinner" /> Sending…</>
                                ) : (
                                    'Send Reset Link'
                                )}
                            </span>
                        </button>
                    </form>
                ) : (
                    <div style={{ marginTop: '24px' }}>
                        <button type="button" className="auth-button" onClick={onSwitchToLogin}>
                            Return to Login
                        </button>
                    </div>
                )}

                {!successMessage && (
                    <div className="auth-footer">
                        <p className="footer-text">
                            Remember your password?{' '}
                            <button
                                type="button"
                                className="footer-link"
                                onClick={onSwitchToLogin}
                                disabled={isLoading}
                            >
                                Sign in
                            </button>
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default ForgotPassword;
