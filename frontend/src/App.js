import React, { useState, useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import './App.css';
import PoseJourneyMap from './components/PoseJourneyMap';
import DemoScreen from './components/DemoScreen';
import CompletionModal from './components/CompletionModal';
import Login from './components/Login';
import SignUp from './components/SignUp';
import LandingPage from './components/LandingPage';
import WorkoutDashboard from './components/WorkoutDashboard';
import OnboardingWizard from './components/OnboardingWizard';
import { AuthProvider, useAuth } from './contexts/AuthContext';

const NODE_API = 'http://localhost:3001';

const API_URL = 'http://localhost:5000';

const LANGUAGES = [
  { code: 'en', name: 'English', emoji: '🇬🇧' },
  { code: 'hi', name: 'हिंदी', emoji: '🇮🇳' },
  { code: 'mr', name: 'मराठी', emoji: '🇮🇳' },
];

// App states
const APP_STATE = {
  POSE_SELECTION: 'POSE_SELECTION',
  DEMO: 'DEMO',
  TRACKING: 'TRACKING',
  COMPLETED: 'COMPLETED'
};

// Header Component
const Header = ({ showLogout = false, userName = null, onLogout = null }) => (
  <header className="dashboard-header">
    <div>
      <h1 className="dashboard-title">YogaBuddy</h1>
      <p className="dashboard-subtitle">
        {userName ? `Welcome back, ${userName}! 🙏` : 'Your AI-Powered Yoga Instructor'}
      </p>
    </div>
    {showLogout && onLogout && (
      <button className="logout-btn" onClick={onLogout}>
        <span className="logout-icon">🚪</span>
        Logout
      </button>
    )}
  </header>
);

function App() {
  const { currentUser, logout, getToken, authChecked } = useAuth();
  const [showLanding, setShowLanding] = useState(true);
  const [showSignUp, setShowSignUp] = useState(false);

  // Profile / onboarding state
  // null = loading, false = needs onboarding, true = has profile
  const [hasProfile, setHasProfile] = useState(null);

  // Map state
  const [userMap, setUserMap] = useState({ poses: [], gamification: {}, daily_challenge: null });

  // Fetch Map
  const fetchMap = useCallback(async (isRetry = false) => {
    const token = getToken ? getToken() : localStorage.getItem('authToken');
    if (!token) return;
    try {
      const res = await fetch(`${NODE_API}/api/user/map`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        
        // If map isn't ready (e.g. legacy profile with no map data), auto-recalculate once
        if (data.map_ready === false && !isRetry) {
          console.log('Map not ready, auto-recalculating...');
          await fetch(`${NODE_API}/api/profile/recalculate`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          // Retry fetching after calculation
          fetchMap(true);
          return;
        }
        
        setUserMap(data);
      }
    } catch (e) {
      console.error('Failed to fetch map:', e);
    }
  }, [getToken]);

  // Recalculate map
  const handleRecalculateMap = useCallback(async () => {
    const token = getToken ? getToken() : localStorage.getItem('authToken');
    if (!token) return;
    try {
      await fetch(`${NODE_API}/api/profile/recalculate`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      await fetchMap();
    } catch (e) {
      console.error('Failed to recalculate:', e);
    }
  }, [getToken, fetchMap]);

  // Check for existing profile — only runs after auth session is resolved
  useEffect(() => {
    if (!authChecked) return;          // wait for session check to finish
    if (!currentUser) { setHasProfile(null); return; }
    const token = getToken ? getToken() : localStorage.getItem('authToken');
    fetch(`${NODE_API}/api/user/profile`, {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then(res => {
        if (res.status === 404) { setHasProfile(false); return; }
        if (res.ok) { 
          setHasProfile(true); 
          fetchMap();
          return; 
        }
        setHasProfile(false);
      })
      .catch(() => setHasProfile(false));
  }, [currentUser, getToken, authChecked, fetchMap]);

  const handleProfileSubmit = useCallback(async (profileData) => {
    const token = getToken ? getToken() : localStorage.getItem('authToken');
    const res = await fetch(`${NODE_API}/api/profile/save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(profileData),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to save profile');
    }
    setHasProfile(true);
    fetchMap();
  }, [getToken, fetchMap]);

  // App flow state
  const [appState, setAppState] = useState(APP_STATE.POSE_SELECTION);
  const [selectedPose, setSelectedPose] = useState(null);
  const [selectedPoseName, setSelectedPoseName] = useState('');
  const [youtubeId, setYoutubeId] = useState('');
  const [videoActive, setVideoActive] = useState(false); // Track if video should be shown

  // Backend state
  const [state, setState] = useState({
    session_state: 'IDLE',
    pose: 'none',
    pose_display: 'Select a Pose',
    progress_message: 'Connecting...',
    score: 0,
    streak: 0,
    feedback: [],
    is_paused: false,
    is_perfect: false,
    language: 'en'
  });

  // Completion data
  const [completionData, setCompletionData] = useState(null);

  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);

  // Keep track of appState in a ref for socket callbacks
  const appStateRef = useRef(appState);
  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);

  // Initialize WebSocket connection - RUNS ONLY ONCE
  useEffect(() => {
    const socket = io(API_URL, {
      transports: ['websocket', 'polling'],
      reconnectionDelay: 1000,
      reconnection: true,
      reconnectionAttempts: 10
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('✅ Connected to server');
      setConnected(true);
      setError(null);
    });

    socket.on('disconnect', () => {
      console.log('👋 Disconnected from server');
      setConnected(false);
    });

    socket.on('state_update', (data) => {
      setState(data);

      // Auto-transition to COMPLETED when backend state changes
      // Use ref to get current appState without triggering re-effect
      if (data.session_state === 'COMPLETED' && appStateRef.current === APP_STATE.TRACKING) {
        setAppState(APP_STATE.COMPLETED);
      }
    });

    socket.on('pose_completed', (data) => {
      console.log('Pose completed:', data);
      setCompletionData(data);
    });

    socket.on('session_ended', () => {
      console.log('Session ended - camera released');
      setVideoActive(false);
    });

    socket.on('error', (err) => {
      console.error('Socket error:', err);
      setError(err.message || 'Connection error');
    });

    socket.on('connect_error', (err) => {
      console.error('Connection error:', err);
      setError('Unable to connect to server. Please ensure the backend is running.');
    });

    return () => {
      socket.disconnect();
    };
  }, []); // Empty dependency array - connect only once!

  // Handle pose selection
  const handlePoseSelect = useCallback((pose) => {
    const poseId = pose.pose_id;
    console.log("Attempting to select pose:", poseId, "Connected:", connected);
    if (socketRef.current && connected) {
      setSelectedPose(poseId);
      setSelectedPoseName(pose.english || pose.sanskrit || poseId);
      
      // The new DB schema doesn't have youtube_id yet, fallback to a generic yoga search or hardcoded
      // For now, let's use a safe fallback so DemoScreen doesn't crash
      setYoutubeId(pose.youtube_id || 'v7AYKMP6rOE'); 

      // Send pose selection to backend (this will initialize camera)
      socketRef.current.emit('pose_select', { pose_id: poseId });

      // Enable video feed
      setVideoActive(true);

      // Transition to demo
      setAppState(APP_STATE.DEMO);
    } else {
      console.warn("Cannot select pose: Socket not connected");
      setError("Connection lost. Please wait for reconnection...");
    }
  }, [connected]);

  // Handle demo complete
  const handleDemoComplete = useCallback(() => {
    if (socketRef.current && connected) {
      // Send start tracking signal
      socketRef.current.emit('start_tracking');

      // Transition to tracking
      setAppState(APP_STATE.TRACKING);
    }
  }, [connected]);

  // Handle repeat pose
  const handleRepeat = useCallback(() => {
    if (socketRef.current && connected) {
      socketRef.current.emit('pose_completed_action', { action: 'repeat' });
      setCompletionData(null);
      setAppState(APP_STATE.DEMO);
    }
  }, [connected]);

  // Handle select new pose
  const handleSelectNew = useCallback(() => {
    if (socketRef.current && connected) {
      socketRef.current.emit('pose_completed_action', { action: 'select_new' });
      setCompletionData(null);
      setSelectedPose(null);
      setSelectedPoseName('');
      setYoutubeId('');
      setAppState(APP_STATE.POSE_SELECTION);
    }
  }, [connected]);

  // Handle end session
  const handleEndSession = useCallback(() => {
    if (socketRef.current && connected) {
      // Send end session signal (this will release camera)
      socketRef.current.emit('end_session');

      // Immediately blackout video feed
      setVideoActive(false);

      // Reset state
      setSelectedPose(null);
      setSelectedPoseName('');
      setYoutubeId('');
      setCompletionData(null);

      // Return to pose selection
      setAppState(APP_STATE.POSE_SELECTION);
    }
  }, [connected]);

  // Debounce to prevent rapid audio triggers
  const lastActionTime = useRef(0);
  const ACTION_COOLDOWN = 500; // 500ms cooldown

  const handleTogglePause = useCallback(() => {
    const now = Date.now();
    if (socketRef.current && connected && now - lastActionTime.current > ACTION_COOLDOWN) {
      socketRef.current.emit('control', { action: 'toggle_pause' });
      lastActionTime.current = now;
    }
  }, [connected]);

  const handleLanguageChange = useCallback((langCode) => {
    if (socketRef.current && connected) {
      socketRef.current.emit('control', { action: 'set_language', language: langCode });
    }
  }, [connected]);

  const handleLogout = useCallback(async () => {
    try {
      // End any active session
      if (socketRef.current && connected) {
        socketRef.current.emit('end_session');
      }

      // Reset all state
      setVideoActive(false);
      setSelectedPose(null);
      setSelectedPoseName('');
      setYoutubeId('');
      setCompletionData(null);
      setAppState(APP_STATE.POSE_SELECTION);

      // Logout from Firebase
      await logout();
    } catch (error) {
      console.error('Logout error:', error);
    }
  }, [connected, logout]);

  // Show landing page first
  if (showLanding && !currentUser) {
    return <LandingPage onNavigateToLogin={() => setShowLanding(false)} />;
  }

  // If user is not authenticated, show auth screens
  if (!currentUser) {
    return showSignUp ? (
      <SignUp onSwitchToLogin={() => setShowSignUp(false)} />
    ) : (
      <Login onSwitchToSignUp={() => setShowSignUp(true)} />
    );
  }

  // Profile check — only blocks if the user IS logged in and check is in-flight
  if (currentUser && hasProfile === null) {
    return (
      <div style={{
        position:'fixed', inset:0, display:'flex', alignItems:'center',
        justifyContent:'center',
        background:'linear-gradient(135deg,#0f1a14,#1a2a1f,#2d1f0e)',
      }}>
        <div style={{ width:40, height:40, borderRadius:'50%',
          border:'3px solid rgba(107,158,140,0.2)',
          borderTopColor:'#6b9e8c', animation:'spin 0.8s linear infinite' }} />
      </div>
    );
  }

  // Show onboarding wizard if logged in but no profile yet
  if (currentUser && !hasProfile) {
    return <OnboardingWizard onSubmitProfile={handleProfileSubmit} />;
  }

  // Get user's first name for greeting
  const userName = currentUser.displayName?.split(' ')[0] || 'User';

  // Render based on app state
  if (appState === APP_STATE.DEMO) {
    return <DemoScreen poseName={selectedPoseName} youtubeId={youtubeId} onDemoComplete={handleDemoComplete} />;
  }

  if (appState === APP_STATE.POSE_SELECTION) {
    return (
      <div className="app-container" style={{ padding: 0 }}>
        {/* We omit standard Header here, because PoseJourneyMap has its own HUD */}
        <PoseJourneyMap 
          poses={userMap.poses || []}
          gamification={userMap.gamification || {}}
          dailyChallenge={userMap.daily_challenge}
          onStartPose={handlePoseSelect}
          onProfileRecalculate={handleRecalculateMap}
        />
        {/* We can float a discrete logout button if we omit the main Header */}
        <button 
          className="logout-btn" 
          onClick={handleLogout}
          style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 100, background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.2)', padding: '8px 16px', borderRadius: 20 }}
        >
          <span className="logout-icon" style={{marginRight: 6}}>🚪</span> Logout
        </button>
      </div>
    );
  }

  // TRACKING and COMPLETED states — use the new WorkoutDashboard
  if (appState === APP_STATE.TRACKING || appState === APP_STATE.COMPLETED) {
    return (
      <>
        <WorkoutDashboard
          socketState={state}
          connected={connected}
          onSwitchPose={handleSelectNew}
          onTogglePause={handleTogglePause}
          onEndSession={handleEndSession}
          onLanguageChange={handleLanguageChange}
          poseId={selectedPose}
        />
        {/* Completion Modal floats over the dashboard */}
        {appState === APP_STATE.COMPLETED && completionData && (
          <CompletionModal
            holdTime={completionData.hold_time}
            scoreEarned={completionData.score_earned}
            currentStreak={state.streak}
            onRepeat={handleRepeat}
            onSelectNew={handleSelectNew}
          />
        )}
      </>
    );
  }

  // Fallback (should not normally reach here)
  return (
    <div className="app-container">
      <Header showLogout={true} userName={userName} onLogout={handleLogout} />

      {/* Main Grid */}
      <div className="dashboard-grid">
        {/* Left Column - Video Feed */}
        <div>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">📹 Live Video Feed</h2>
            </div>
            <div className="card-body" style={{ padding: 0 }}>
              <div className="video-container">
                {error ? (
                  <div className="video-overlay">
                    <div className="overlay-content">
                      <div className="error-container">
                        <div className="error-icon">⚠️</div>
                        <div className="error-message">{error}</div>
                        <div className="error-details">
                          Make sure the Python backend is running: <code>python server.py</code>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : !connected ? (
                  <div className="video-overlay">
                    <div className="overlay-content">
                      <div className="loading-container">
                        <div className="loading-spinner"></div>
                        <div className="loading-text">Connecting to server...</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {videoActive ? (
                      <img
                        src={`${API_URL}/video_feed`}
                        alt="Yoga pose video stream"
                        className="video-feed"
                        onError={() => setError('Video stream unavailable')}
                      />
                    ) : (
                      <div className="video-overlay">
                        <div className="overlay-content">
                          <div className="loading-container">
                            <div className="loading-text">Camera initializing...</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Paused Overlay */}
                    {state.is_paused && (
                      <div className="video-overlay">
                        <div className="overlay-content">
                          <div className="overlay-icon">⏸️</div>
                          <div className="overlay-text">PAUSED</div>
                        </div>
                      </div>
                    )}

                    {/* Perfect Splash - Now in Frontend */}
                    {state.is_perfect && !state.is_paused && appState === APP_STATE.TRACKING && (
                      <div className="perfect-splash">
                        <div className="perfect-text">PERFECT!</div>
                        <div className="perfect-subtext">Hold the pose</div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Vertical Stack Below Video - Only during tracking */}
          {appState === APP_STATE.TRACKING && (
            <div className="tracking-stack">
              {/* 1. Pause/Status Indicator (Top) */}
              <div className="status-indicator">
                <div className="status-content">
                  {state.is_paused ? (
                    <>
                      <span className="status-icon">⏸️</span>
                      <span className="status-text">PAUSED</span>
                    </>
                  ) : (
                    <>
                      <span className="status-icon live-pulse">🔴</span>
                      <span className="status-text">LIVE</span>
                    </>
                  )}
                </div>
              </div>

              {/* 2. Feedback Panel (Middle) */}
              <div className="feedback-panel-stack">
                <div className="feedback-header">
                  <h3 className="feedback-title">💬 Real-time Feedback</h3>
                  <div className="feedback-stats">
                    <div className="stat-inline">
                      <span className="stat-label">Score:</span>
                      <span className="stat-value">{state.score}</span>
                    </div>
                    <div className="stat-inline">
                      <span className="stat-label">Streak:</span>
                      <span className="stat-value">{state.streak}</span>
                    </div>
                  </div>
                </div>
                <div className="feedback-list">
                  {state.feedback.length === 0 ? (
                    <div className="feedback-empty">No feedback available</div>
                  ) : (
                    state.feedback.slice(-5).map((item, index) => (
                      <div
                        key={index}
                        className={`feedback-item feedback-${item.type}`}
                      >
                        {item.message}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 3. Language Selector (Bottom) */}
              <div className="tracking-footer">
                <div className="footer-content">
                  <label className="footer-label">Language:</label>
                  <div className="footer-language-grid">
                    {LANGUAGES.map((lang) => (
                      <button
                        key={lang.code}
                        className={`footer-language-btn ${state.language === lang.code ? 'active' : ''}`}
                        onClick={() => handleLanguageChange(lang.code)}
                        disabled={!connected}
                      >
                        <span className="language-emoji">{lang.emoji}</span>
                        <span className="language-name">{lang.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Stats & Controls */}
        <div className="feedback-panel">
          {/* Current Pose */}
          <div className="pose-display">
            <h2 className="pose-name">{state.pose_display}</h2>
          </div>

          {/* Progress */}
          <div className="progress-container">
            <div className="progress-message">{state.progress_message}</div>
            {state.progress_message.includes('Hold:') && (
              <div className="progress-bar-container">
                <div
                  className="progress-bar"
                  style={{
                    width: state.is_perfect ? '100%' : '0%'
                  }}
                ></div>
              </div>
            )}
          </div>

          {/* Score & Streak */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Score</div>
              <div className="stat-value">{state.score}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Streak</div>
              <div className="stat-value">{state.streak}</div>
            </div>
          </div>

          {/* Controls */}
          <div className="controls-panel">
            <div className="control-group">
              <button
                className={`btn ${state.is_paused ? 'btn-primary' : 'btn-secondary'} btn-full`}
                onClick={handleTogglePause}
                disabled={!connected}
              >
                {state.is_paused ? (
                  <>
                    <svg className="btn-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Resume
                  </>
                ) : (
                  <>
                    <svg className="btn-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Pause
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* End Session Button - Fixed Top Left */}
      {appState === APP_STATE.TRACKING && (
        <button className="end-session-btn" onClick={handleEndSession}>
          <span className="end-session-icon">←</span>
          End Session
        </button>
      )}

      {/* Completion Modal */}
      {appState === APP_STATE.COMPLETED && completionData && (
        <CompletionModal
          holdTime={completionData.hold_time}
          scoreEarned={completionData.score_earned}
          currentStreak={state.streak}
          onRepeat={handleRepeat}
          onSelectNew={handleSelectNew}
        />
      )}
    </div>
  );
}

// Wrap App with AuthProvider
function AppWithAuth() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}

export default AppWithAuth;
