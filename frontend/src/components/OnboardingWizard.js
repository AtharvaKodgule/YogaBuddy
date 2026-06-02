import React, {
  useReducer, useRef, useEffect, useCallback, useState, memo
} from 'react';
import '../styles/OnboardingWizard.css';

// ─────────────────────────────────────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────────────────────────────────────

const GOALS = [
  { value: 'weight_loss',  label: 'Weight Loss',         icon: '🔥' },
  { value: 'stress_relief',label: 'Stress Relief',        icon: '🌊' },
  { value: 'strength',     label: 'Build Strength',       icon: '💪' },
  { value: 'flexibility',  label: 'Flexibility',          icon: '🤸' },
  { value: 'balance',      label: 'Better Balance',       icon: '⚖️' },
];

const CONDITIONS = [
  { value: 'lower_back_pain', label: 'Lower back pain' },
  { value: 'knee_issues',     label: 'Knee issues'     },
  { value: 'hypertension',    label: 'Hypertension'    },
  { value: 'wrist_pain',      label: 'Wrist pain'      },
  { value: 'pregnancy',       label: 'Pregnancy'       },
];

const EXPERIENCE_OPTIONS = [
  { value: 'none',         label: 'Never tried yoga' },
  { value: 'less_than_1',  label: 'Less than 1 year' },
  { value: 'one_to_three', label: '1–3 years'        },
  { value: 'three_plus',   label: '3+ years'         },
];

const GENDER_OPTIONS = [
  { value: 'male',              label: 'Male'              },
  { value: 'female',            label: 'Female'            },
  { value: 'non_binary',        label: 'Non-binary'        },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

const TIME_LABELS = [
  { max: 15, label: 'Quick morning sessions'   },
  { max: 30, label: 'Balanced daily practice'  },
  { max: 45, label: 'Dedicated practitioner'   },
  { max: 60, label: 'Deep immersive sessions'  },
];

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// ─────────────────────────────────────────────────────────────────────────────
//  Reducer
// ─────────────────────────────────────────────────────────────────────────────

const initialState = {
  // Navigation
  step: 1,
  direction: 'forward', // 'forward' | 'back'

  // Screen 1
  age: '',
  gender: '',
  heightCm: '',
  heightFt: '',
  heightIn: '',
  weightKg: '',
  weightLbs: '',
  heightUnit: 'cm',  // 'cm' | 'imperial'
  weightUnit: 'kg',  // 'kg' | 'lbs'
  experience: '',

  // Screen 2
  goal: '',

  // Screen 3
  conditions: [],

  // Screen 4
  minutes: 20,
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET': return { ...state, [action.key]: action.value };
    case 'TOGGLE_CONDITION': {
      const has = state.conditions.includes(action.value);
      return {
        ...state,
        conditions: has
          ? state.conditions.filter(c => c !== action.value)
          : [...state.conditions, action.value],
      };
    }
    case 'NEXT': return { ...state, step: state.step + 1, direction: 'forward' };
    case 'BACK': return { ...state, step: state.step - 1, direction: 'back'    };
    case 'SKIP_CONDITIONS':
      return { ...state, conditions: [], step: state.step + 1, direction: 'forward' };
    default: return state;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Small helpers
// ─────────────────────────────────────────────────────────────────────────────

function feetInchesToCm(ft, inches) {
  return ((Number(ft) * 12) + Number(inches || 0)) * 2.54;
}
function lbsToKg(lbs) {
  return Number(lbs) * 0.453592;
}

function getTimeLabel(min) {
  for (const entry of TIME_LABELS) {
    if (min <= entry.max) return entry.label;
  }
  return TIME_LABELS[TIME_LABELS.length - 1].label;
}

function buildProfileData(state) {
  const heightCm = state.heightUnit === 'cm'
    ? Number(state.heightCm)
    : feetInchesToCm(state.heightFt, state.heightIn);

  const weightKg = state.weightUnit === 'kg'
    ? Number(state.weightKg)
    : lbsToKg(state.weightLbs);

  const expToFitness = {
    none:         'beginner',
    less_than_1:  'beginner',
    one_to_three: 'moderate',
    three_plus:   'active',
  };

  return {
    height_cm:         parseFloat(heightCm.toFixed(1)),
    weight_kg:         parseFloat(weightKg.toFixed(1)),
    age:               Number(state.age),
    gender:            state.gender,
    fitness_level:     expToFitness[state.experience] || 'beginner',
    flexibility_level: 3,
    experience_years:  state.experience,
    primary_goal:      state.goal,
    health_conditions: state.conditions,
    available_minutes: state.minutes,
    preferred_units:   state.weightUnit === 'lbs' ? 'imperial' : 'metric',
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Lotus SVG (pure CSS animation)
// ─────────────────────────────────────────────────────────────────────────────

const LotusIcon = ({ bloomed }) => (
  <svg
    className={`ob-lotus${bloomed ? ' ob-lotus-bloomed' : ''}`}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Center */}
    <circle cx="50" cy="58" r="8" fill="rgba(107,158,140,0.9)" className="ob-petal" />
    {/* Top petal */}
    <ellipse className="ob-petal" cx="50" cy="35" rx="9" ry="18"
      fill="rgba(107,158,140,0.75)" style={{ transformOrigin: '50px 58px' }} />
    {/* Top-right */}
    <ellipse className="ob-petal" cx="67" cy="41" rx="9" ry="18"
      fill="rgba(107,158,140,0.65)"
      style={{ transform: 'rotate(60deg)', transformOrigin: '50px 58px' }} />
    {/* Bottom-right */}
    <ellipse className="ob-petal" cx="67" cy="67" rx="9" ry="18"
      fill="rgba(107,158,140,0.55)"
      style={{ transform: 'rotate(120deg)', transformOrigin: '50px 58px' }} />
    {/* Bottom-left */}
    <ellipse className="ob-petal" cx="33" cy="67" rx="9" ry="18"
      fill="rgba(107,158,140,0.65)"
      style={{ transform: 'rotate(180deg)', transformOrigin: '50px 58px' }} />
    {/* Top-left */}
    <ellipse className="ob-petal" cx="33" cy="41" rx="9" ry="18"
      fill="rgba(107,158,140,0.75)"
      style={{ transform: 'rotate(240deg)', transformOrigin: '50px 58px' }} />
    {/* Stem */}
    <path d="M50 66 C48 76 45 85 44 92" stroke="rgba(107,158,140,0.5)"
      strokeWidth="2.5" strokeLinecap="round" />
    <path d="M50 72 C54 76 58 79 61 84" stroke="rgba(107,158,140,0.35)"
      strokeWidth="2" strokeLinecap="round" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
//  Step 1 — "Tell us about yourself"
// ─────────────────────────────────────────────────────────────────────────────

const Step1 = memo(({ state, dispatch }) => {
  const [errs, setErrs] = useState({});

  // Expose validate to parent via a ref passed down — simpler: use inline
  const age = state.age;
  const ageNum = Number(age);
  const ageOk = age !== '' && Number.isInteger(ageNum) && ageNum >= 13 && ageNum <= 100;

  let heightOk = false;
  if (state.heightUnit === 'cm') {
    heightOk = state.heightCm !== '' && Number(state.heightCm) > 0;
  } else {
    heightOk = state.heightFt !== '' && Number(state.heightFt) > 0;
  }

  let weightOk = false;
  if (state.weightUnit === 'kg') {
    weightOk = state.weightKg !== '' && Number(state.weightKg) > 0;
  } else {
    weightOk = state.weightLbs !== '' && Number(state.weightLbs) > 0;
  }

  const valid = ageOk && heightOk && weightOk && !!state.gender && !!state.experience;

  // Keep parent informed about validity
  useEffect(() => {
    dispatch({ type: 'SET', key: '_step1Valid', value: valid });
  }, [valid, dispatch]);

  return (
    <div>
      <h2 className="ob-step-title">Tell us about yourself</h2>
      <p className="ob-step-sub">We use this to personalise your yoga journey.</p>

      {/* Age */}
      <div className="ob-field">
        <label className="ob-label">Age</label>
        <input
          type="number"
          className={`ob-input${errs.age ? ' ob-error' : ''}`}
          placeholder="e.g. 28"
          min={13} max={100}
          value={state.age}
          onChange={e => {
            dispatch({ type: 'SET', key: 'age', value: e.target.value });
            setErrs(p => ({ ...p, age: '' }));
          }}
          onBlur={() => {
            if (!ageOk && age !== '') setErrs(p => ({ ...p, age: 'Enter an age between 13 and 100' }));
          }}
        />
        {errs.age && <span className="ob-error-msg">⚠ {errs.age}</span>}
      </div>

      {/* Gender */}
      <div className="ob-field">
        <label className="ob-label">Gender</label>
        <div className="ob-pills">
          {GENDER_OPTIONS.map(g => (
            <button
              key={g.value}
              type="button"
              className={`ob-pill${state.gender === g.value ? ' ob-pill-active' : ''}`}
              onClick={() => dispatch({ type: 'SET', key: 'gender', value: g.value })}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Height */}
      <div className="ob-field">
        <label className="ob-label">Height</label>
        {state.heightUnit === 'cm' ? (
          <div className="ob-unit-row">
            <input
              type="number"
              className={`ob-input${errs.height ? ' ob-error' : ''}`}
              placeholder="e.g. 170"
              min={1}
              value={state.heightCm}
              onChange={e => {
                dispatch({ type: 'SET', key: 'heightCm', value: e.target.value });
                setErrs(p => ({ ...p, height: '' }));
              }}
            />
            <button
              type="button"
              className="ob-unit-toggle"
              onClick={() => dispatch({ type: 'SET', key: 'heightUnit', value: 'imperial' })}
            >
              cm → ft
            </button>
          </div>
        ) : (
          <div className="ob-unit-row">
            <div className="ob-unit-feet-row">
              <input
                type="number"
                className="ob-input"
                placeholder="ft"
                min={1} max={9}
                value={state.heightFt}
                onChange={e => dispatch({ type: 'SET', key: 'heightFt', value: e.target.value })}
              />
              <input
                type="number"
                className="ob-input"
                placeholder="in"
                min={0} max={11}
                value={state.heightIn}
                onChange={e => dispatch({ type: 'SET', key: 'heightIn', value: e.target.value })}
              />
            </div>
            <button
              type="button"
              className="ob-unit-toggle"
              onClick={() => dispatch({ type: 'SET', key: 'heightUnit', value: 'cm' })}
            >
              ft → cm
            </button>
          </div>
        )}
        {errs.height && <span className="ob-error-msg">⚠ {errs.height}</span>}
      </div>

      {/* Weight */}
      <div className="ob-field">
        <label className="ob-label">Weight</label>
        {state.weightUnit === 'kg' ? (
          <div className="ob-unit-row">
            <input
              type="number"
              className={`ob-input${errs.weight ? ' ob-error' : ''}`}
              placeholder="e.g. 65"
              min={1}
              value={state.weightKg}
              onChange={e => {
                dispatch({ type: 'SET', key: 'weightKg', value: e.target.value });
                setErrs(p => ({ ...p, weight: '' }));
              }}
            />
            <button
              type="button"
              className="ob-unit-toggle"
              onClick={() => dispatch({ type: 'SET', key: 'weightUnit', value: 'lbs' })}
            >
              kg → lbs
            </button>
          </div>
        ) : (
          <div className="ob-unit-row">
            <input
              type="number"
              className="ob-input"
              placeholder="e.g. 143"
              min={1}
              value={state.weightLbs}
              onChange={e => dispatch({ type: 'SET', key: 'weightLbs', value: e.target.value })}
            />
            <button
              type="button"
              className="ob-unit-toggle"
              onClick={() => dispatch({ type: 'SET', key: 'weightUnit', value: 'kg' })}
            >
              lbs → kg
            </button>
          </div>
        )}
        {errs.weight && <span className="ob-error-msg">⚠ {errs.weight}</span>}
      </div>

      {/* Experience */}
      <div className="ob-field">
        <label className="ob-label">Yoga Experience</label>
        <div className="ob-pills">
          {EXPERIENCE_OPTIONS.map(e => (
            <button
              key={e.value}
              type="button"
              className={`ob-pill${state.experience === e.value ? ' ob-pill-active' : ''}`}
              onClick={() => dispatch({ type: 'SET', key: 'experience', value: e.value })}
            >
              {e.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
//  Step 2 — "What's your primary goal?"
// ─────────────────────────────────────────────────────────────────────────────

const Step2 = memo(({ state, dispatch }) => (
  <div>
    <h2 className="ob-step-title">What's your primary goal?</h2>
    <p className="ob-step-sub">We'll prioritise poses that match what matters most to you.</p>
    <div className="ob-goals-grid">
      {GOALS.map(g => {
        const isSelected = state.goal === g.value;
        const isDimmed   = state.goal && !isSelected;
        return (
          <button
            key={g.value}
            type="button"
            className={`ob-goal-card${isSelected ? ' ob-goal-selected' : ''}${isDimmed ? ' ob-goal-dim' : ''}`}
            onClick={() => dispatch({ type: 'SET', key: 'goal', value: g.value })}
            aria-pressed={isSelected}
          >
            <span className="ob-goal-icon">{g.icon}</span>
            <span className="ob-goal-label">{g.label}</span>
          </button>
        );
      })}
    </div>
  </div>
));

// ─────────────────────────────────────────────────────────────────────────────
//  Step 3 — "Any physical limitations?"
// ─────────────────────────────────────────────────────────────────────────────

const Step3 = memo(({ state, dispatch }) => (
  <div>
    <h2 className="ob-step-title">Any physical limitations?</h2>
    <p className="ob-step-sub">This helps us keep your practice safe. Completely optional.</p>
    <div className="ob-chips">
      {CONDITIONS.map(c => {
        const active = state.conditions.includes(c.value);
        return (
          <button
            key={c.value}
            type="button"
            className={`ob-chip${active ? ' ob-chip-active' : ''}`}
            onClick={() => dispatch({ type: 'TOGGLE_CONDITION', value: c.value })}
            aria-pressed={active}
          >
            {c.label}
          </button>
        );
      })}
    </div>
    <button
      type="button"
      className="ob-skip-link"
      onClick={() => dispatch({ type: 'SKIP_CONDITIONS' })}
    >
      Skip this step →
    </button>
  </div>
));

// ─────────────────────────────────────────────────────────────────────────────
//  Step 4 — "How much time can you give daily?"
// ─────────────────────────────────────────────────────────────────────────────

const Step4 = memo(({ state, dispatch }) => {
  const [labelVisible, setLabelVisible] = useState(true);
  const prevLabelRef = useRef(getTimeLabel(state.minutes));
  const [displayLabel, setDisplayLabel] = useState(getTimeLabel(state.minutes));

  const handleChange = useCallback(e => {
    const val = Number(e.target.value);
    const newLabel = getTimeLabel(val);

    if (newLabel !== prevLabelRef.current) {
      setLabelVisible(false);
      setTimeout(() => {
        setDisplayLabel(newLabel);
        prevLabelRef.current = newLabel;
        setLabelVisible(true);
      }, 260);
    }

    dispatch({ type: 'SET', key: 'minutes', value: val });
  }, [dispatch]);

  const min = 10, max = 60;
  const pct = ((state.minutes - min) / (max - min)) * 100;
  const trackStyle = {
    background: `linear-gradient(to right, #6b9e8c 0%, #6b9e8c ${pct}%, rgba(255,255,255,0.12) ${pct}%, rgba(255,255,255,0.12) 100%)`,
  };

  return (
    <div>
      <h2 className="ob-step-title">How much time can you give daily?</h2>
      <p className="ob-step-sub">We'll build sessions that fit your schedule perfectly.</p>

      <div className="ob-time-display">
        <span className="ob-time-value">{state.minutes}</span>
        <span className="ob-time-unit">minutes</span>
        <div className={`ob-time-label${labelVisible ? ' ob-fade-in' : ' ob-fade-out'}`}>
          {displayLabel}
        </div>
      </div>

      <div className="ob-slider-wrap">
        <input
          type="range"
          className="ob-slider"
          min={10} max={60} step={5}
          value={state.minutes}
          onChange={handleChange}
          style={trackStyle}
        />
        <div className="ob-slider-marks">
          {[10, 20, 30, 40, 50, 60].map(n => (
            <span key={n} className="ob-slider-mark">{n}</span>
          ))}
        </div>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
//  Step 5 — "Your personal map is being crafted..."
// ─────────────────────────────────────────────────────────────────────────────

const MESSAGES = [
  'Analysing your profile…',
  'Scoring all 25 poses…',
  'Building your journey map…',
];

const Step5 = memo(({ state, onSubmitProfile }) => {
  const [msgIndex, setMsgIndex]   = useState(0);
  const [msgVisible, setMsgVisible] = useState(true);
  const [bloomed, setBloomed]     = useState(false);
  const [done, setDone]           = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const run = async () => {
      await delay(400);

      for (let i = 0; i < MESSAGES.length; i++) {
        if (!mounted.current) return;
        setMsgIndex(i);
        setMsgVisible(true);
        await delay(1000);

        if (!mounted.current) return;
        setMsgVisible(false);
        await delay(300);
      }

      if (!mounted.current) return;

      // Call the API
      try {
        await onSubmitProfile(buildProfileData(state));
      } catch (err) {
        console.error('Profile submit error:', err);
      }

      if (!mounted.current) return;
      setBloomed(true);
      await delay(200);
      if (!mounted.current) return;
      setDone(true);
    };

    run();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="ob-reveal">
      <LotusIcon bloomed={bloomed} />

      {!done ? (
        <div className="ob-msg-wrap">
          {MESSAGES.map((m, i) => (
            <div
              key={m}
              className={`ob-msg${msgIndex === i && msgVisible ? ' ob-msg-visible' : ' ob-msg-hidden'}`}
            >
              {m}
            </div>
          ))}
        </div>
      ) : (
        <>
          <h3 className="ob-success-title">Your map is ready. Let's begin.</h3>
          <p className="ob-success-sub">Your personalised pose journey has been crafted.</p>
          <button
            type="button"
            className="ob-enter-btn"
            onClick={() => {
              // AuthContext / App.js will re-render via profile state change
            }}
          >
            Enter YogaBuddy ✦
          </button>
        </>
      )}
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────
//  Main Wizard Shell
// ─────────────────────────────────────────────────────────────────────────────

function isStepValid(step, state) {
  switch (step) {
    case 1: {
      const age = Number(state.age);
      const ageOk = state.age !== '' && Number.isInteger(age) && age >= 13 && age <= 100;
      const hOk = state.heightUnit === 'cm'
        ? state.heightCm !== '' && Number(state.heightCm) > 0
        : state.heightFt !== '' && Number(state.heightFt) > 0;
      const wOk = state.weightUnit === 'kg'
        ? state.weightKg !== '' && Number(state.weightKg) > 0
        : state.weightLbs !== '' && Number(state.weightLbs) > 0;
      return ageOk && hOk && wOk && !!state.gender && !!state.experience;
    }
    case 2: return !!state.goal;
    case 3: return true; // optional
    case 4: return true; // slider always has a value
    default: return false;
  }
}

const STEP_LABELS = ['Next', 'Next', 'Next', 'Continue', ''];

const OnboardingWizard = memo(({ onSubmitProfile }) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Track which animation class to apply to the incoming/outgoing step
  const [animating, setAnimating]   = useState(false);
  const [exitClass, setExitClass]   = useState('');
  const [enterClass, setEnterClass] = useState('');
  const [visibleStep, setVisibleStep] = useState(1);
  const [pendingStep, setPendingStep] = useState(null);
  const timerRef = useRef(null);

  const go = useCallback((dir) => {
    if (animating) return;
    setAnimating(true);

    const outCls = dir === 'forward' ? 'ob-step-exit-left'  : 'ob-step-exit-right';
    const inCls  = dir === 'forward' ? 'ob-step-enter-right' : 'ob-step-enter-left';
    setExitClass(outCls);

    const nextStep = dir === 'forward' ? state.step + 1 : state.step - 1;
    setPendingStep(nextStep);

    timerRef.current = setTimeout(() => {
      if (dir === 'forward') dispatch({ type: 'NEXT' });
      else                   dispatch({ type: 'BACK' });

      setExitClass('');
      setVisibleStep(nextStep);
      setEnterClass(inCls);

      setTimeout(() => {
        setEnterClass('');
        setAnimating(false);
        setPendingStep(null);
      }, 340);
    }, 320);
  }, [animating, state.step]);

  // Sync visibleStep on initial render
  useEffect(() => {
    setVisibleStep(state.step);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const valid = isStepValid(visibleStep, state);

  const renderStep = (stepNum) => {
    switch (stepNum) {
      case 1: return <Step1 state={state} dispatch={dispatch} />;
      case 2: return <Step2 state={state} dispatch={dispatch} />;
      case 3: return <Step3 state={state} dispatch={dispatch} />;
      case 4: return <Step4 state={state} dispatch={dispatch} />;
      case 5: return <Step5 state={state} onSubmitProfile={onSubmitProfile} />;
      default: return null;
    }
  };

  const showFooter = visibleStep < 5;

  return (
    <div className="ob-overlay" role="dialog" aria-modal="true"
      aria-label="Onboarding wizard">

      {/* Aurora orbs */}
      <div className="ob-orb ob-orb-1" aria-hidden="true" />
      <div className="ob-orb ob-orb-2" aria-hidden="true" />
      <div className="ob-orb ob-orb-3" aria-hidden="true" />

      <div className="ob-card">
        {/* Progress dots */}
        <div className="ob-progress" role="progressbar"
          aria-valuenow={visibleStep} aria-valuemin={1} aria-valuemax={5}>
          {[1,2,3,4,5].map(n => (
            <div
              key={n}
              className={`ob-dot${visibleStep === n ? ' active' : ''}${visibleStep > n ? ' done' : ''}`}
            />
          ))}
        </div>

        {/* Step viewport */}
        <div className="ob-viewport">
          {/* Outgoing step (during transition) */}
          {animating && pendingStep && (
            <div className={`ob-step ${exitClass}`} aria-hidden="true">
              {renderStep(visibleStep)}
            </div>
          )}

          {/* Current / incoming step */}
          <div className={`ob-step ${enterClass}`}>
            {renderStep(animating && pendingStep ? pendingStep : visibleStep)}
          </div>
        </div>

        {/* Footer */}
        {showFooter && (
          <div className="ob-footer">
            {visibleStep > 1 ? (
              <button
                type="button"
                className="ob-back-btn"
                onClick={() => go('back')}
                disabled={animating}
                aria-label="Go back"
              >
                ← Back
              </button>
            ) : (
              <div className="ob-back-spacer" />
            )}

            <button
              type="button"
              className="ob-next-btn"
              onClick={() => go('forward')}
              disabled={!valid || animating}
              aria-label={STEP_LABELS[visibleStep - 1]}
            >
              {STEP_LABELS[visibleStep - 1]}
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

export default OnboardingWizard;
