import math
from typing import List, Tuple

# Mediapipe landmark indices
NOSE = 0
LEFT_SHOULDER = 11
RIGHT_SHOULDER = 12
LEFT_ELBOW = 13
RIGHT_ELBOW = 14
LEFT_WRIST = 15
RIGHT_WRIST = 16
LEFT_HIP = 23
RIGHT_HIP = 24
LEFT_KNEE = 25
RIGHT_KNEE = 26
LEFT_ANKLE = 27
RIGHT_ANKLE = 28

# --- Helper functions ---

def _xy(landmarks, idx) -> Tuple[float, float]:
    """Get x,y coordinates for a landmark."""
    lm = landmarks[idx]
    return (lm.x, lm.y)

def _dist(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])

def calculate_angle(a: Tuple[float, float], b: Tuple[float, float], c: Tuple[float, float]) -> float:
    """
    Calculate angle at point b formed by a-b-c.
    Returns angle in degrees (0-180).
    """
    ax, ay = a; bx, by = b; cx, cy = c
    v1x, v1y = ax - bx, ay - by
    v2x, v2y = cx - bx, cy - by
    n1 = math.hypot(v1x, v1y)
    n2 = math.hypot(v2x, v2y)
    if n1 < 1e-6 or n2 < 1e-6:
        return 0.0
    dot = v1x * v2x + v1y * v2y
    cosang = max(-1.0, min(1.0, dot / (n1 * n2)))
    ang = math.degrees(math.acos(cosang))
    if ang > 180:
        ang = 360 - ang
    return ang

def extract_angles(landmarks):
    """
    Calculate all the angles we need for pose detection.
    Returns a dict with knee, elbow, shoulder, and hip line angles.
    """
    out = {}
    try:
        out['left_knee']      = calculate_angle(_xy(landmarks, LEFT_HIP),      _xy(landmarks, LEFT_KNEE),      _xy(landmarks, LEFT_ANKLE))
        out['right_knee']     = calculate_angle(_xy(landmarks, RIGHT_HIP),     _xy(landmarks, RIGHT_KNEE),     _xy(landmarks, RIGHT_ANKLE))
        out['left_elbow']     = calculate_angle(_xy(landmarks, LEFT_SHOULDER),  _xy(landmarks, LEFT_ELBOW),     _xy(landmarks, LEFT_WRIST))
        out['right_elbow']    = calculate_angle(_xy(landmarks, RIGHT_SHOULDER), _xy(landmarks, RIGHT_ELBOW),    _xy(landmarks, RIGHT_WRIST))
        out['left_shoulder']  = calculate_angle(_xy(landmarks, LEFT_ELBOW),     _xy(landmarks, LEFT_SHOULDER),  _xy(landmarks, LEFT_HIP))
        out['right_shoulder'] = calculate_angle(_xy(landmarks, RIGHT_ELBOW),    _xy(landmarks, RIGHT_SHOULDER), _xy(landmarks, RIGHT_HIP))
        # hip line angle for forward fold / seated detection
        out['left_hip_line']  = calculate_angle(_xy(landmarks, LEFT_SHOULDER),  _xy(landmarks, LEFT_HIP),       _xy(landmarks, LEFT_ANKLE))
        out['right_hip_line'] = calculate_angle(_xy(landmarks, RIGHT_SHOULDER), _xy(landmarks, RIGHT_HIP),      _xy(landmarks, RIGHT_ANKLE))
    except Exception:
        pass
    return out

def wrists_info(landmarks):
    """
    Get wrist info: distance between wrists, average y position,
    whether they're overhead or near chest.
    """
    lw = _xy(landmarks, LEFT_WRIST)
    rw = _xy(landmarks, RIGHT_WRIST)
    nose = _xy(landmarks, NOSE)
    d = _dist(lw, rw)
    y_avg = (lw[1] + rw[1]) / 2.0
    overhead = (lw[1] < 0.50 and rw[1] < 0.50)
    near_chest = (y_avg > nose[1] and y_avg < 0.65)
    return d, y_avg, overhead, near_chest

def arms_downward(landmarks):
    """
    Check if arms are straight and pointing down.
    Returns left, right, and both arms status.
    """
    angles = extract_angles(landmarks)
    le  = angles.get('left_elbow',    None)
    re  = angles.get('right_elbow',   None)
    lsh = angles.get('left_shoulder', None)
    rsh = angles.get('right_shoulder',None)

    left_arm_down  = (le  is not None and abs(le  - 180.0) <= 60.0 and
                      lsh is not None and abs(lsh -   0.0) <= 60.0)
    right_arm_down = (re  is not None and abs(re  - 180.0) <= 60.0 and
                      rsh is not None and abs(rsh -   0.0) <= 60.0)
    both_arms_down = left_arm_down and right_arm_down
    return left_arm_down, right_arm_down, both_arms_down


# -----------------------------------------------------------------------
# Main pose detection and feedback
# -----------------------------------------------------------------------
def generate_feedback(landmarks, pose_name: str) -> List[Tuple[str, bool]]:
    """
    Generate angle-based feedback for the current pose.
    Returns list of (message, is_satisfied) tuples.

    New angle-based poses should be added here as additional
    elif blocks following the established pattern.
    """
    p = (pose_name or "").strip().lower()

    fb = []  # list of (text, satisfied)
    angles = extract_angles(landmarks)
    d_wrist, wrist_y, wr_overhead, wr_near_chest = wrists_info(landmarks)

    lk      = angles.get('left_knee',      None)
    rk      = angles.get('right_knee',     None)
    le      = angles.get('left_elbow',     None)
    re      = angles.get('right_elbow',    None)
    lsh     = angles.get('left_shoulder',  None)
    rsh     = angles.get('right_shoulder', None)
    lhip    = angles.get('left_hip_line',  None)
    rhip    = angles.get('right_hip_line', None)

    # Always show framing instruction first
    fb.append(("Stand so your full body (head to feet) is visible in the frame.", True))

    # ---------------------------------------------------------------
    # ADD NEW ANGLE-BASED POSES BELOW THIS LINE
    # ---------------------------------------------------------------

    # (no angle-based poses yet — they will be added here)
    fb.append(("This pose is handled by the AI model.", True))

    # ---------------------------------------------------------------
    # Stance hint lookup
    # ---------------------------------------------------------------
    stance_hint = {
        # Add camera-view hints for each new pose here, e.g.:
        # "my_new_pose": "Face the camera (front view).",
    }
    hint = stance_hint.get(p, "Position: front or side as needed for the pose.")
    fb.insert(1, (hint, True))

    # Remove duplicate messages
    seen = set()
    final = []
    for msg, sat in fb:
        if msg not in seen:
            final.append((msg, bool(sat)))
            seen.add(msg)
    return final