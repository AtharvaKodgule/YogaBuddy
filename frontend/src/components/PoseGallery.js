import React, { memo, useState, useMemo } from 'react';
import '../styles/PoseGallery.css';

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

const getDifficultyColor = (difficulty) => {
    switch(difficulty) {
        case 'Beginner': return '#84cc16'; // Green
        case 'Intermediate': return '#f59e0b'; // Amber
        case 'Advanced': return '#ef4444'; // Red
        default: return '#94a3b8'; // Grey
    }
};

const PoseGallery = memo(({ poses = [], isOpen, onClose, onSelectPose }) => {
    const [searchQuery, setSearchQuery] = useState('');

    const filteredPoses = useMemo(() => {
        if (!searchQuery.trim()) return poses;
        const lowerQuery = searchQuery.toLowerCase();
        return poses.filter(pose => 
            (pose.english && pose.english.toLowerCase().includes(lowerQuery)) ||
            (pose.sanskrit && pose.sanskrit.toLowerCase().includes(lowerQuery)) ||
            (pose.pose_id && pose.pose_id.toLowerCase().includes(lowerQuery))
        );
    }, [poses, searchQuery]);

    if (!isOpen) return null;

    return (
        <div className={`pose-gallery-overlay ${isOpen ? 'open' : ''}`}>
            <div className="gallery-header-fixed">
                <h1>Pose Library</h1>
                <input 
                    type="text" 
                    className="gallery-search-pill"
                    placeholder="Search poses..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button className="gallery-close-btn" onClick={onClose} aria-label="Close Gallery">
                    <svg viewBox="0 0 24 24" width="28" height="28" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>

            <div className="gallery-grid-layout">
                {filteredPoses.map((pose) => (
                    <div 
                        key={pose.pose_id} 
                        className="gallery-pose-card"
                        onClick={() => onSelectPose(pose)}
                    >
                        <div className="gallery-image-container">
                            <img 
                                src={`${process.env.PUBLIC_URL || ''}/assets/poses/${poseImageMap[pose.pose_id] || pose.pose_id + '.jpg'}`}
                                alt={pose.english || pose.pose_id}
                                loading="lazy"
                            />
                        </div>
                        <div className="gallery-card-body">
                            <div className="gallery-name-row">
                                <span className="gallery-english" title={pose.english || pose.pose_id}>
                                    {pose.english || pose.pose_id}
                                </span>
                                <div 
                                    className="gallery-difficulty-badge"
                                    style={{ backgroundColor: getDifficultyColor(pose.difficulty || 'Beginner') }}
                                    title={pose.difficulty || 'Beginner'}
                                />
                            </div>
                            <span className="gallery-sanskrit" title={pose.sanskrit}>
                                {pose.sanskrit || 'Sanskrit Name'}
                            </span>
                        </div>
                    </div>
                ))}
                {filteredPoses.length === 0 && (
                    <div className="gallery-empty-state">No poses found matching "{searchQuery}"</div>
                )}
            </div>
        </div>
    );
});

export default PoseGallery;
