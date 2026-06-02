import React, { useState, useEffect, memo } from 'react';
import { createPortal } from 'react-dom';
import '../styles/PoseTutorialModal.css';

const PoseTutorialModal = memo(({ pose, onStartPractice, onCancel }) => {
    const [timeLeft, setTimeLeft] = useState(10);
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
        if (timeLeft <= 0) {
            handleStart();
            return;
        }
        
        const timerId = setInterval(() => {
            setTimeLeft(prev => prev - 1);
        }, 1000);
        
        return () => clearInterval(timerId);
    }, [timeLeft]);

    const handleStart = () => {
        setIsExiting(true);
        setTimeout(onStartPractice, 300);
    };

    const handleCancel = () => {
        setIsExiting(true);
        setTimeout(onCancel, 300);
    };

    let difficultyColor = '#7eab8e';
    if (pose?.difficulty === 'Intermediate') difficultyColor = '#f59e0b';
    if (pose?.difficulty === 'Advanced') difficultyColor = '#ef4444';

    const modalContent = (
        <div className={`tutorial-backdrop ${isExiting ? 'exit' : ''}`}>
            <div className={`tutorial-card ${isExiting ? 'exit' : ''}`}>
                <div className="tutorial-visual">
                    <img 
                        src={`/assets/tutorials/${pose?.pose_id}.gif`} 
                        alt={pose?.english || 'Pose tutorial'} 
                    />
                </div>
                
                <div className="tutorial-meta">
                    <div className="tutorial-header">
                        <h2>{pose?.english}</h2>
                        {pose?.difficulty && (
                            <div className="difficulty-pill" style={{ backgroundColor: difficultyColor }}>
                                {pose.difficulty}
                            </div>
                        )}
                        <span className="sanskrit-name">{pose?.sanskrit}</span>
                    </div>
                    
                    <p className="tutorial-desc">{pose?.description}</p>
                    
                    <div className="benefit-tags">
                        {pose?.benefit_tags?.map(tag => (
                            <span key={tag} className="tag-chip">{tag}</span>
                        ))}
                    </div>
                </div>

                <div className="tutorial-actions">
                    <div className="countdown-text">Starts in {timeLeft}s</div>
                    <button className="primary-action" onClick={handleStart}>
                        I'm Ready (Skip Timer) &rarr;
                    </button>
                    <button className="cancel-action" onClick={handleCancel}>
                        &larr; Cancel
                    </button>
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
});

export default PoseTutorialModal;
