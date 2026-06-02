import React, { useState, useRef, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { mapFirebaseError } from '../utils/firebaseErrors';
import '../styles/Auth.css';

// ─── SVG Icon Components ──────────────────────────────────────────────────────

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

const IconLock = ({ className }) => (
    <svg className={className} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="9" width="12" height="9" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 9V6.5C7 4.567 8.567 3 10.5 3C12.433 3 14 4.567 14 6.5V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="10.5" cy="13.5" r="1.5" fill="currentColor" />
    </svg>
);

const IconEye = ({ className }) => (
    <svg className={className} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" width="18" height="18">
        <path d="M1 10C1 10 4.5 4 10 4C15.5 4 19 10 19 10C19 10 15.5 16 10 16C4.5 16 1 10 1 10Z" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
);

const IconEyeOff = ({ className }) => (
    <svg className={className} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" width="18" height="18">
        <path d="M3 3L17 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M11.4 5.1C10.97 5.04 10.49 5 10 5C4.5 5 1 10 1 10C1 10 2.17 12.01 4.35 13.72" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M8.1 8.45C7.43 8.96 7 9.73 7 10.5C7 12.16 8.34 13.5 10 13.5C10.81 13.5 11.55 13.2 12.1 12.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M15.65 13.72C17.83 12.01 19 10 19 10C19 10 15.5 5 10 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
);

const IconGoogle = () => (
    <svg className="google-icon" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
        <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4" />
        <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853" />
        <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05" />
        <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58Z" fill="#EA4335" />
    </svg>
);

// ─── Ripple Hook ─────────────────────────────────────────────────────────────
function useRipple() {
    const createRipple = useCallback((e) => {
        const button = e.currentTarget;
        const rect = button.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;

        const ripple = document.createElement('span');
        ripple.classList.add('btn-ripple');
        ripple.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`;
        button.appendChild(ripple);
        ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    }, []);
    return createRipple;
}

// ─── Main Login Component ─────────────────────────────────────────────────────
function Login({ onSwitchToSignUp }) {
    const { login } = useAuth();
    const cardRef = useRef(null);
    const createRipple = useRipple();

    const [formData, setFormData] = useState({ email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [formError, setFormError] = useState('');

    // ── Validation ──────────────────────────────────────────────────
    const validate = () => {
        const errs = {};
        if (!formData.email) errs.email = 'Email is required';
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errs.email = 'Enter a valid email';
        if (!formData.password) errs.password = 'Password is required';
        setErrors(errs);
        return Object.keys(errs).length === 0;
    };

    // ── Shake card on error ─────────────────────────────────────────
    const shakeCard = useCallback(() => {
        const card = cardRef.current;
        if (!card) return;
        card.classList.remove('card-shake');
        void card.offsetWidth; // force reflow
        card.classList.add('card-shake');
        card.addEventListener('animationend', () => card.classList.remove('card-shake'), { once: true });
    }, []);

    // ── Submit ──────────────────────────────────────────────────────
    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError('');
        if (!validate()) { shakeCard(); return; }

        setIsLoading(true);
        setErrors({});
        try {
            await login(formData.email, formData.password);
            // Success: card exit animation then App.js re-routes
            cardRef.current?.classList.add('card-exit');
        } catch (error) {
            console.error('Login error:', error);
            setFormError(mapFirebaseError(error.code || error.message));
            shakeCard();
        } finally {
            setIsLoading(false);
        }
    };


    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
        if (errors.submit) setErrors(prev => ({ ...prev, submit: '' }));
    };

    const handleGoogleSignIn = () => {
        console.log('Google Sign-In — wire up Firebase OAuth here');
    };

    return (
        <div className="auth-container">
            {/* ── Aurora background ── */}
            <div className="auth-background" aria-hidden="true" />
            <div className="auth-orb3" aria-hidden="true" />
            <div className="auth-noise" aria-hidden="true" />

            {/* ── Glass card ── */}
            <div ref={cardRef} className="auth-card">

                {/* Header */}
                <div className="auth-header">
                    <div className="auth-logo">
                        <IconYoga />
                    </div>
                    <h1 className="auth-title">Welcome back</h1>
                    <p className="auth-subtitle">Sign in to continue your practice</p>
                </div>

                {/* Form */}
                <form className="auth-form" onSubmit={handleSubmit} noValidate>
                    {/* Form Error Banner */}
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
                    <style>{`
                        @keyframes fadeSlideDown {
                            to { opacity: 1; transform: translateY(0); }
                        }
                    `}</style>

                    {/* Email */}
                    <div className="form-group has-icon">
                        <IconEnvelope className="input-icon" />
                        <input
                            type="email"
                            name="email"
                            id="loginEmail"
                            className={`form-input ${errors.email ? 'error' : ''}`}
                            placeholder=" "
                            value={formData.email}
                            onChange={handleChange}
                            disabled={isLoading}
                            autoComplete="email"
                        />
                        <label htmlFor="loginEmail" className="form-label">Email address</label>
                        {errors.email && <span className="error-message">{errors.email}</span>}
                    </div>

                    {/* Password */}
                    <div className="form-group has-icon">
                        <IconLock className="input-icon" />
                        <input
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            id="loginPassword"
                            className={`form-input ${errors.password ? 'error' : ''}`}
                            placeholder=" "
                            value={formData.password}
                            onChange={handleChange}
                            disabled={isLoading}
                            autoComplete="current-password"
                        />
                        <label htmlFor="loginPassword" className="form-label">Password</label>
                        <button
                            type="button"
                            className="toggle-password"
                            onClick={() => setShowPassword(p => !p)}
                            disabled={isLoading}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                            {showPassword
                                ? <IconEyeOff />
                                : <IconEye />
                            }
                        </button>
                        {errors.password && <span className="error-message">{errors.password}</span>}
                    </div>


                    {/* Submit button with ripple */}
                    <button
                        type="submit"
                        className="auth-button"
                        disabled={isLoading}
                        onMouseDown={createRipple}
                    >
                        <span className="auth-button-inner">
                            {isLoading ? (
                                <>
                                    <span className="button-spinner" />
                                    Signing in…
                                </>
                            ) : (
                                'Sign In'
                            )}
                        </span>
                    </button>

                    {/* Divider */}
                    <div className="divider">or</div>

                    {/* Google button */}
                    <button
                        type="button"
                        className="google-button"
                        onClick={handleGoogleSignIn}
                        disabled={isLoading}
                    >
                        <IconGoogle />
                        Continue with Google
                    </button>
                </form>

                {/* Footer */}
                <div className="auth-footer">
                    <p className="footer-text">
                        Don't have an account?{' '}
                        <button
                            className="footer-link"
                            onClick={onSwitchToSignUp}
                            disabled={isLoading}
                        >
                            Create one
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default Login;
