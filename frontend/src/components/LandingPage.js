import React, {
  useRef,
  useEffect,
  useCallback,
  memo,
} from 'react';
import '../styles/LandingPage.css';


// ─────────────────────────────────────────────
// CUSTOM CURSOR
// ─────────────────────────────────────────────
const CustomCursor = memo(({ cursorRef }) => {
  const posRef = useRef({ x: -100, y: -100 });
  const rafRef = useRef(null);

  useEffect(() => {
    const onMouseMove = (e) => {
      posRef.current = { x: e.clientX, y: e.clientY };
    };

    const tick = () => {
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate(${posRef.current.x - 10}px, ${posRef.current.y - 10}px)`;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      cancelAnimationFrame(rafRef.current);
    };
  }, [cursorRef]);

  return (
    <div
      ref={cursorRef}
      className="lp-cursor"
      aria-hidden="true"
    />
  );
});


// ─────────────────────────────────────────────
// MAGNETIC BUTTON
// ─────────────────────────────────────────────
const MagneticButton = memo(({ onClick, cursorRef }) => {
  const wrapRef = useRef(null);
  const isNearRef = useRef(false);

  useEffect(() => {
    const onMouseMove = (e) => {
      if (!wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const threshold = 120;

      if (dist < threshold) {
        if (!isNearRef.current) {
          isNearRef.current = true;
          // Direct class toggle — zero React re-render
          cursorRef.current?.classList.add('cursor-hover');
        }
        const strength = (1 - dist / threshold) * 0.4;
        // Direct style mutation — no setState, no re-render
        wrapRef.current.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
      } else {
        if (isNearRef.current) {
          isNearRef.current = false;
          cursorRef.current?.classList.remove('cursor-hover');
          wrapRef.current.style.transform = 'translate(0px, 0px)';
        }
      }
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, [cursorRef]);

  return (
    <div ref={wrapRef} className="lp-magnetic-wrap">
      <button className="lp-magnetic-btn" onClick={onClick}>
        <span className="lp-btn-icon">🧘</span>
        Begin Your Practice
      </button>
    </div>
  );
});

// ─────────────────────────────────────────────
// YOGA POSE SVG (Floating Silhouette)
// ─────────────────────────────────────────────
const YogaSilhouette = memo(() => (
  <div className="lp-hero-svg" aria-hidden="true">
    <svg width="180" height="200" viewBox="0 0 180 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Head */}
      <circle cx="90" cy="28" r="16" fill="rgba(255,159,67,0.85)" />
      {/* Torso */}
      <path d="M90 44 L90 110" stroke="rgba(255,159,67,0.7)" strokeWidth="8" strokeLinecap="round" />
      {/* Arms (T-pose / warrior arms) */}
      <path d="M90 65 L40 90 M90 65 L140 90" stroke="rgba(255,159,67,0.7)" strokeWidth="7" strokeLinecap="round" />
      {/* Hands */}
      <circle cx="38" cy="91" r="5" fill="rgba(255,159,67,0.7)" />
      <circle cx="142" cy="91" r="5" fill="rgba(255,159,67,0.7)" />
      {/* Left leg — straight down */}
      <path d="M90 110 L66 170" stroke="rgba(255,159,67,0.7)" strokeWidth="7" strokeLinecap="round" />
      {/* Right leg — standing balance */}
      <path d="M90 110 L110 170" stroke="rgba(255,159,67,0.7)" strokeWidth="7" strokeLinecap="round" />
      {/* Feet */}
      <ellipse cx="63" cy="173" rx="10" ry="5" fill="rgba(255,159,67,0.6)" />
      <ellipse cx="113" cy="173" rx="10" ry="5" fill="rgba(255,159,67,0.6)" />
      {/* Glow halo */}
      <circle cx="90" cy="28" r="24" stroke="rgba(255,159,67,0.2)" strokeWidth="2" fill="none" />
    </svg>
  </div>
));

// ─────────────────────────────────────────────
// HERO SECTION
// ─────────────────────────────────────────────
const HeroSection = memo(({ onLoginClick, cursorRef }) => {
  const headline = 'YogaBuddy';
  return (
    <section className="lp-hero">
      <div className="lp-headline" aria-label="YogaBuddy">
        {headline.split('').map((char, i) => (
          <span key={i} className={`lp-letter${i >= 4 ? ' accent' : ''}`} style={{ animationDelay: `${i * 0.07}s` }}>
            {char}
          </span>
        ))}
      </div>
      <p className="lp-subheadline">AI-Powered Real-Time Form Correction — Pose with Confidence.</p>
      <YogaSilhouette />
      <div className="lp-hero-cta-wrap">
        <button
          className="lp-magnetic-btn"
          onClick={onLoginClick}
          onMouseEnter={() => cursorRef.current?.classList.add('cursor-hover')}
          onMouseLeave={() => cursorRef.current?.classList.remove('cursor-hover')}
          style={{ fontSize: '16px', padding: '18px 44px' }}
        >
          <span className="lp-btn-icon" style={{ fontSize: '20px' }}>✨</span>
          Get Started Free
        </button>
      </div>
    </section>
  );
});

// ─────────────────────────────────────────────
// CTA SECTION
// ─────────────────────────────────────────────
const CtaSection = memo(({ onLoginClick, cursorRef }) => (
  <section className="lp-cta-section">
    <p className="lp-cta-eyebrow">Your Journey Begins Now</p>
    <h2 className="lp-cta-headline">Begin Your Practice Today.</h2>
    <p className="lp-cta-sub">
      Real-time feedback. Expert alignment. Zero guesswork.
      Your personal AI yoga instructor is ready.
    </p>
    <MagneticButton onClick={onLoginClick} cursorRef={cursorRef} />
    <p className="lp-footer-tagline">Made by Atharva Kodgule , swayam khot, karan khabale</p>
  </section>
));

// ─────────────────────────────────────────────
// MAIN LANDING PAGE COMPONENT
// ─────────────────────────────────────────────
function LandingPage({ onNavigateToLogin }) {
  // Single shared cursorRef — passed to all children for direct DOM class toggling.
  // No useState involved; zero React re-renders on hover changes.
  const cursorRef = useRef(null);

  const handleLoginClick = useCallback(() => {
    if (onNavigateToLogin) onNavigateToLogin();
  }, [onNavigateToLogin]);

  return (
    <div className="lp-root">
      <div className="lp-bg" aria-hidden="true" />
      <div className="lp-noise" aria-hidden="true" />

      {/* Cursor — owns its own RAF loop; receives ref for external class toggling */}
      <CustomCursor cursorRef={cursorRef} />

      {/* Navigation */}
      <nav className="lp-nav">
        <span className="lp-nav-logo">YogaBuddy</span>
        <button
          className="lp-nav-btn"
          onClick={handleLoginClick}
          onMouseEnter={() => cursorRef.current?.classList.add('cursor-hover')}
          onMouseLeave={() => cursorRef.current?.classList.remove('cursor-hover')}
        >
          Log In →
        </button>
      </nav>

      <main className="lp-page">
        <HeroSection onLoginClick={handleLoginClick} cursorRef={cursorRef} />
        <CtaSection onLoginClick={handleLoginClick} cursorRef={cursorRef} />
      </main>
    </div>
  );
}

export default LandingPage;
