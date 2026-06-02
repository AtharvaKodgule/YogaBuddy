import React from 'react';
import '../styles/DemoScreen.css';

function DemoScreen({ poseName, youtubeId, onDemoComplete }) {
    return (
        <div className="demo-screen">
            <div className="demo-content demo-video-content">
                <div className="demo-header">
                    <div className="demo-pose-icon">🧘</div>
                    <h1 className="demo-pose-name">Tutorial: {poseName}</h1>
                    <p className="instruction-text">Watch the tutorial or skip to start tracking.</p>
                </div>

                <div className="video-wrapper">
                    {youtubeId ? (
                        <iframe 
                            width="100%" 
                            height="100%" 
                            src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`} 
                            title={`${poseName} Tutorial`} 
                            frameBorder="0" 
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                            allowFullScreen
                        ></iframe>
                    ) : (
                        <div className="no-video">
                            <p>No video available for this pose.</p>
                        </div>
                    )}
                </div>

                <div className="demo-actions">
                    <button className="skip-btn" onClick={onDemoComplete}>
                        Skip Video & Start Tracking ➜
                    </button>
                </div>
            </div>
        </div>
    );
}

export default DemoScreen;
