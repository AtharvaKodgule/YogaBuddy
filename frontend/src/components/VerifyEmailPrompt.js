import React, { useState, useEffect } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { auth } from '../firebase';
import '../styles/VerifyEmailPrompt.css';

const IconEnvelope = () => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="48" height="48">
        <rect x="2" y="4" width="20" height="16" rx="2" stroke="rgba(126,171,142,0.9)" strokeWidth="2" />
        <path d="M2 6L12 13L22 6" stroke="rgba(126,171,142,0.9)" strokeWidth="2" strokeLinecap="round" />
    </svg>
);

function VerifyEmailPrompt() {
    const [cooldown, setCooldown] = useState(0);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (cooldown <= 0) return;
        const timerId = setInterval(() => setCooldown(c => c - 1), 1000);
        return () => clearInterval(timerId);
    }, [cooldown]);

    const handleResend = async () => {
        if (!auth.currentUser) return;
        
        setError('');
        setMessage('');
        
        try {
            await sendEmailVerification(auth.currentUser);
            setMessage('Verification email sent! Please check your inbox.');
            setCooldown(60);
        } catch (err) {
            console.error('Failed to send verification email:', err);
            setError('Failed to send email. Please try again later.');
        }
    };

    return (
        <div className="verify-container">
            <div className="verify-background" aria-hidden="true" />
            <div className="verify-card">
                <div className="verify-icon-container">
                    <IconEnvelope />
                </div>
                <h2 className="verify-title">Verify Your Email</h2>
                <p className="verify-subtitle">
                    Please verify your email address to continue your journey.
                </p>
                
                {error && <div className="verify-error">{error}</div>}
                {message && <div className="verify-success">{message}</div>}

                <button 
                    className="verify-button" 
                    onClick={handleResend} 
                    disabled={cooldown > 0}
                >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Verification Email'}
                </button>
            </div>
        </div>
    );
}

export default VerifyEmailPrompt;
