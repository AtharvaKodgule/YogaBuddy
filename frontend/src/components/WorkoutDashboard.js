import React, { useState, useEffect, useRef, memo, useCallback } from 'react';
import { io } from 'socket.io-client';

const FLASK_URL = process.env.REACT_APP_FLASK_URL || 'http://127.0.0.1:5000';

const poseImageMap = {
  'adho-mukha-svanasana': 'Adho Mukha Svanasana.jpg',
  'anantasana': 'anantasana.jpg',
  'anjaneyasana': 'Anjaneyasana.jpg',
  'ardha-chandrasana': 'Ardha Chandrasana.jpg',
  'ardha-uttanasana': 'ardha_uttanasana.jpg',
  'bhujangasana': 'bhujangasana.jpg',
  'chakravakasana': 'chakravakasana.jpg',
  'dandasana': 'dandasana.jpg',
  'makarasana': 'makarasana.jpg',
  'malasana': 'malasana.jpg',
  'navasana': 'Navasana.jpg',
  'paschimottanasana': 'Paschimottanasana.jpg',
  'phalakasana': 'Phalakasana.jpg',
  'setu-bandhasana': 'Setu Bandhasana.jpg',
  'sukhasana': 'sukhasana.jpg',
  'urdhva-mukha-svanasana': 'urdhva mukha svanasana.jpg',
  'ustrasana': 'Ustrasana.jpg',
  'utkata-konasana': 'Utkata Konasana.jpg',
  'utkatasana': 'utkatasana.jpg',
  'uttana-shishosana': 'uttana shishosana.jpg',
  'utthita-trikonasana': 'utthita trikonasana.jpg',
  'vajrasana': 'vajrasana.jpg',
  'virbhadrasana': 'virbhadrasana.jpg',
  'vriksasana': 'Vriksasana.jpg',
  'vrischikasana': 'vrischikasana.jpg'
};

const WorkoutDashboard = memo(({ onSwitchPose, onEndSession, poseId }) => {
    const [sessionActive, setSessionActive] = useState(true);
    const [feedbackMessage, setFeedbackMessage] = useState('Connecting to engine...');
    const [accuracyScore, setAccuracyScore] = useState(0);
    const [elapsedTime, setElapsedTime] = useState(0);
    const [hasImageError, setHasImageError] = useState(false);

    const lastUpdateRef = useRef(0);

    // Reset error state when pose changes
    useEffect(() => {
        setHasImageError(false);
    }, [poseId]);

    useEffect(() => {
        const socket = io(FLASK_URL, {
            transports: ['websocket', 'polling']
        });

        socket.on('connect', () => {
            setFeedbackMessage('Ready. Please step into frame.');
        });

        socket.on('state_update', (data) => {
            const now = Date.now();
            
            // Throttle feedback and accuracy updates to 4fps (250ms)
            if (now - lastUpdateRef.current >= 250) {
                let msg = 'Analyzing...';
                if (data.feedback !== undefined) {
                    if (Array.isArray(data.feedback)) {
                        msg = data.feedback.length > 0 
                            ? data.feedback[data.feedback.length - 1].message 
                            : (data.progress_message || 'Analyzing...');
                    } else if (typeof data.feedback === 'object' && data.feedback !== null) {
                        msg = data.feedback.message || 'Analyzing...';
                    } else {
                        msg = typeof data.feedback === 'string' ? data.feedback : (data.progress_message || 'Analyzing...');
                    }
                } else if (data.progress_message) {
                    msg = data.progress_message;
                }
                setFeedbackMessage(msg);

                if (data.accuracy !== undefined) {
                    setAccuracyScore(data.accuracy);
                } else if (data.score !== undefined) {
                    setAccuracyScore(data.score); // Fallback for old payload format
                }
                lastUpdateRef.current = now;
            }
            
            // Time held can update without throttling if necessary, or with it.
            if (data.time_held !== undefined) {
                setElapsedTime(data.time_held);
            }
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    const handleTogglePause = useCallback(() => {
        setSessionActive(prev => !prev);
    }, []);

    let textColor = '#ffffff'; // Default to white
    if (accuracyScore < 50) {
        textColor = '#ef4444'; // Red/Amber
    } else if (accuracyScore > 80) {
        textColor = '#84cc16'; // Sage Green
    }

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', overflow: 'hidden' }}>
            <img 
                src={`${FLASK_URL}/video_feed`}
                alt="Live Yoga Feed"
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100vw',
                    height: '100vh',
                    objectFit: 'cover',
                    zIndex: -1,
                    transform: 'none'
                }}
            />

            <style>{`
                .hud-badge {
                    position: absolute;
                    top: 40px;
                    left: 50%;
                    transform: translateX(-50%);
                    background: rgba(0, 0, 0, 0.6);
                    backdrop-filter: blur(8px);
                    padding: 12px 32px;
                    border-radius: 9999px;
                    font-family: system-ui, -apple-system, sans-serif;
                    font-size: 1.5rem;
                    font-weight: 600;
                    letter-spacing: 0.5px;
                    z-index: 10;
                    transition: color 0.3s ease;
                    text-align: center;
                    white-space: nowrap;
                    box-shadow: 0 4px 24px rgba(0,0,0,0.2);
                }
                .fab-container {
                    position: absolute;
                    bottom: 48px;
                    left: 50%;
                    transform: translateX(-50%);
                    display: flex;
                    gap: 32px;
                    z-index: 10;
                }
                .fab-btn {
                    width: 72px;
                    height: 72px;
                    border-radius: 50%;
                    border: 1px solid rgba(255,255,255,0.15);
                    background: rgba(255, 255, 255, 0.15);
                    backdrop-filter: blur(8px);
                    color: white;
                    font-size: 28px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: transform 0.2s ease, opacity 0.2s ease;
                    opacity: 0.85;
                    box-shadow: 0 4px 16px rgba(0,0,0,0.2);
                }
                .fab-btn:hover {
                    transform: scale(1.1);
                    opacity: 1;
                }
                .fab-btn.danger {
                    background: rgba(220, 38, 38, 0.85);
                    border-color: rgba(220, 38, 38, 0.5);
                }
                .reference-card {
                    position: absolute;
                    top: 24px;
                    right: 24px;
                    width: 140px;
                    height: auto;
                    border-radius: 12px;
                    border: 2px solid rgba(255, 255, 255, 0.25);
                    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.4);
                    overflow: hidden;
                    z-index: 10;
                    background: rgba(255, 255, 255, 0.1);
                    backdrop-filter: blur(8px);
                }
                .reference-card img {
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                    opacity: 0.85;
                    display: block;
                }
                @media (max-width: 768px) {
                    .reference-card {
                        width: 100px;
                        top: 100px;
                        right: 16px;
                    }
                }
            `}</style>

            <div className="hud-badge" style={{ color: textColor }}>
                {feedbackMessage}
                {elapsedTime > 0 && (
                    <div style={{ fontSize: '1.1rem', opacity: 0.8, marginTop: '4px', fontWeight: 400 }}>
                        Held: {elapsedTime}s
                    </div>
                )}
            </div>

            {!hasImageError && poseId && (
                <div className="reference-card">
                    <img 
                        src={`${process.env.PUBLIC_URL || ''}/assets/poses/${poseImageMap[poseId] || poseId + '.jpg'}`}
                        alt="Target Pose Reference"
                        onError={() => setHasImageError(true)}
                    />
                </div>
            )}

            <div className="fab-container">
                <button className="fab-btn" onClick={onSwitchPose} aria-label="Switch Pose">
                    🔀
                </button>
                <button className="fab-btn" onClick={handleTogglePause} aria-label={sessionActive ? "Pause" : "Resume"}>
                    {sessionActive ? '⏸' : '▶️'}
                </button>
                <button className="fab-btn danger" onClick={onEndSession} aria-label="End Session">
                    ⏹️
                </button>
            </div>
        </div>
    );
});

export default WorkoutDashboard;
