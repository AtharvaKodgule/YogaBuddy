import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';

const AuthContext = createContext({});

// Node.js API (auth, gamification, profiles)
const API_URL = 'http://localhost:3001';

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export const AuthProvider = ({ children }) => {
    const [currentUser, setCurrentUser] = useState(null);
    // Start as false — we show the app immediately and resolve the session in the background.
    // The App component handles its own per-screen loading states.
    const [loading, setLoading] = useState(false);
    const [authChecked, setAuthChecked] = useState(false);
    const [error, setError] = useState(null);

    // ── Helpers ─────────────────────────────────────────────────────────────
    const storeTokens = (access_token, refresh_token) => {
        localStorage.setItem('authToken', access_token);
        if (refresh_token) localStorage.setItem('refreshToken', refresh_token);
    };

    const clearTokens = () => {
        localStorage.removeItem('authToken');
        localStorage.removeItem('refreshToken');
    };

    // ── Silent token refresh ─────────────────────────────────────────────────
    const tryRefresh = async () => {
        const refreshToken = localStorage.getItem('refreshToken');
        if (!refreshToken) return null;
        try {
            const res = await fetch(`${API_URL}/api/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh_token: refreshToken }),
            });
            if (!res.ok) return null;
            const data = await res.json();
            localStorage.setItem('authToken', data.access_token);
            return data.access_token;
        } catch {
            return null;
        }
    };

    // ── Session check on mount ───────────────────────────────────────────────
    // Runs silently in the background — does NOT block the UI from rendering.
    useEffect(() => {
        const checkSession = async () => {
            let token = localStorage.getItem('authToken');

            if (!token) {
                // No token stored — definitely logged out, nothing to do
                setAuthChecked(true);
                return;
            }

            try {
                let res = await fetch(`${API_URL}/api/auth/validate`, {
                    headers: { 'Authorization': `Bearer ${token}` },
                });

                // Access token expired — try refresh
                if (res.status === 401) {
                    const data = await res.json().catch(() => ({}));
                    if (data.code === 'TOKEN_EXPIRED') {
                        token = await tryRefresh();
                        if (token) {
                            res = await fetch(`${API_URL}/api/auth/validate`, {
                                headers: { 'Authorization': `Bearer ${token}` },
                            });
                        }
                    }
                }

                if (res && res.ok) {
                    const data = await res.json();
                    setCurrentUser(data.user);
                } else {
                    clearTokens();
                    setCurrentUser(null);
                }
            } catch (err) {
                // Network error (API down) — clear tokens, show app unauthenticated
                console.warn('Session check failed (API may be offline):', err.message);
                clearTokens();
                setCurrentUser(null);
            } finally {
                setAuthChecked(true);
            }
        };

        checkSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ── Sign Up ──────────────────────────────────────────────────────────────
    const signUp = useCallback(async (email, password, fullName) => {
        try {
            setError(null);

            const res = await fetch(`${API_URL}/api/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password, display_name: fullName }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Registration failed');
            }

            storeTokens(data.access_token, data.refresh_token);
            setCurrentUser(data.user);

            return data.user;
        } catch (err) {
            setError(err.message);
            throw err;
        }
    }, []);

    // ── Login ────────────────────────────────────────────────────────────────
    const login = useCallback(async (email, password) => {
        try {
            setError(null);

            const res = await fetch(`${API_URL}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });

            const data = await res.json();

            if (!res.ok) {
                const err = new Error(data.error || 'Login failed');
                err.code = data.code || '';
                throw err;
            }

            storeTokens(data.access_token, data.refresh_token);
            setCurrentUser(data.user);

            return data.user;
        } catch (err) {
            setError(err.message);
            throw err;
        }
    }, []);

    // ── Logout ───────────────────────────────────────────────────────────────
    const logout = useCallback(async () => {
        try {
            setError(null);
            clearTokens();
            setCurrentUser(null);
        } catch (err) {
            setError(err.message);
            clearTokens();
            setCurrentUser(null);
            throw err;
        }
    }, []);

    // ── Token getter (used by App.js for API calls) ───────────────────────────
    const getToken = useCallback(
        () => localStorage.getItem('authToken'),
        []
    );

    const value = {
        currentUser,
        loading,
        authChecked,
        error,
        signUp,
        login,
        logout,
        getToken,
    };

    // Always render children immediately — no loading gate.
    // The App component manages its own per-screen loading states.
    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};
