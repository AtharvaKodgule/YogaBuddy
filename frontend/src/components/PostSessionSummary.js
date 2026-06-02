import React, { useState, useEffect, memo } from 'react';
import '../styles/PostSessionSummary.css';

// SVG Petal component
const LotusPetal = ({ isFilled, delay }) => (
    <svg 
        className={`lotus-petal ${isFilled ? 'filled' : ''}`} 
        style={{ animationDelay: delay }}
        viewBox="0 0 24 24" 
        width="40" 
        height="40"
    >
        <path d="M12 2C12 2 4 8 4 15C4 19.4183 7.58172 23 12 23C16.4183 23 20 19.4183 20 15C20 8 12 2 12 2Z" />
    </svg>
);

const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
};

const AnimatedCounter = ({ value, duration = 1000 }) => {
    const [count, setCount] = useState(0);

    useEffect(() => {
        let startTime = null;
        let animationFrameId;

        const animate = (timestamp) => {
            if (!startTime) startTime = timestamp;
            const progress = timestamp - startTime;
            const percentage = Math.min(progress / duration, 1);
            
            // easeOutExpo
            const easeOut = percentage === 1 ? 1 : 1 - Math.pow(2, -10 * percentage);
            
            setCount(Math.floor(easeOut * value));

            if (progress < duration) {
                animationFrameId = requestAnimationFrame(animate);
            } else {
                setCount(value);
            }
        };

        animationFrameId = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(animationFrameId);
    }, [value, duration]);

    return <span>{count}</span>;
};

const CircularProgress = ({ percentage }) => {
    const radius = 36;
    const circumference = 2 * Math.PI * radius;
    const [offset, setOffset] = useState(circumference);

    useEffect(() => {
        const timer = setTimeout(() => {
            setOffset(circumference - (percentage / 100) * circumference);
        }, 100);
        return () => clearTimeout(timer);
    }, [percentage, circumference]);

    return (
        <div className="progress-ring-container">
            <svg className="progress-ring" width="90" height="90">
                <circle
                    className="progress-ring-circle-bg"
                    strokeWidth="8"
                    fill="transparent"
                    r={radius}
                    cx="45"
                    cy="45"
                />
                <circle
                    className="progress-ring-circle"
                    strokeWidth="8"
                    fill="transparent"
                    r={radius}
                    cx="45"
                    cy="45"
                    style={{
                        strokeDasharray: circumference,
                        strokeDashoffset: offset
                    }}
                />
            </svg>
            <div className="progress-text">{percentage}%</div>
        </div>
    );
};

const PostSessionSummary = memo(({ poseName, sessionStats, gamification, onContinue }) => {
    const { timeHeldSeconds, accuracyScore } = sessionStats;
    const { xpEarned, newTotalXp, masteryLevel, isDailyChallenge } = gamification;

    const [showCTA, setShowCTA] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setShowCTA(true);
        }, 1500);
        return () => clearTimeout(timer);
    }, []);

    return (
        <div className="summary-viewport">
            <div className="summary-card">
                <div className="summary-header">
                    <h1>Session Complete</h1>
                    <h2>{poseName}</h2>
                </div>

                <div className="stat-grid">
                    <div className="stat-box">
                        <span className="stat-label">Time Held</span>
                        <span className="stat-value">{formatTime(timeHeldSeconds)}</span>
                    </div>

                    <div className="stat-box">
                        <span className="stat-label">Accuracy</span>
                        <CircularProgress percentage={accuracyScore} />
                    </div>

                    <div className="stat-box xp-box">
                        <span className="stat-label">Base XP</span>
                        <span className="stat-value xp-value">+<AnimatedCounter value={xpEarned} /></span>
                        {isDailyChallenge && (
                            <div className="daily-bonus">
                                Daily Challenge Bonus! ⚡ 2.0x
                            </div>
                        )}
                    </div>

                    <div className="stat-box mastery-box">
                        <span className="stat-label">Mastery</span>
                        <div className="lotus-container">
                            <LotusPetal isFilled={masteryLevel >= 1} delay="0.5s" />
                            <LotusPetal isFilled={masteryLevel >= 2} delay="0.7s" />
                            <LotusPetal isFilled={masteryLevel >= 3} delay="0.9s" />
                        </div>
                    </div>
                </div>

                <button 
                    className={`continue-btn ${showCTA ? 'visible' : ''}`}
                    onClick={onContinue}
                >
                    Continue Journey &rarr;
                </button>
            </div>
        </div>
    );
});

export default PostSessionSummary;
