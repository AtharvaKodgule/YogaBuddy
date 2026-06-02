import React, { memo } from 'react';
import '../styles/ProgressAnalytics.css';

const IconFlame = () => (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="28" height="28" className="flame-icon">
        <path d="M12 22C12 22 19 16.5 19 10.5C19 6.5 15.5 2 12 2C12 2 14.5 6 14.5 9C14.5 12 12 13.5 12 13.5C12 13.5 9.5 11 9.5 8C9.5 5.5 10.5 3.5 10.5 3.5C7.5 5 5 8.5 5 12.5C5 18.5 12 22 12 22Z" fill="url(#flameGradient)"/>
        <defs>
            <linearGradient id="flameGradient" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
                <stop stopColor="#fca5a5" />
                <stop offset="1" stopColor="#ef4444" />
            </linearGradient>
        </defs>
    </svg>
);

const getIntensityColor = (intensity) => {
    switch (intensity) {
        case 4: return '#3a6b59'; // Deep Sage
        case 3: return '#6b9e8c'; // Brand Sage
        case 2: return '#8ebca9'; // Medium Sage
        case 1: return '#c5e1d4'; // Light Sage
        case 0:
        default: return 'rgba(255, 255, 255, 0.05)';
    }
};

const getIntensityText = (intensity) => {
    switch (intensity) {
        case 4: return 'Heavy practice';
        case 3: return 'Moderate practice';
        case 2: return 'Light practice';
        case 1: return 'Brief session';
        default: return 'No practice';
    }
};

const ProgressAnalytics = memo(({ weeklyHeatmap = [], poseCategoryStats = { beginner: 0, intermediate: 0, advanced: 0 }, streakHistory = { currentStreak: 0, longestStreak: 0 }, xpStats = { thisWeek: 0, lastWeek: 0 } }) => {
    // Fill heatmap up to 28 days if missing
    const heatmapData = [...weeklyHeatmap];
    while (heatmapData.length < 28) {
        heatmapData.push({ date: '', intensity: 0 });
    }

    // Pie chart calculations
    const totalMinutes = (poseCategoryStats.beginner || 0) + (poseCategoryStats.intermediate || 0) + (poseCategoryStats.advanced || 0);
    let begPct = 0, intPct = 0, advPct = 0;
    
    if (totalMinutes > 0) {
        begPct = ((poseCategoryStats.beginner || 0) / totalMinutes) * 100;
        intPct = ((poseCategoryStats.intermediate || 0) / totalMinutes) * 100;
        advPct = ((poseCategoryStats.advanced || 0) / totalMinutes) * 100;
    }

    // Conic Gradient string: Beginner (Green), Intermediate (Amber), Advanced (Red)
    const conicGradient = totalMinutes > 0 
        ? `conic-gradient(#7eab8e 0% ${begPct}%, #f59e0b ${begPct}% ${begPct + intPct}%, #ef4444 ${begPct + intPct}% 100%)`
        : 'conic-gradient(rgba(255,255,255,0.1) 0% 100%)';

    // XP Math
    let xpDiff = 0;
    if ((xpStats.lastWeek || 0) > 0) {
        xpDiff = (((xpStats.thisWeek || 0) - xpStats.lastWeek) / xpStats.lastWeek) * 100;
    } else if ((xpStats.thisWeek || 0) > 0) {
        xpDiff = 100;
    }
    const isPositiveXP = xpDiff >= 0;

    return (
        <div className="analytics-container">
            <h1 className="analytics-page-title">Progress Dashboard</h1>

            <div className="analytics-grid">
                
                {/* Top Full-Width Card: Heatmap */}
                <div className="analytics-card card-full" style={{ animationDelay: '0ms' }}>
                    <h2 className="card-title">Practice Consistency</h2>
                    
                    <div className="heatmap-container">
                        <div className="heatmap-grid">
                            {heatmapData.slice(0, 28).map((day, idx) => (
                                <div 
                                    key={idx} 
                                    className="heatmap-cell"
                                    style={{ backgroundColor: getIntensityColor(day.intensity) }}
                                >
                                    <div className="heatmap-tooltip">
                                        <strong>{day.date || 'No Date'}</strong>
                                        <span>{getIntensityText(day.intensity)}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="heatmap-legend">
                            <span>Less</span>
                            <div className="legend-blocks">
                                {[0, 1, 2, 3, 4].map(level => (
                                    <div key={level} className="legend-cell" style={{ backgroundColor: getIntensityColor(level) }} />
                                ))}
                            </div>
                            <span>More</span>
                        </div>
                    </div>
                </div>

                {/* Bottom Left Card: Focus Areas (Donut Chart) */}
                <div className="analytics-card" style={{ animationDelay: '100ms' }}>
                    <h2 className="card-title">Focus Areas</h2>
                    <div className="donut-chart-container">
                        <div className="donut-chart" style={{ background: conicGradient }}>
                            <div className="donut-hole">
                                <span className="donut-total">{totalMinutes}</span>
                                <span className="donut-label">Total Min</span>
                            </div>
                        </div>
                    </div>

                    <div className="chart-legend">
                        <div className="legend-item">
                            <div className="legend-color" style={{ backgroundColor: '#7eab8e' }}></div>
                            <span className="legend-text">Beginner</span>
                            <span className="legend-value">{poseCategoryStats.beginner || 0}m</span>
                        </div>
                        <div className="legend-item">
                            <div className="legend-color" style={{ backgroundColor: '#f59e0b' }}></div>
                            <span className="legend-text">Intermediate</span>
                            <span className="legend-value">{poseCategoryStats.intermediate || 0}m</span>
                        </div>
                        <div className="legend-item">
                            <div className="legend-color" style={{ backgroundColor: '#ef4444' }}></div>
                            <span className="legend-text">Advanced</span>
                            <span className="legend-value">{poseCategoryStats.advanced || 0}m</span>
                        </div>
                    </div>
                </div>

                {/* Bottom Right Card: Momentum & XP */}
                <div className="analytics-card" style={{ animationDelay: '200ms' }}>
                    <h2 className="card-title">Momentum</h2>
                    
                    <div className="momentum-stats">
                        <div className="streak-block primary">
                            <div className="streak-header">
                                <IconFlame />
                                <h3>Current Streak</h3>
                            </div>
                            <div className="streak-value">{streakHistory.currentStreak || 0} <span>days</span></div>
                        </div>

                        <div className="streak-block secondary">
                            <h3>Longest Streak</h3>
                            <div className="streak-value">{streakHistory.longestStreak || 0} <span>days</span></div>
                        </div>
                    </div>

                    <div className="xp-comparison">
                        <h3 className="xp-title">XP Earned</h3>
                        <div className="xp-row">
                            <div className="xp-current">
                                <span className="xp-val">{xpStats.thisWeek || 0}</span>
                                <span className="xp-label">This Week</span>
                            </div>
                            <div className={`xp-diff ${isPositiveXP ? 'positive' : 'negative'}`}>
                                <span className="diff-arrow">{isPositiveXP ? '↑' : '↓'}</span>
                                <span className="diff-val">{Math.abs(xpDiff).toFixed(0)}%</span>
                                <span className="diff-label">vs Last Week</span>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
});

export default ProgressAnalytics;
