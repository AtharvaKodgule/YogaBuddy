"""
angle_pose_evaluator.py
-----------------------
Config-driven, angle-based yoga pose evaluator.

Each pose is described entirely by a POSE_CONFIGS entry.
New poses can be added by appending a new key — the evaluation
engine below requires no modification.

Imported by Run_Hybrid_Engine.py:
    from angle_pose_evaluator import generate_angle_feedback
"""

import math
from typing import List, Tuple

# ---------------------------------------------------------------------------
# MediaPipe landmark indices
# ---------------------------------------------------------------------------
NOSE           =  0
LEFT_SHOULDER  = 11
RIGHT_SHOULDER = 12
LEFT_ELBOW     = 13
RIGHT_ELBOW    = 14
LEFT_WRIST     = 15
RIGHT_WRIST    = 16
LEFT_HIP       = 23
RIGHT_HIP      = 24
LEFT_KNEE      = 25
RIGHT_KNEE     = 26
LEFT_ANKLE     = 27
RIGHT_ANKLE    = 28


# ---------------------------------------------------------------------------
# Low-level geometry helpers
# ---------------------------------------------------------------------------

def _lm(landmarks, idx):
    """Return the raw landmark object at idx, enforcing visibility."""
    lm = landmarks[idx]
    # MediaPipe confidence score check. 0.5 means 50% sure it's visible.
    if hasattr(lm, 'visibility') and lm.visibility < 0.5:
        raise ValueError(f"Landmark {idx} is hidden")
    return lm


def _xy(landmarks, idx) -> Tuple[float, float]:
    """Return (x, y) normalised coordinates for landmark idx."""
    lm = landmarks[idx]
    return (lm.x, lm.y)


def calculate_angle(a: Tuple[float, float],
                    b: Tuple[float, float],
                    c: Tuple[float, float]) -> float:
    """
    Angle in degrees (0-180) at vertex b formed by rays a->b and c->b.
    """
    v1x, v1y = a[0] - b[0], a[1] - b[1]
    v2x, v2y = c[0] - b[0], c[1] - b[1]
    n1 = math.hypot(v1x, v1y)
    n2 = math.hypot(v2x, v2y)
    if n1 < 1e-6 or n2 < 1e-6:
        return 0.0
    cosang = max(-1.0, min(1.0, (v1x * v2x + v1y * v2y) / (n1 * n2)))
    ang    = math.degrees(math.acos(cosang))
    return 360.0 - ang if ang > 180 else ang


# ---------------------------------------------------------------------------
# Spatial proportion check
# ---------------------------------------------------------------------------

def is_horizontal(nose, ankle) -> bool:
    """
    Returns True ONLY if the head and feet are on the same horizontal plane.
    MediaPipe Y-axis goes from 0.0 (top) to 1.0 (bottom).
    Standing: Nose ~ 0.1, Ankle ~ 0.9 (y_diff ~ 0.8)
    Plank: Nose ~ 0.7, Ankle ~ 0.7 (y_diff ~ 0.0)
    """
    y_diff = abs(nose.y - ankle.y)
    
    # If the vertical distance between head and feet is small, they are on the floor.
    return y_diff < 0.35


# ---------------------------------------------------------------------------
# POSE_CONFIGS — declarative pose descriptions
# ---------------------------------------------------------------------------
#
# Schema per entry
# ----------------
#   display_name    str          Human-readable name (informational)
#   camera_hint     str          Camera positioning advice always shown to user
#
#   spatial_check   dict | None  Orientation guard — runs BEFORE any angles
#       a_idx         int          Landmark index A
#       b_idx         int          Landmark index B
#       fail_message  str          Feedback if is_horizontal(A,B) is False
#                                  (evaluation returns early on failure)
#
#   requirements    list[dict]   Angle checks evaluated in order
#       angle_points  tuple(int, int, int)
#                                  (point_a_idx, vertex_idx, point_c_idx)
#       target        float         Ideal angle in degrees
#       tolerance     float         +/- acceptable deviation
#       message_fail  str
#       message_ok    str
#
#   success_message str          Shown only when ALL requirements pass
#
POSE_CONFIGS: dict = {

    # -----------------------------------------------------------------------
    # Phalakasana  (Plank Pose)  |  Camera: side view
    # -----------------------------------------------------------------------
    'phalakasana': {
        'display_name': 'Plank Pose',
        'camera_hint':  'Get sideways to the camera (side view).',

        # Orientation guard: NOSE (0) -> LEFT_ANKLE (27) must be level.
        # Blocks false positives when user is standing upright.
        'spatial_check': {
            'a_idx':        NOSE,            # 0
            'b_idx':        LEFT_ANKLE,      # 27
            'fail_message': 'Get down on the floor. Your head and feet must be on the same level.',
        },

        # Angle checks (only evaluated after spatial check passes)
        'requirements': [
            {
                # Arm straightness: shoulder - elbow - wrist ~ 170 deg
                'angle_points': (LEFT_SHOULDER, LEFT_ELBOW, LEFT_WRIST),
                'target':    170,
                'tolerance':  25,
                'message_fail': 'Straighten your arms — push up firmly through your palms.',
                'message_ok':   'Arms straight',
            },
            {
                # Full-body line: shoulder - hip - ankle ~ 180 deg
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_ANKLE),
                'target':    180,
                'tolerance':  25,
                'message_fail': "Keep a straight line from shoulders to ankles — don't let your hips sag or pike up.",
                'message_ok':   'Body aligned',
            },
            {
                # Leg straightness: hip - knee - ankle ~ 180 deg
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    180,
                'tolerance':  25,
                'message_fail': 'Straighten your legs — lock your knees and engage your quads.',
                'message_ok':   'Legs straight',
            },
        ],

        'success_message': 'Perfect Plank! Strong and aligned — keep breathing!',
    },

    # -----------------------------------------------------------------------
    # Navasana (Boat Pose) | Camera: side view
    # -----------------------------------------------------------------------
    'navasana': {
        'display_name': 'Boat Pose',
        'camera_hint':  'Sit sideways to the camera. Balance on your sitting bones.',
        
        # No spatial_check needed. The strict 60-degree hip fold 
        # is enough to prevent standing false positives.

        'requirements': [
            {
                # Core V-Shape: shoulder - hip - knee ~ 60 deg
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE),
                'target':    60,
                'tolerance':  25, # Accepts 35 to 85 degrees (easier to hold)
                'message_fail': 'Lean back slightly and lift your legs to form a tight V-shape.',
                'message_ok':   'Core engaged',
            },
            {
                # Leg straightness: hip - knee - ankle
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    180,
                'tolerance':  40, # Accepts down to 140 degrees (allows for tight hamstrings/slight knee bend)
                'message_fail': 'Try to straighten your legs as much as you can.',
                'message_ok':   'Legs extended',
            },
            {
                # Spine alignment: EAR - shoulder - hip
                # Using Ear (7) instead of Nose (0) so looking at the screen doesn't break the pose.
                'angle_points': (7, LEFT_SHOULDER, LEFT_HIP), 
                'target':    170, # Slightly angled to account for natural neck curvature
                'tolerance':  35, # Generous tolerance so you can look at your monitor
                'message_fail': 'Lift your chest and avoid slouching your lower back.',
                'message_ok':   'Spine aligned',
            }
        ],

        'success_message': 'Beautiful Boat Pose! Keep your core tight and breathe steadily!',
    },

    # -----------------------------------------------------------------------
    # Adho Mukha Svanasana (Downward-Facing Dog) | Camera: side view
    # -----------------------------------------------------------------------
    'adho_mukha_svanasana': {
        'display_name': 'Downward-Facing Dog',
        'camera_hint':  'Get sideways to the camera. Plant your hands and feet on the mat.',

        'requirements': [
            {
                # Inverted V at the hips: shoulder - hip - knee
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE),
                'target':    90,
                'tolerance':  45, # Accepts anywhere from 45 to 135 degrees
                'message_fail': 'Push your hips up and back to form an inverted V-shape.',
                'message_ok':   'Hips lifted high',
            },
            {
                # Shoulder alignment: wrist - shoulder - hip
                # This prevents "planking" by ensuring arms are in line with the spine
                'angle_points': (LEFT_WRIST, LEFT_SHOULDER, LEFT_HIP),
                'target':    170, # Accepts down to 135 degrees for stiff shoulders
                'tolerance':  35,
                'message_fail': 'Press the floor away and melt your chest toward your thighs.',
                'message_ok':   'Shoulders aligned',
            },
            {
                # Arm straightness: wrist - elbow - shoulder
                'angle_points': (LEFT_WRIST, LEFT_ELBOW, LEFT_SHOULDER),
                'target':    180,
                'tolerance':  25,
                'message_fail': 'Straighten your arms completely.',
                'message_ok':   'Arms straight',
            },
            {
                # Leg straightness: hip - knee - ankle
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    180,
                'tolerance':  50, # Accepts down to 130 degrees for healthy knee bend
                'message_fail': 'Try to straighten your legs, reaching your heels toward the floor.',
                'message_ok':   'Legs extended',
            }
        ],

        'success_message': 'Excellent Downward Dog! Feel the stretch and breathe deeply.',
    },

    # -----------------------------------------------------------------------
    # Vriksasana (Tree Pose - Balancing on Left Leg) | Camera: front view
    # -----------------------------------------------------------------------
    'vriksasana_left': {
        'display_name': 'Tree Pose (Left Leg)',
        'camera_hint':  'Face the camera directly. Stand on your left leg and lift your right foot.',

        'requirements': [
            {
                # Standing Leg (Left): Must be straight to support weight
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    180,
                'tolerance':  25, # Accepts down to 155 degrees to prevent hyper-extension
                'message_fail': 'Straighten your standing leg and root your foot firmly into the floor.',
                'message_ok':   'Standing leg strong',
            },
            {
                # Bent Leg (Right): Sharp acute angle
                'angle_points': (RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE),
                'target':    45,
                'tolerance':  40, # Wide tolerance (5 to 85 degrees) accepts foot on ankle, calf, or thigh
                'message_fail': 'Bend your right knee and place your foot on your left inner leg (avoid the knee joint).',
                'message_ok':   'Leg lifted and opened',
            },
            {
                # Upright Posture: Shoulder to Hip to Ankle on the standing side
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_ANKLE),
                'target':    180,
                'tolerance':  20, 
                'message_fail': 'Stand perfectly tall. Do not lean your torso to the side.',
                'message_ok':   'Posture upright and balanced',
            }
        ],

        'success_message': 'Beautiful Tree Pose! Fix your gaze on a single point and hold steady.',
    },

    # -----------------------------------------------------------------------
    # Utkata Konasana (Goddess Pose) | Camera: front view
    # -----------------------------------------------------------------------
    'utkata_konasana': {
        'display_name': 'Goddess Pose',
        'camera_hint':  'Face the camera directly. Step your feet wide and bend your knees and elbows.',

        'requirements': [
            {
                # Left Knee Deep Squat
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    100, # A perfect parallel squat is 90, 100 is slightly easier
                'tolerance':  35, # Accepts 65 to 135 degrees
                'message_fail': 'Sink your hips deeper into the squat on your left side.',
                'message_ok':   'Left leg strong',
            },
            {
                # Right Knee Deep Squat
                'angle_points': (RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE),
                'target':    100,
                'tolerance':  35, 
                'message_fail': 'Sink your hips deeper into the squat on your right side.',
                'message_ok':   'Right leg strong',
            },
            {
                # Left "Cactus" Arm
                'angle_points': (LEFT_SHOULDER, LEFT_ELBOW, LEFT_WRIST),
                'target':    90,
                'tolerance':  30, # Accepts 60 to 120 degrees
                'message_fail': 'Bend your left elbow to 90 degrees, fingers pointing up.',
                'message_ok':   'Left arm aligned',
            },
            {
                # Right "Cactus" Arm
                'angle_points': (RIGHT_SHOULDER, RIGHT_ELBOW, RIGHT_WRIST),
                'target':    90,
                'tolerance':  30, 
                'message_fail': 'Bend your right elbow to 90 degrees, fingers pointing up.',
                'message_ok':   'Right arm aligned',
            }
        ],

        'success_message': 'Powerful Goddess Pose! Keep your chest lifted and hold the squat.',
    },

    # -----------------------------------------------------------------------
    # Setu Bandhasana (Bridge Pose) | Camera: side view
    # -----------------------------------------------------------------------
    'setu_bandhasana': {
        'display_name': 'Bridge Pose',
        'camera_hint':  'Lie on your back, sideways to the camera. Plant your feet flat and lift your hips.',

        'requirements': [
            {
                # Hip Extension (lifting hips to the ceiling)
                # Shoulder - Hip - Knee should form a straight line
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE),
                'target':    180,
                'tolerance':  30, # Accepts down to 150 degrees (allows for tight hip flexors)
                'message_fail': 'Press into your heels and lift your hips higher toward the ceiling.',
                'message_ok':   'Hips fully extended',
            },
            {
                # Knee Bend
                # Hip - Knee - Ankle should be a strong right angle
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    90,
                'tolerance':  30, # Accepts 60 to 120 degrees depending on foot placement
                'message_fail': 'Walk your feet closer to your glutes so they are stacked under your knees.',
                'message_ok':   'Knees aligned over ankles',
            }
        ],

        'success_message': 'Great Bridge Pose! Squeeze your glutes and keep your neck relaxed.',
    },

    # -----------------------------------------------------------------------
    # Paschimottanasana (Seated Forward Bend) | Camera: side view
    # -----------------------------------------------------------------------
    'paschimottanasana': {
        'display_name': 'Seated Forward Bend',
        'camera_hint':  'Sit sideways to the camera with your legs extended straight in front of you.',

        'requirements': [
            {
                # Leg straightness: hip - knee - ankle
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    180,
                'tolerance':  30, # Accepts down to 150 degrees for tight hamstrings
                'message_fail': 'Press the backs of your knees toward the floor to straighten your legs.',
                'message_ok':   'Legs extended',
            },
            {
                # Hip Hinge (Torso folding over legs): shoulder - hip - knee
                # Sitting straight is ~90 degrees. Folding flat is ~0 degrees.
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE),
                'target':    40,
                'tolerance':  40, # Accepts 0 to 80 degrees (must lean forward past 80)
                'message_fail': 'Hinge at your hips and fold your torso forward over your legs.',
                'message_ok':   'Deep forward fold',
            }
        ],

        'success_message': 'Excellent fold! Keep your neck relaxed and breathe into your lower back.',
    },

    # -----------------------------------------------------------------------
    # Ustrasana (Camel Pose) | Camera: side view
    # -----------------------------------------------------------------------
    'ustrasana': {
        'display_name': 'Camel Pose',
        'camera_hint':  'Kneel sideways to the camera. You can place your hands on your lower back or reach for your heels.',

        'requirements': [
            {
                # Kneeling base: hip - knee - ankle
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    90,
                'tolerance':  35, # Accepts 55 to 125 degrees (allows for pointed or flexed feet)
                'message_fail': 'Rest your shins on the floor so your knees are bent at a right angle.',
                'message_ok':   'Kneeling base solid',
            },
            {
                # Backbend: shoulder - hip - knee
                # Straight upright is 180. Leaning back drops the angle.
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE),
                'target':    135,
                'tolerance':  35, # Accepts 100 to 170 degrees
                'message_fail': 'Push your hips forward over your knees and lean your chest back.',
                'message_ok':   'Spine arched',
            }
        ],

        'success_message': 'Beautiful Camel Pose! Keep your chest lifted toward the ceiling and breathe.',
    },

    # -----------------------------------------------------------------------
    # Anjaneyasana (Low Lunge - Left Leg) | Camera: side view
    # -----------------------------------------------------------------------
    'anjaneyasana_left': {
        'display_name': 'Low Lunge (Left Leg Forward)',
        'camera_hint':  'Get sideways to the camera. Step your left foot forward and drop your right knee to the mat.',

        'requirements': [
            {
                # Front Knee Bend: hip - knee - ankle
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    90,
                'tolerance':  30, # Accepts 60 to 120 degrees 
                'message_fail': 'Bend your front knee so it is stacked directly over your ankle.',
                'message_ok':   'Front knee aligned',
            },
            {
                # Upright Torso separation from thigh: shoulder - hip - knee
                # Upright torso + horizontal thigh = ~100 degrees
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE),
                'target':    100,
                'tolerance':  35, # Accepts 65 to 135 degrees. Fails if chest drops below 65.
                'message_fail': 'Lift your chest up and away from your front thigh.',
                'message_ok':   'Chest lifted',
            },
            {
                # Arms reaching up: elbow - shoulder - hip
                'angle_points': (LEFT_ELBOW, LEFT_SHOULDER, LEFT_HIP),
                'target':    170,
                'tolerance':  35, 
                'message_fail': 'Reach your arms up straight toward the ceiling.',
                'message_ok':   'Arms extended',
            }
        ],

        'success_message': 'Strong Low Lunge! Sink your hips slightly forward and hold.',
    },

    # -----------------------------------------------------------------------
    # Ardha Chandrasana (Half Moon Pose - Right Leg) | Camera: front view
    # -----------------------------------------------------------------------
    'ardha_chandrasana_right': {
        'display_name': 'Half Moon Pose (Right Leg)',
        'camera_hint':  'Face the camera. Stand on your right leg, lean your torso to the right, and lift your left leg.',

        'requirements': [
            {
                # Standing Leg (Right): Straight and strong
                'angle_points': (RIGHT_HIP, RIGHT_KNEE, RIGHT_ANKLE),
                'target':    180,
                'tolerance':  30, 
                'message_fail': 'Straighten your standing right leg to support your weight.',
                'message_ok':   'Standing leg strong',
            },
            {
                # Torso Hinge (90-degree T-shape relative to the standing leg)
                'angle_points': (RIGHT_SHOULDER, RIGHT_HIP, RIGHT_KNEE),
                'target':    90,
                'tolerance':  40, # Accepts 50 to 130 degrees for beginners
                'message_fail': 'Lower your torso until it is parallel to the floor.',
                'message_ok':   'Torso hinged correctly',
            },
            {
                # Full Body Line (Head to Lifted Heel)
                'angle_points': (LEFT_SHOULDER, LEFT_HIP, LEFT_KNEE),
                'target':    180,
                'tolerance':  45, # Accepts down to 135 to hover the back leg lower
                'message_fail': 'Lift your left leg higher so it is in a straight line with your spine.',
                'message_ok':   'Body aligned horizontally',
            },
            {
                # Lifted Leg (Left): Straight extended out
                'angle_points': (LEFT_HIP, LEFT_KNEE, LEFT_ANKLE),
                'target':    180,
                'tolerance':  35, 
                'message_fail': 'Straighten your lifted left leg and flex your foot.',
                'message_ok':   'Lifted leg engaged',
            }
        ],

        'success_message': 'Perfect Half Moon! Keep your core engaged and your gaze steady.',
    },

}


# ---------------------------------------------------------------------------
# Core evaluation engine
# ---------------------------------------------------------------------------

def generate_angle_feedback(landmarks,
                             pose_name: str) -> List[Tuple[str, bool]]:
    """
    Evaluate landmarks against the POSE_CONFIGS entry for pose_name.

    Parameters
    ----------
    landmarks : sequence
        MediaPipe pose_landmarks.landmark list.  Each element must have
        .x, .y, .z float attributes.
    pose_name : str
        Key matching an entry in POSE_CONFIGS (e.g. 'phalakasana').

    Returns
    -------
    list of (message: str, is_satisfied: bool)
        Always non-empty.
    """
    p  = (pose_name or "").strip().lower()
    fb: List[Tuple[str, bool]] = []

    # Step 1 — Universal framing hint (always first)
    fb.append(("Stand so your full body (head to feet) is visible in the frame.", True))

    config = POSE_CONFIGS.get(p)
    if config is None:
        fb.append(("This pose is evaluated by the AI model.", True))
        return _dedup(fb)

    # Step 2 — Camera hint (inserted at index 1, just after framing hint)
    fb.insert(1, (config.get('camera_hint', 'Position yourself as needed.'), True))

    # ------------------------------------------------------------------
    # Step 3 — Spatial check (MUST pass before any angle is evaluated)
    # ------------------------------------------------------------------
    spatial = config.get('spatial_check')
    if spatial:
        try:
            lm_a = _lm(landmarks, spatial['a_idx'])
            lm_b = _lm(landmarks, spatial['b_idx'])
            if not is_horizontal(lm_a, lm_b):
                fb.append((spatial['fail_message'], False))
                # Early return — angle checks are meaningless if body is vertical
                return _dedup(fb)
        except ValueError:
            # Catches the visibility error from _lm()
            fb.append(("Step completely into the frame. Full body must be visible.", False))
            return _dedup(fb)

    # ------------------------------------------------------------------
    # Step 4 — Angle requirements
    # ------------------------------------------------------------------
    all_ok = True
    for req in config.get('requirements', []):
        ai, bi, ci = req['angle_points']
        try:
            ang = calculate_angle(
                _xy(landmarks, ai),
                _xy(landmarks, bi),
                _xy(landmarks, ci),
            )
            ok = abs(ang - req['target']) <= req['tolerance']
        except Exception:
            ok = False

        fb.append((req['message_ok'] if ok else req['message_fail'], ok))
        if not ok:
            all_ok = False

    # ------------------------------------------------------------------
    # Step 5 — Overall success banner
    # ------------------------------------------------------------------
    if all_ok:
        fb.append((config.get('success_message', 'Great pose!'), True))

    return _dedup(fb)


def _dedup(fb: List[Tuple[str, bool]]) -> List[Tuple[str, bool]]:
    """Remove duplicate messages while preserving insertion order."""
    seen: set = set()
    out:  List[Tuple[str, bool]] = []
    for msg, sat in fb:
        if msg not in seen:
            out.append((msg, bool(sat)))
            seen.add(msg)
    return out


# ---------------------------------------------------------------------------
# Backward-compatible alias used by Run_Hybrid_Engine.py
# ---------------------------------------------------------------------------
generate_feedback = generate_angle_feedback
