import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { createPortal } from 'react-dom';
import '../styles/PoseJourneyMap.css';
import PoseGallery from './PoseGallery';

// ─────────────────────────────────────────────────────────────────────────────
//  ICONS (Inline SVGs)
// ─────────────────────────────────────────────────────────────────────────────
const FlameIcon = () => (
  <svg className="jm-flame-icon" viewBox="0 0 24 24">
    <path d="M12 2c0 0-4.5 3.5-5 9.5a5 5 0 0 0 10 0c-.5-6-5-9.5-5-9.5zm0 18a4 4 0 0 1-3.5-6.5c1 .5 2 2.5 3.5 2.5s2.5-2 3.5-2.5A4 4 0 0 1 12 20z" />
  </svg>
);

const LockIcon = () => (
  <svg className="jm-lock-icon" fill="currentColor" viewBox="0 0 20 20">
    <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
  </svg>
);

const HeartIcon = ({ filled }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);

const RefreshIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M23 4v6h-6" />
    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
  </svg>
);

const PetalIcon = ({ filled }) => (
  <svg className={`jm-petal ${filled ? 'filled' : ''}`} viewBox="0 0 24 24">
    <path d="M12 2C12 2 4 8 4 16C4 20 7.5 22 12 22C16.5 22 20 20 20 16C20 8 12 2 12 2Z" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
//  HELPER: LEVELS & XP
// ─────────────────────────────────────────────────────────────────────────────
const XP_THRESHOLDS = [0, 200, 600, 1200, 2500, 5000];
const LEVEL_NAMES = [
  'Seedling 🌱', 'Seeker 🌿', 'Practitioner 🍃',
  'Flow Master 🌸', 'Yogi 🧘', 'Enlightened 🌟'
];

function getLevelInfo(totalXp = 0) {
  let level = 1;
  for (let i = 1; i < XP_THRESHOLDS.length; i++) {
    if (totalXp >= XP_THRESHOLDS[i]) {
      level = i + 1;
    } else {
      break;
    }
  }
  const maxLevel = XP_THRESHOLDS.length;
  const isMax = level >= maxLevel;
  const currentLevelBase = XP_THRESHOLDS[level - 1];
  const nextLevelThreshold = isMax ? currentLevelBase : XP_THRESHOLDS[level];
  const progressInLevel = isMax ? 1 : totalXp - currentLevelBase;
  const levelRange = isMax ? 1 : nextLevelThreshold - currentLevelBase;
  const percentage = isMax ? 100 : (progressInLevel / levelRange) * 100;

  return {
    level,
    name: LEVEL_NAMES[level - 1],
    currentXp: totalXp,
    levelBase: currentLevelBase,
    levelTarget: nextLevelThreshold,
    percentage: Math.max(0, Math.min(100, percentage)),
    isMax
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  HUD COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const HUD = memo(({ gamification, onRecalculate }) => {
  const { total_xp = 0, current_streak = 0, streak_shield_available = 0 } = gamification || {};
  const lvl = getLevelInfo(total_xp);
  
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastHiding, setToastHiding] = useState(false);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    await onRecalculate();
    setIsRefreshing(false);
    
    // Show toast
    setShowToast(true);
    setToastHiding(false);
    setTimeout(() => {
      setToastHiding(true);
      setTimeout(() => setShowToast(false), 300);
    }, 3000);
  };

  return (
    <>
      <div className="jm-hud">
        <div className="jm-level-badge">
          <span>Level {lvl.level}</span>
          <span>•</span>
          <span>{lvl.name}</span>
        </div>

        <div className="jm-xp-container">
          <div className="jm-xp-text">
            {lvl.isMax ? `${lvl.currentXp} XP (MAX)` : `${lvl.currentXp} / ${lvl.levelTarget} XP`}
          </div>
          <div className="jm-xp-track">
            <div className="jm-xp-fill" style={{ width: `${lvl.percentage}%` }} />
          </div>
        </div>

        <div className="jm-hud-right">
          <div className={`jm-streak ${current_streak > 0 ? 'active' : ''} ${current_streak >= 7 ? 'hot' : ''}`}>
            <div style={{ position: 'relative' }}>
              <FlameIcon />
              {!!streak_shield_available && <div className="jm-shield-badge" />}
            </div>
            <span>
              {current_streak === 0 ? 'Start your streak!' : `${current_streak} day streak`}
            </span>
          </div>
          <button 
            className={`jm-refresh-btn ${isRefreshing ? 'spinning' : ''}`}
            onClick={handleRefresh}
            title="Refresh Map"
          >
            <RefreshIcon />
          </button>
        </div>
      </div>
      
      {showToast && (
        <div className={`jm-toast ${toastHiding ? 'hiding' : ''}`}>
          Your map has been updated ✓
        </div>
      )}
    </>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
//  DAILY CHALLENGE BANNER
// ─────────────────────────────────────────────────────────────────────────────
const DailyChallengeBanner = memo(({ challenge, pose, onClick }) => {
  if (!challenge || !pose) return null;
  
  return (
    <div className="jm-challenge-banner" onClick={onClick}>
      Today's Challenge: {pose.english} — Complete for {challenge.xp_multiplier}× XP ⚡
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
//  POSE NODE (Memoized)
// ─────────────────────────────────────────────────────────────────────────────
const PoseNode = memo(({ pose, index, isDailyChallenge, onClick, observerRef }) => {
  const isLocked = pose.is_locked;
  const isOdd = index % 2 === 0; // 0-based: 0 is odd in visual layout (1st item)
  const wrapperClass = `jm-node-wrapper ${isOdd ? 'odd' : 'even'} ${pose.difficulty} ${isLocked ? 'locked' : ''} ${isDailyChallenge ? 'daily-challenge' : ''}`;
  
  const mastery = pose.mastery_level || 0;

  return (
    <div 
      className={wrapperClass} 
      ref={observerRef} 
      data-id={pose.pose_id}
      id={`node-${pose.pose_id}`}
    >
      {pose.is_recommended && !isLocked && (
        <div className="jm-recommended-badge">★ FOR YOU</div>
      )}
      
      <div 
        className="jm-node-circle" 
        onClick={() => !isLocked && onClick(pose)}
      >
        <div className="jm-node-inner">
          {isLocked ? <LockIcon /> : null}
        </div>
        {isDailyChallenge && <div className="jm-dc-badge">⚡</div>}
      </div>
      
      {isLocked && pose.reason_tags?.length > 0 && (
        <div className="jm-tooltip">{pose.reason_tags[0]}</div>
      )}

      <div className="jm-node-meta">
        <div className="jm-node-name">{pose.english}</div>
        {!isLocked && (
          <div className="jm-mastery">
            <PetalIcon filled={mastery >= 1} />
            <PetalIcon filled={mastery >= 2} />
            <PetalIcon filled={mastery >= 3} />
          </div>
        )}
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
//  MODAL (React Portal)
// ─────────────────────────────────────────────────────────────────────────────
const PoseModal = memo(({ pose, onClose, onStartPose }) => {
  const [isClosing, setIsClosing] = useState(false);
  const [isFav, setIsFav] = useState(pose.is_favourite);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(onClose, 300);
  };

  if (!pose) return null;
  const mastery = pose.mastery_level || 0;

  return createPortal(
    <div className="jm-modal-backdrop" onClick={handleClose}>
      <div 
        className={`jm-modal ${isClosing ? 'closing' : ''}`}
        onClick={e => e.stopPropagation()}
      >
        <button className="jm-modal-close" onClick={handleClose}>×</button>
        
        <div className="jm-modal-header">
          <h2 className="jm-modal-sanskrit">{pose.sanskrit}</h2>
          <p className="jm-modal-english">{pose.english}</p>
          <div className={`jm-diff-badge ${pose.difficulty}`}>{pose.difficulty}</div>
        </div>

        <p className="jm-modal-desc">
          {pose.description || "A foundational pose for your practice."}
        </p>

        <div className="jm-modal-mastery">
          <span className="jm-mastery-text">Mastery Level {mastery}/3</span>
          <div className="jm-mastery">
            <PetalIcon filled={mastery >= 1} />
            <PetalIcon filled={mastery >= 2} />
            <PetalIcon filled={mastery >= 3} />
          </div>
        </div>

        {pose.reason_tags?.length > 0 && (
          <div className="jm-tags">
            {pose.reason_tags.map((tag, i) => (
              <span key={i} className="jm-tag">{tag}</span>
            ))}
          </div>
        )}

        {pose.warning_message && (
          <div className="jm-warning">
            <span>⚠️</span>
            <span>{pose.warning_message}</span>
          </div>
        )}

        <div className="jm-modal-actions">
          <button 
            className="jm-start-btn" 
            onClick={() => { handleClose(); onStartPose(pose); }}
          >
            Start Practice
          </button>
          <button 
            className={`jm-fav-btn ${isFav ? 'active' : ''}`}
            onClick={() => setIsFav(!isFav)}
          >
            <HeartIcon filled={isFav} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
});

// ─────────────────────────────────────────────────────────────────────────────
//  MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function PoseJourneyMap({
  poses = [],
  gamification = {},
  dailyChallenge = null,
  onStartPose,
  onProfileRecalculate
}) {
  const [selectedPose, setSelectedPose] = useState(null);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const containerRef = useRef(null);
  
  // Intersection Observer for scroll reveal
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          // Delay stagger based on node index could be done via data-index, 
          // but we'll apply a simple timeout or direct class add.
          // Using a CSS transition on class add:
          requestAnimationFrame(() => {
            entry.target.classList.add('revealed');
          });
        }
      });
    }, {
      root: null,
      rootMargin: '0px 0px -50px 0px',
      threshold: 0.1
    });

    const elements = document.querySelectorAll('.jm-node-wrapper');
    elements.forEach(el => observer.observe(el));

    return () => observer.disconnect();
  }, [poses]);

  // Handle scroll to Daily Challenge
  const handleScrollToDC = useCallback(() => {
    if (!dailyChallenge?.pose_id) return;
    const el = document.getElementById(`node-${dailyChallenge.pose_id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Flash effect could be added here
    }
  }, [dailyChallenge]);

  // SVG Line Path calculation
  const [svgLines, setSvgLines] = useState([]);
  
  useEffect(() => {
    // Measure DOM elements to draw absolute lines between nodes
    const calculatePaths = () => {
      if (!containerRef.current) return;
      
      const nodeEls = Array.from(containerRef.current.querySelectorAll('.jm-node-circle'));
      const containerRect = containerRef.current.getBoundingClientRect();
      
      const newLines = [];
      for (let i = 0; i < nodeEls.length - 1; i++) {
        const cur = nodeEls[i];
        const nxt = nodeEls[i + 1];
        
        const curRect = cur.getBoundingClientRect();
        const nxtRect = nxt.getBoundingClientRect();
        
        const curCenterY = (curRect.top - containerRect.top) + (curRect.height / 2);
        const nxtCenterY = (nxtRect.top - containerRect.top) + (nxtRect.height / 2);
        
        // CSS transforms apply roughly +/-80px from center.
        // The container width is max 600px. Center is containerWidth / 2.
        const containerCenterX = containerRect.width / 2;
        
        // We know odd is -80, even is +80 (desktop). Or we can just use measured positions.
        const curCenterX = (curRect.left - containerRect.left) + (curRect.width / 2);
        const nxtCenterX = (nxtRect.left - containerRect.left) + (nxtRect.width / 2);
        
        const isMastered = (poses[i]?.mastery_level >= 1 && poses[i+1]?.mastery_level >= 1);
        
        newLines.push({
          id: `line-${i}`,
          x1: curCenterX,
          y1: curCenterY,
          x2: nxtCenterX,
          y2: nxtCenterY,
          isMastered
        });
      }
      setSvgLines(newLines);
    };

    // Delay slightly to let initial render layout finish
    const timer = setTimeout(calculatePaths, 100);
    window.addEventListener('resize', calculatePaths);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', calculatePaths);
    };
  }, [poses]);

  const challengePose = poses.find(p => p.pose_id === dailyChallenge?.pose_id);

  return (
    <div className="jm-container">
      <HUD 
        gamification={gamification} 
        onRecalculate={onProfileRecalculate} 
      />
      
      <DailyChallengeBanner 
        challenge={dailyChallenge}
        pose={challengePose}
        onClick={handleScrollToDC}
      />

      <div className="jm-scroll-area">
        <div className="jm-path-container" ref={containerRef}>
          
          {/* Absolute SVG overlay spanning full container height */}
          <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 0, pointerEvents: 'none' }}>
            {svgLines.map(line => (
              <line
                key={line.id}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                className={`jm-path-line ${line.isMastered ? 'mastered' : 'unmastered'}`}
              />
            ))}
          </svg>

          {poses.map((pose, idx) => (
            <PoseNode
              key={pose.pose_id}
              pose={pose}
              index={idx}
              isDailyChallenge={pose.pose_id === dailyChallenge?.pose_id}
              onClick={setSelectedPose}
            />
          ))}
        </div>
      </div>

      {selectedPose && (
        <PoseModal 
          pose={selectedPose} 
          onClose={() => setSelectedPose(null)}
          onStartPose={onStartPose}
        />
      )}

      {/* Browse Library FAB */}
      <button 
        onClick={() => setIsGalleryOpen(true)}
        style={{
            position: 'fixed',
            bottom: '80px',
            right: '24px',
            padding: '14px 24px',
            borderRadius: '9999px',
            background: 'linear-gradient(135deg, #7eab8e, #3a6b59)',
            color: '#fff',
            border: 'none',
            boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
            fontWeight: '600',
            fontSize: '1rem',
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            zIndex: 90
        }}
      >
        <span style={{ marginRight: '8px', fontSize: '1.2rem' }}>📚</span>
        Browse Library
      </button>

      <PoseGallery 
        poses={poses}
        isOpen={isGalleryOpen}
        onClose={() => setIsGalleryOpen(false)}
        onSelectPose={(pose) => {
            setIsGalleryOpen(false);
            setSelectedPose(pose);
        }}
      />
    </div>
  );
}
