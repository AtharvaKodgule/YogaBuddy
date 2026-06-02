-- ============================================================
-- YogaBuddy — Seed Data
-- Run AFTER schema.sql:  mysql -u root -p yogabuddy < seed.sql
-- ============================================================

USE yogabuddy;

-- ============================================================
-- 25 Poses
-- ============================================================
INSERT INTO poses (pose_id, sanskrit, english, description, difficulty, benefit_tags, contraindications, avg_duration_seconds) VALUES

('anantasana',            'Anantasana',             'Side Reclining Leg Lift',
 'Lying on one side, balance on one arm while lifting the opposite leg skyward. Challenges oblique strength and hip flexibility.',
 'Intermediate', '["balance","flexibility","strength"]', '["hip_issues"]', 60),

('ardha-uttanasana',      'Ardha Uttanasana',       'Half Forward Bend',
 'Stand and fold halfway with a flat back, spine parallel to the floor. Activates the posterior chain and lengthens the spine.',
 'Beginner', '["flexibility","strength"]', '[]', 30),

('bhujangasana',          'Bhujangasana',           'Cobra Pose',
 'Lying prone, press through the hands to lift the chest while keeping the pelvis grounded. Opens the heart and stretches the abdomen.',
 'Beginner', '["strength","flexibility","stress_relief"]', '["lower_back_pain","wrist_pain","pregnancy"]', 30),

('chakravakasana',        'Chakravakasana',         'Cat-Cow Pose',
 'On all fours, alternate between arching and rounding the spine in sync with the breath. Releases spinal tension and improves mobility.',
 'Beginner', '["stress_relief","flexibility"]', '[]', 60),

('dandasana',             'Dandasana',              'Staff Pose',
 'Seated upright with legs fully extended, hands pressing into the floor beside the hips. The seated equivalent of Tadasana.',
 'Beginner', '["strength","balance"]', '[]', 30),

('makarasana',            'Makarasana',             'Crocodile Pose',
 'Lie on the belly with forehead resting on crossed forearms. A deep restorative pose that allows the spine to fully decompress.',
 'Beginner', '["stress_relief","flexibility"]', '[]', 120),

('sukhasana',             'Sukhasana',              'Easy Pose',
 'Comfortable cross-legged seated posture with the spine tall and hands resting on the knees. The foundation for breathwork and meditation.',
 'Beginner', '["stress_relief","balance"]', '[]', 300),

('urdhva-mukha-svanasana','Urdhva Mukha Svanasana', 'Upward-Facing Dog',
 'From prone, straighten the arms to lift the chest and thighs off the floor. A powerful backbend that energises the entire front body.',
 'Intermediate', '["strength","flexibility"]', '["lower_back_pain","wrist_pain","pregnancy"]', 20),

('utkatasana',            'Utkatasana',             'Chair Pose',
 'Stand and sink into a powerful squat while raising the arms overhead. Builds leg and core strength with cardiovascular demand.',
 'Beginner', '["strength","weight_loss","balance"]', '["knee_issues"]', 30),

('uttana-shishosana',     'Uttana Shishosana',      'Puppy Pose',
 'A hybrid of Downward Dog and Child''s Pose — walk the hands forward, keep the hips high, and melt the chest toward the floor.',
 'Beginner', '["stress_relief","flexibility"]', '["knee_issues"]', 60),

('utthita-trikonasana',   'Utthita Trikonasana',    'Extended Triangle Pose',
 'Wide-legged stance, one arm extending down to the shin, the other skyward. Stretches the hamstrings and lateral chain while improving balance.',
 'Intermediate', '["flexibility","balance","strength"]', '["lower_back_pain"]', 30),

('vajrasana',             'Vajrasana',              'Thunderbolt Pose',
 'Kneeling with the buttocks resting on the heels, spine perfectly erect. Aids digestion and calms the nervous system.',
 'Beginner', '["stress_relief","balance"]', '["knee_issues"]', 300),

('virbhadrasana',         'Virabhadrasana II',      'Warrior II',
 'Wide stance with the front knee bent to 90°, arms extended parallel to the floor, gaze over the front fingertips. Builds stamina and focus.',
 'Beginner', '["strength","balance","weight_loss"]', '[]', 30),

('vrischikasana',         'Vrischikasana',          'Scorpion Pose',
 'A forearm balance with the spine arched deeply and feet moving toward the crown of the head. One of yoga''s most demanding inversions.',
 'Advanced', '["strength","balance"]', '["hypertension","lower_back_pain","pregnancy","wrist_pain"]', 15),

('malasana',              'Malasana',               'Garland Pose',
 'A deep squat with feet wide and elbows pressing the knees open, hands in prayer. Opens the hips and groins while strengthening the ankles.',
 'Beginner', '["flexibility","weight_loss","strength"]', '["knee_issues"]', 60),

('phalakasana',           'Phalakasana',            'Plank Pose',
 'A straight horizontal line from head to heels, supported on straight arms. The benchmark pose for full-body isometric strength.',
 'Beginner', '["strength","weight_loss"]', '["wrist_pain"]', 30),

('navasana',              'Navasana',               'Boat Pose',
 'Balance on the sit bones with legs and torso lifted to form a V-shape. An intense core and hip-flexor strengthener.',
 'Intermediate', '["strength","weight_loss","balance"]', '["lower_back_pain"]', 30),

('adho-mukha-svanasana',  'Adho Mukha Svanasana',   'Downward-Facing Dog',
 'An inverted V-shape with hands and feet pressing into the floor. Lengthens the hamstrings, calves, and spine simultaneously.',
 'Beginner', '["strength","flexibility","stress_relief"]', '["wrist_pain","hypertension"]', 30),

('vriksasana',            'Vriksasana',             'Tree Pose',
 'Balance on one foot with the other pressed into the inner thigh, arms branching overhead. The classic test of single-leg stability.',
 'Intermediate', '["balance","strength","stress_relief"]', '[]', 30),

('utkata-konasana',       'Utkata Konasana',        'Goddess Pose',
 'A wide squat with knees bent to 90° and elbows bent in cactus arms. Tones the inner thighs and opens the hips and chest.',
 'Intermediate', '["strength","weight_loss","flexibility"]', '["knee_issues"]', 30),

('setu-bandhasana',       'Setu Bandhasana',        'Bridge Pose',
 'Lying supine, press through the feet to lift the hips toward the ceiling. Strengthens the glutes and posterior chain while opening the chest.',
 'Beginner', '["strength","flexibility","stress_relief"]', '["lower_back_pain"]', 30),

('paschimottanasana',     'Paschimottanasana',      'Seated Forward Bend',
 'Sitting with legs straight, fold forward to reach the feet. A deep hamstring and lower-back stretch that also calms the mind.',
 'Beginner', '["flexibility","stress_relief"]', '["lower_back_pain"]', 60),

('ustrasana',             'Ustrasana',              'Camel Pose',
 'Kneeling, arch the spine and reach back to the heels. Opens the entire front body from the thighs through the throat.',
 'Intermediate', '["flexibility","strength"]', '["lower_back_pain","hypertension"]', 30),

('anjaneyasana',          'Anjaneyasana',           'Low Lunge',
 'A kneeling lunge with the back knee down and arms sweeping overhead. Stretches the hip flexors while building lower-body strength.',
 'Beginner', '["flexibility","strength","balance"]', '["knee_issues"]', 30),

('ardha-chandrasana',     'Ardha Chandrasana',      'Half Moon Pose',
 'Balance on one leg with the torso parallel to the floor, lifted leg horizontal, and one hand lightly touching the ground. Tests balance, strength, and spatial awareness simultaneously.',
 'Advanced', '["balance","strength","flexibility"]', '["lower_back_pain"]', 20);


-- ============================================================
-- 10 Badges
-- ============================================================
INSERT INTO badges (badge_id, name, description, icon_key, trigger_type, trigger_value, xp_reward) VALUES

('first_warrior',
 'First Warrior',
 'Completed your very first yoga session. Every master was once a beginner.',
 'warrior', 'special', 'sessions_1', 25),

('streak_3',
 '3-Day Streak',
 'Practiced three days in a row. Consistency is the real superpower.',
 'fire_small', 'streak', '3', 50),

('streak_7',
 'Week Warrior',
 'Seven consecutive days of practice. You have built a real habit.',
 'fire', 'streak', '7', 100),

('beginner_complete',
 'Beginner Master',
 'Achieved at least one mastery point in every Beginner pose. The foundation is solid.',
 'star', 'category_complete', 'beginner', 150),

('first_intermediate',
 'Rising Yogi',
 'Reached mastery level 1 in your first Intermediate pose. The path deepens.',
 'lightning', 'special', 'intermediate_first', 75),

('level_2',
 'Level 2 Reached',
 'Your XP crossed the threshold for Level 2. Keep climbing.',
 'lotus', 'level_up', '2', 50),

('first_sequence',
 'Choreographer',
 'Created your first custom pose sequence. Your practice, your flow.',
 'flow', 'special', 'first_sequence', 50),

('daily_challenger',
 'Daily Challenger',
 'Completed your first daily challenge pose with bonus XP.',
 'sun', 'special', 'daily_challenge_first', 30),

('session_10',
 'Dedicated Practitioner',
 'Logged 10 total sessions. Dedication is a practice in itself.',
 'medal', 'special', 'sessions_10', 100),

('scorpion_master',
 'Scorpion King',
 'Reached full mastery of Vrischikasana — one of yoga''s most demanding peaks.',
 'scorpion', 'pose_mastered', 'vrischikasana', 200);


-- ============================================================
-- Daily Challenges — next 7 days from 2026-06-01
-- ============================================================
INSERT INTO daily_challenges (challenge_date, pose_id, xp_multiplier) VALUES
('2026-06-01', 'virbhadrasana',        2.0),
('2026-06-02', 'adho-mukha-svanasana', 2.0),
('2026-06-03', 'vriksasana',           2.5),
('2026-06-04', 'navasana',             2.0),
('2026-06-05', 'utkatasana',           2.0),
('2026-06-06', 'setu-bandhasana',      2.5),
('2026-06-07', 'ardha-chandrasana',    3.0);
