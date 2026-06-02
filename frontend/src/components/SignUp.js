import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { mapFirebaseError } from '../utils/firebaseErrors';
import '../styles/Auth.css';

// ─── Inline SVG Icons (same as Login.js) ─────────────────────────────────────
const IconYoga = () => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="28" height="28">
        <circle cx="12" cy="4" r="2" fill="rgba(126,171,142,0.9)" />
        <path d="M10 8.5C6 9.5 4 12 4 14H8L10 11L12 14L14 11L16 14H20C20 12 18 9.5 14 8.5" stroke="rgba(126,171,142,0.9)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M9 14L8 19H16L15 14" stroke="rgba(126,171,142,0.9)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
);
const IconUser = ({ className }) => (
    <svg className={className} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="10" cy="6" r="3.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M2 17c0-4 3.582-7 8-7s8 3 8 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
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
const IconEye = () => (
    <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" width="18" height="18">
        <path d="M1 10C1 10 4.5 4 10 4C15.5 4 19 10 19 10C19 10 15.5 16 10 16C4.5 16 1 10 1 10Z" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
);
const IconEyeOff = () => (
    <svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" width="18" height="18">
        <path d="M3 3L17 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M11.4 5.1C10.97 5.04 10.49 5 10 5C4.5 5 1 10 1 10C1 10 2.17 12.01 4.35 13.72" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M8.1 8.45C7.43 8.96 7 9.73 7 10.5C7 12.16 8.34 13.5 10 13.5C10.81 13.5 11.55 13.2 12.1 12.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M15.65 13.72C17.83 12.01 19 10 19 10C19 10 15.5 5 10 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
);

function SignUp({ onSwitchToLogin }) {
    const { signUp } = useAuth();

    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        password: '',
        confirmPassword: ''
    });
    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [formError, setFormError] = useState('');

    // ── Validation ──────────────────────────────────────────
    const validateForm = () => {
        const newErrors = {};
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formData.fullName.trim()) {
            newErrors.fullName = 'Full name is required';
        } else if (formData.fullName.trim().length < 2) {
            newErrors.fullName = 'Name must be at least 2 characters';
        }

        if (!formData.email) {
            newErrors.email = 'Email is required';
        } else if (!emailRegex.test(formData.email)) {
            newErrors.email = 'Please enter a valid email address';
        }

        if (!formData.password) {
            newErrors.password = 'Password is required';
        } else if (formData.password.length < 8) {
            newErrors.password = 'Password must be at least 8 characters';
        }

        if (formData.password !== formData.confirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };


    // ── Handlers ─────────────────────────────────────────────
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        // Clear the error for this field as the user types
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError('');
        if (!validateForm()) return;

        setIsLoading(true);
        try {
            await signUp(formData.email, formData.password, formData.fullName.trim());
            // Redirect to onboarding
            window.history.pushState(null, '', '/onboarding');
        } catch (error) {
            console.error('SignUp error:', error);
            setFormError(mapFirebaseError(error.code || error.message));
        } finally {
            setIsLoading(false);
        }
    };


    // ── Render ────────────────────────────────────────────────
    return (
        <div className="auth-container">
            <div className="auth-background" aria-hidden="true" />
            <div className="auth-orb3" aria-hidden="true" />
            <div className="auth-noise" aria-hidden="true" />

            <div className="auth-card">
                <div className="auth-header">
                    <div className="auth-logo"><IconYoga /></div>
                    <h1 className="auth-title">Create account</h1>
                    <p className="auth-subtitle">Start your wellness journey today</p>
                </div>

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

                    {/* Full Name */}
                    <div className="form-group has-icon">
                        <IconUser className="input-icon" />
                        <input
                            type="text"
                            name="fullName"
                            id="fullName"
                            className={`form-input ${errors.fullName ? 'error' : ''}`}
                            placeholder=" "
                            value={formData.fullName}
                            onChange={handleChange}
                            disabled={isLoading}
                            autoComplete="name"
                            autoFocus
                        />
                        <label htmlFor="fullName" className="form-label">Full name</label>
                        {errors.fullName && <span className="error-message">{errors.fullName}</span>}
                    </div>

                    {/* Email */}
                    <div className="form-group has-icon">
                        <IconEnvelope className="input-icon" />
                        <input
                            type="email"
                            name="email"
                            id="signupEmail"
                            className={`form-input ${errors.email ? 'error' : ''}`}
                            placeholder=" "
                            value={formData.email}
                            onChange={handleChange}
                            disabled={isLoading}
                            autoComplete="email"
                        />
                        <label htmlFor="signupEmail" className="form-label">Email address</label>
                        {errors.email && <span className="error-message">{errors.email}</span>}
                    </div>

                    {/* Password + show/hide toggle */}
                    <div className="form-group has-icon">
                        <IconLock className="input-icon" />
                        <input
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            id="signupPassword"
                            className={`form-input ${errors.password ? 'error' : ''}`}
                            placeholder=" "
                            value={formData.password}
                            onChange={handleChange}
                            disabled={isLoading}
                            autoComplete="new-password"
                        />
                        <label htmlFor="signupPassword" className="form-label">Password</label>
                        <button
                            type="button"
                            className="toggle-password"
                            onClick={() => setShowPassword(p => !p)}
                            disabled={isLoading}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                            {showPassword ? <IconEyeOff /> : <IconEye />}
                        </button>
                        {errors.password && <span className="error-message">{errors.password}</span>}
                    </div>

                    {/* Confirm Password */}
                    <div className="form-group has-icon">
                        <IconLock className="input-icon" />
                        <input
                            type={showPassword ? 'text' : 'password'}
                            name="confirmPassword"
                            id="signupConfirmPassword"
                            className={`form-input ${errors.confirmPassword ? 'error' : ''}`}
                            placeholder=" "
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            disabled={isLoading}
                            autoComplete="new-password"
                        />
                        <label htmlFor="signupConfirmPassword" className="form-label">Confirm Password</label>
                        {errors.confirmPassword && <span className="error-message">{errors.confirmPassword}</span>}
                    </div>


                    <button type="submit" className="auth-button" disabled={isLoading}>
                        <span className="auth-button-inner">
                            {isLoading ? (
                                <><span className="button-spinner" /> Creating account…</>
                            ) : (
                                'Create Account'
                            )}
                        </span>
                    </button>
                </form>

                <div className="auth-footer">
                    <p className="footer-text">
                        Already have an account?{' '}
                        <button
                            className="footer-link"
                            onClick={onSwitchToLogin}
                            disabled={isLoading}
                        >
                            Sign in
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
}

export default SignUp;
