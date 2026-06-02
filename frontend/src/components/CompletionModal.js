import React from 'react';
import '../styles/CompletionModal.css';

function CompletionModal({ holdTime, scoreEarned, currentStreak, onRepeat, onSelectNew }) {
    return (
        <div className="completion-modal-overlay">
            <div className="completion-modal">
                <div className="confetti">
                    {[...Array(50)].map((_, i) => (
                        <div key={i} className="confetti-piece" style={{
                            left: `${Math.random() * 100}%`,
                            animationDelay: `${Math.random() * 0.5}s`,
                            backgroundColor: ['#14b8a6', '#10b981', '#8b5cf6', '#ec4899', '#f59e0b'][Math.floor(Math.random() * 5)]
                        }}></div>
                    ))}
                </div>

                <div className="completion-content">
                    <div className="completion-icon">🎉</div>
                    <h2 className="completion-title">Well Done!</h2>
                    <p className="completion-subtitle">You've completed the pose perfectly</p>

                    <div className="completion-stats">
                        <div className="stat-item">
                            <div className="stat-icon">⏱️</div>
                            <div className="stat-value">{holdTime?.toFixed(1)}s</div>
                            <div className="stat-label">Hold Time</div>
                        </div>
                        <div className="stat-item">
                            <div className="stat-icon">⭐</div>
                            <div className="stat-value">+{scoreEarned}</div>
                            <div className="stat-label">Score Earned</div>
                        </div>
                        <div className="stat-item">
                            <div className="stat-icon">🔥</div>
                            <div className="stat-value">{currentStreak}</div>
                            <div className="stat-label">Current Streak</div>
                        </div>
                    </div>

                    <div className="completion-actions">
                        <button className="action-btn secondary-btn" onClick={onRepeat}>
                            <span className="btn-icon">🔄</span>
                            Repeat This Pose
                        </button>
                        <button className="action-btn primary-btn" onClick={onSelectNew}>
                            <span className="btn-icon">✨</span>
                            Select New Pose
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default CompletionModal;
