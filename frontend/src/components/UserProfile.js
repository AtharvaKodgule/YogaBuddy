import React, { useReducer, useState, memo } from 'react';
import { usePushNotifications } from '../hooks/usePushNotifications';
import '../styles/UserProfile.css';
import '../styles/ToggleSwitch.css';

// Memoized Badges Grid
const BadgesGrid = memo(({ badges }) => {
    if (!badges || badges.length === 0) {
        return <div className="no-badges">Keep practicing to earn badges!</div>;
    }
    return (
        <div className="badges-grid">
            {badges.map((badge, idx) => (
                <div key={idx} className="badge-item">
                    <div className="badge-icon">
                        {badge.icon_key || '🏆'}
                    </div>
                    <div className="badge-tooltip">
                        <strong>{badge.name}</strong>
                        <p>{badge.description}</p>
                    </div>
                </div>
            ))}
        </div>
    );
});

// Reducer for form state
const formReducer = (state, action) => {
    switch (action.type) {
        case 'SET_FIELD':
            return { ...state, [action.field]: action.value };
        case 'TOGGLE_HEALTH_CONDITION':
            const conditions = state.health_conditions || [];
            if (conditions.includes(action.value)) {
                return { ...state, health_conditions: conditions.filter(c => c !== action.value) };
            } else {
                return { ...state, health_conditions: [...conditions, action.value] };
            }
        default:
            return state;
    }
};

const GOAL_OPTIONS = ["Flexibility", "Strength", "Stress Relief", "Weight Loss", "Balance"];
const HEALTH_OPTIONS = ["Lower back pain", "Knee issues", "Neck/Shoulder tension", "High blood pressure", "Pregnancy", "Recent surgery"];

const UserProfile = ({ userProfile, userStats, badges, onSaveProfile, onRecalculateMap }) => {
    const initialState = {
        height_cm: userProfile?.height_cm || '',
        weight_kg: userProfile?.weight_kg || '',
        age: userProfile?.age || '',
        gender: userProfile?.gender || 'Prefer not to say',
        fitness_level: userProfile?.fitness_level || 'Beginner',
        flexibility_level: userProfile?.flexibility_level || 1,
        experience_years: userProfile?.experience_years || 0,
        primary_goal: userProfile?.primary_goal || '',
        health_conditions: userProfile?.health_conditions || []
    };

    const [state, dispatch] = useReducer(formReducer, initialState);
    const [isSaving, setIsSaving] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    
    const pushNotificationState = usePushNotifications();

    // Check if form changed
    const hasChanges = JSON.stringify(state) !== JSON.stringify(initialState);

    const handleChange = (e) => {
        dispatch({ type: 'SET_FIELD', field: e.target.name, value: e.target.value });
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await onSaveProfile(state);
            await onRecalculateMap();
            setToastMessage('Profile saved and Journey Map updated.');
            setTimeout(() => setToastMessage(''), 3000);
        } catch (error) {
            console.error(error);
            setToastMessage('Error saving profile. Please try again.');
            setTimeout(() => setToastMessage(''), 3000);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="profile-page-container">
            {toastMessage && (
                <div className={`profile-toast ${toastMessage.includes('Error') ? 'error' : ''}`}>
                    {toastMessage}
                </div>
            )}
            
            <div className="profile-layout">
                {/* Left Column: Stats & Badges */}
                <div className="profile-sidebar">
                    <div className="profile-card stats-card">
                        <h3>Your Progress</h3>
                        <div className="stats-row">
                            <div className="stat-item">
                                <span className="stat-value">{userStats?.totalSessions || 0}</span>
                                <span className="stat-label">Sessions</span>
                            </div>
                            <div className="stat-item">
                                <span className="stat-value">{userStats?.totalTimeMinutes || 0}</span>
                                <span className="stat-label">Minutes</span>
                            </div>
                            <div className="stat-item">
                                <span className="stat-value">{userStats?.posesMastered || 0}</span>
                                <span className="stat-label">Mastered</span>
                            </div>
                        </div>
                    </div>

                    <div className="profile-card badges-card">
                        <h3>Earned Badges</h3>
                        <BadgesGrid badges={badges} />
                    </div>
                </div>

                {/* Right Column: Profile Form */}
                <div className="profile-card form-card">
                    <h2>Profile Settings</h2>
                    <div className="form-grid">
                        
                        <div className="form-group">
                            <label>Height (cm)</label>
                            <input type="number" name="height_cm" value={state.height_cm} onChange={handleChange} disabled={isSaving} />
                        </div>
                        <div className="form-group">
                            <label>Weight (kg)</label>
                            <input type="number" name="weight_kg" value={state.weight_kg} onChange={handleChange} disabled={isSaving} />
                        </div>
                        <div className="form-group">
                            <label>Age</label>
                            <input type="number" name="age" value={state.age} onChange={handleChange} disabled={isSaving} />
                        </div>
                        
                        <div className="form-group full-width">
                            <label>Fitness Level</label>
                            <select name="fitness_level" value={state.fitness_level} onChange={handleChange} disabled={isSaving}>
                                <option value="Beginner">Beginner</option>
                                <option value="Intermediate">Intermediate</option>
                                <option value="Advanced">Advanced</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Flexibility Level (1-5)</label>
                            <input 
                                type="range" 
                                min="1" max="5" 
                                name="flexibility_level" 
                                value={state.flexibility_level} 
                                onChange={handleChange} 
                                disabled={isSaving} 
                            />
                            <div className="range-labels">
                                <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Experience (Years)</label>
                            <input type="number" name="experience_years" value={state.experience_years} onChange={handleChange} disabled={isSaving} />
                        </div>

                        <div className="form-group full-width">
                            <label>Primary Goal</label>
                            <div className="pill-group">
                                {GOAL_OPTIONS.map(goal => (
                                    <button 
                                        key={goal}
                                        type="button"
                                        className={`pill-btn ${state.primary_goal === goal ? 'active' : ''}`}
                                        onClick={() => dispatch({ type: 'SET_FIELD', field: 'primary_goal', value: goal })}
                                        disabled={isSaving}
                                    >
                                        {goal}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="form-group full-width">
                            <label>Health Flags</label>
                            <div className="chip-group">
                                {HEALTH_OPTIONS.map(condition => {
                                    const isSelected = (state.health_conditions || []).includes(condition);
                                    return (
                                        <button 
                                            key={condition}
                                            type="button"
                                            className={`chip-btn ${isSelected ? 'active' : ''}`}
                                            onClick={() => dispatch({ type: 'TOGGLE_HEALTH_CONDITION', value: condition })}
                                            disabled={isSaving}
                                        >
                                            {isSelected ? '✓ ' : '+ '}{condition}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="form-group full-width" style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                        <label>Streak Reminders</label>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Receive daily push notifications to maintain your yoga streak.</span>
                            
                            <div className="toggle-switch-container">
                                {pushNotificationState.isSupported ? (
                                    <button 
                                        type="button"
                                        className={`toggle-switch ${pushNotificationState.permission === 'granted' ? 'active' : ''}`}
                                        disabled={pushNotificationState.permission === 'denied' || isSaving}
                                        onClick={() => {
                                            if (pushNotificationState.permission === 'default') {
                                                pushNotificationState.requestPermission();
                                            }
                                        }}
                                    >
                                        <div className="toggle-knob"></div>
                                    </button>
                                ) : (
                                    <button type="button" className="toggle-switch disabled" disabled title="Push notifications are not supported on this device.">
                                        <div className="toggle-knob"></div>
                                    </button>
                                )}
                            </div>
                        </div>
                        {pushNotificationState.permission === 'denied' && (
                            <p style={{ color: '#ef4444', fontSize: '0.8rem', marginTop: '8px' }}>
                                Notifications blocked. Please enable them in your browser settings.
                            </p>
                        )}
                    </div>


                    <div className="form-actions">
                        <button 
                            className="save-btn" 
                            disabled={!hasChanges || isSaving}
                            onClick={handleSave}
                        >
                            {isSaving ? (
                                <span className="spinner"></span>
                            ) : (
                                'Save Changes & Update Map'
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UserProfile;
