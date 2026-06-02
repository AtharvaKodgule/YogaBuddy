

from flask import Flask, Response, send_from_directory, jsonify, request
from flask_socketio import SocketIO, emit
from flask_cors import CORS
import cv2
import threading
import time
import numpy as np
from pathlib import Path
import os
import json
from werkzeug.security import generate_password_hash, check_password_hash

# Import the YogaBuddy engine
import sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from Run_Hybrid_Engine import YogaBuddyEngine

# Import authentication and database modules
import auth
import database as db

# Mapping from new DB pose IDs (slug format) to legacy engine internal pose IDs
DB_TO_ENGINE_POSE = {
    'anantasana': 'anantasana',
    'ardha-uttanasana': 'ardha_uttanasana',
    'bhujangasana': 'cobra_pose',
    'chakravakasana': 'cow_pose',
    'dandasana': 'dandasana',
    'makarasana': 'makarasana',
    'sukhasana': 'sukhasana',
    'urdhva-mukha-svanasana': 'upward_dog',
    'utkatasana': 'chair',
    'uttana-shishosana': 'puppy_pose',
    'utthita-trikonasana': 'triangle',
    'vajrasana': 'vajrasana',
    'virbhadrasana': 'warrior_2',
    'vrischikasana': 'scorpion_pose',
    'malasana': 'malasana',
    'phalakasana': 'phalakasana',
    'navasana': 'navasana',
    'adho-mukha-svanasana': 'adho_mukha_svanasana',
    'vriksasana': 'vriksasana_left', 
    'utkata-konasana': 'utkata_konasana',
    'setu-bandhasana': 'setu_bandhasana',
    'paschimottanasana': 'paschimottanasana',
    'ustrasana': 'ustrasana',
    'anjaneyasana': 'anjaneyasana_left',
    'ardha-chandrasana': 'ardha_chandrasana_right'
}

app = Flask(__name__, static_folder='frontend/build')
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')


# Global state
yoga_engine    = None
engine_thread  = None
current_frame  = None
frame_lock     = threading.Lock()
is_running     = False

# Per-socket active workout session tracking  {sid: {'db_row_id': int, 'user_id': int}}
active_workout_sessions = {}

def frame_generator():
    """Generate frames for MJPEG stream"""
    global current_frame
    while True:
        with frame_lock:
            if current_frame is not None:
                # Encode frame as JPEG
                ret, buffer = cv2.imencode('.jpg', current_frame, [cv2.IMWRITE_JPEG_QUALITY, 85])
                if ret:
                    frame_bytes = buffer.tobytes()
                    yield (b'--frame\r\n'
                           b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
        time.sleep(0.033)  # ~30 FPS

def state_callback(state_data):
    """Callback to emit state updates via WebSocket"""
    socketio.emit('state_update', state_data)

def frame_callback(frame):
    """Callback to update the current frame for streaming"""
    global current_frame
    with frame_lock:
        current_frame = frame.copy()

def completion_callback(completion_data):
    """Callback to emit pose completion event and persist to MySQL."""
    socketio.emit('pose_completed', completion_data)

    # Persist completion for every connected client that has an active session
    hold_time    = completion_data.get('hold_time', 0)
    score_earned = completion_data.get('score_earned', 0)
    pose_id      = completion_data.get('pose_id', '')

    for sid, info in list(active_workout_sessions.items()):
        row_id  = info.get('db_row_id', 0)
        user_id = info.get('user_id')
        streak  = info.get('streak', 0)
        if row_id and user_id:
            db.log_session_complete(
                session_row_id=row_id,
                hold_time=hold_time,
                score_earned=score_earned,
                streak=streak,
                user_id=user_id,
                pose_id=pose_id,
            )
            # Clear the row id so a repeat/next pose creates a fresh row
            active_workout_sessions[sid]['db_row_id'] = 0

def run_yoga_engine():
    """Run the YogaBuddy engine in a separate thread"""
    global yoga_engine, is_running
    try:
        yoga_engine = YogaBuddyEngine(
            state_callback=state_callback,
            frame_callback=frame_callback,
            completion_callback=completion_callback
        )
        is_running = True
        yoga_engine.run()
    except Exception as e:
        print(f"❌ Engine error: {e}")
        is_running = False

@app.route('/video_feed')
def video_feed():
    """Video streaming route"""
    return Response(frame_generator(),
                    mimetype='multipart/x-mixed-replace; boundary=frame')

# ============================================
# AUTHENTICATION ENDPOINTS
# ============================================

@app.route('/api/auth/register', methods=['POST'])
def register():
    """Register a new user"""
    try:
        data = request.get_json()
        email = data.get('email', '')
        password = data.get('password', '')
        full_name = data.get('fullName', '')
        
        success, token_or_error, user_data = auth.register_user(email, password, full_name)
        
        if success:
            return jsonify({
                'success': True,
                'token': token_or_error,
                'user': user_data
            }), 201
        else:
            return jsonify({'error': token_or_error}), 400
            
    except Exception as e:
        print(f"Registration endpoint error: {e}")
        return jsonify({'error': 'Registration failed'}), 500

@app.route('/api/auth/login', methods=['POST'])
def login():
    """Login an existing user"""
    try:
        data = request.get_json()
        email = data.get('email', '')
        password = data.get('password', '')
        
        success, token_or_error, user_data = auth.login_user(email, password)
        
        if success:
            return jsonify({
                'success': True,
                'token': token_or_error,
                'user': user_data
            }), 200
        else:
            return jsonify({'error': token_or_error}), 401
            
    except Exception as e:
        print(f"Login endpoint error: {e}")
        return jsonify({'error': 'Login failed'}), 500

@app.route('/api/auth/validate', methods=['GET'])
def validate():
    """Validate a session token"""
    try:
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return jsonify({'error': 'No token provided'}), 401
        
        token = auth_header.replace('Bearer ', '')
        session = auth.validate_token(token)
        
        if not session:
            return jsonify({'error': 'Invalid or expired token'}), 401
        
        return jsonify({
            'success': True,
            'user': {
                'email': session['email'],
                'displayName': session['full_name']
            }
        }), 200
        
    except Exception as e:
        print(f"Validation endpoint error: {e}")
        return jsonify({'error': 'Validation failed'}), 500

@app.route('/api/auth/logout', methods=['POST'])
def logout():
    """Logout a user"""
    try:
        auth_header = request.headers.get('Authorization', '')
        if auth_header.startswith('Bearer '):
            token = auth_header.replace('Bearer ', '')
            auth.logout_user(token)
        
        return jsonify({'success': True}), 200
        
    except Exception as e:
        print(f"Logout endpoint error: {e}")
        return jsonify({'error': 'Logout failed'}), 500

# ============================================
# END AUTHENTICATION ENDPOINTS
# ============================================

@app.route('/api/status')
def status():
    """Get server status"""
    return jsonify({
        'running': is_running,
        'engine_active': yoga_engine is not None
    })

@app.route('/api/poses')
def poses():
    # Pose metadata: pose_id -> (display_name, sanskrit_name, image_filename, description)
    POSE_METADATA = {
        # --- 16 CNN / ML poses ---
        'anantasana':       ('Side Reclining Leg Lift', 'Anantasana',               'anantasana.jpg',              'Lie on your side and raise one leg upward.'),
        'ardha_uttanasana': ('Half Forward Bend',       'Ardha Uttanasana',          'ardha_uttanasana.jpg',        'Halfway lift with flat back and extended spine.'),
        'cobra_pose':       ('Cobra Pose',              'Bhujangasana',              'bhujangasana.jpg',            'Chest-opening backbend lying on your stomach.'),
        'cow_pose':         ('Cat-Cow Pose',            'Chakravakasana',            'chakravakasana.jpg',          'Spinal flex on all-fours, arching and rounding.'),
        'dandasana':        ('Staff Pose',              'Dandasana',                 'dandasana.jpg',               'Seated upright with legs extended straight.'),
        'makarasana':       ('Crocodile Pose',          'Makarasana',                'makarasana.jpg',              'Relaxing prone pose with chest and head resting.'),
        'sukhasana':        ('Easy Pose',               'Sukhasana',                 'sukhasana.jpg',               'Simple comfortable cross-legged seated pose.'),
        'upward_dog':       ('Upward Facing Dog',       'Urdhva Mukha Svanasana',    'urdhva mukha svanasana.jpg',  'Backbend with arms straight, hips lifted off floor.'),
        'chair':            ('Chair Pose',              'Utkatasana',                'utkatasana.jpg',              'Powerful squat with arms raised overhead.'),
        'puppy_pose':       ('Puppy Pose',              'Uttana Shishosana',         'uttana shishosana.jpg',       'Extended child pose with hips high, chest low.'),
        'triangle':         ('Extended Triangle',       'Utthita Trikonasana',       'utthita trikonasana.jpg',     'Wide-legged standing pose with side stretch.'),
        'vajrasana':        ('Thunderbolt Pose',        'Vajrasana',                 'vajrasana.jpg',               'Kneeling seated pose with spine erect.'),
        'warrior_2':        ('Warrior Pose',            'Virbhadrasana',             'virbhadrasana.jpg',           'Powerful lunge with arms extended at shoulder height.'),

        'scorpion_pose':    ('Scorpion Pose',           'Vrischikasana',             'vrischikasana.jpg',           'Advanced forearm inversion with spine arched.'),
        'malasana':         ('Garland Pose',            'Malasana',                  'malasana.jpg',                'Deep squat with hands in prayer at chest center.'),
        # --- Angle-based poses ---
        'phalakasana':      ('Plank Pose',              'Phalakasana',               'Phalakasana.jpg',             'Full-body hold in a straight horizontal line, arms straight.'),
        'navasana':         ('Boat Pose',               'Navasana',                  'Navasana.jpg',                'Balance on the sit bones with a tight V-shape core compression.'),
        'adho_mukha_svanasana': ('Downward-Facing Dog', 'Adho Mukha Svanasana',      'Adho Mukha Svanasana.jpg',    'Inverted V-shape pose stretching the hamstrings and shoulders.'),
        'vriksasana_left':  ('Tree Pose (Left Leg)',    'Vriksasana',                'Vriksasana.jpg',              'Balancing on the left leg with the right foot on the inner thigh or calf.'),
        'utkata_konasana':  ('Goddess Pose',            'Utkata Konasana',           'Utkata Konasana.jpg',         'Deep wide squat with knees and elbows bent to 90 degrees.'),
        'setu_bandhasana':  ('Bridge Pose',             'Setu Bandhasana',           'Setu Bandhasana.jpg',         'Lying on back, hips lifted high toward the ceiling.'),
        'paschimottanasana':('Seated Forward Bend',     'Paschimottanasana',         'Paschimottanasana.jpg',       'Seated forward fold stretching the hamstrings and lower back.'),
        'ustrasana':        ('Camel Pose',              'Ustrasana',                 'Ustrasana.jpg',               'Kneeling backbend opening the chest and stretching the front body.'),
        'anjaneyasana_left':('Low Lunge (Left Leg)',    'Anjaneyasana',              'Anjaneyasana.jpg',            'Kneeling lunge with arms extended overhead.'),
        'ardha_chandrasana_right':('Half Moon Pose (Right Leg)', 'Ardha Chandrasana', 'Ardha Chandrasana.jpg',      'Balancing on the right leg, torso parallel to the floor.'),
    }

    poses_data = []
    for pose_id, (display_name, sanskrit_name, img_file, description) in POSE_METADATA.items():
        poses_data.append({
            'pose_id':      pose_id,
            'name':         pose_id,
            'display_name': display_name,
            'sanskrit_name': sanskrit_name,
            'category':     'ML Pose',
            'difficulty':   'Beginner',
            'description':  description,
            'image_url':    f'/assets/poses/{img_file}',
            'youtube_id':   'v7AYKMP6rOE'
        })
    return jsonify(poses_data)

@socketio.on('connect')
def handle_connect(auth_data=None):
    """Handle client connection."""
    sid = request.sid
    print(f'Client connected: {sid}', flush=True)
    active_workout_sessions[sid] = {'db_row_id': 0, 'user_id': None, 'streak': 0}
    emit('connected', {'status': 'ok'})


@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection — mark any open workout as abandoned."""
    sid = request.sid
    print(f'Client disconnected: {sid}', flush=True)
    info = active_workout_sessions.pop(sid, {})
    if info.get('db_row_id'):
        db.log_session_abandoned(info['db_row_id'])

@socketio.on('control')
def handle_control(data):
    """Handle control commands from client"""
    global yoga_engine
    
    if not yoga_engine:
        emit('error', {'message': 'Engine not initialized'})
        return
    
    action = data.get('action')
    
    if action == 'toggle_pause':
        yoga_engine.toggle_pause()
        emit('control_response', {'action': 'toggle_pause', 'success': True})
    
    elif action == 'set_language':
        lang_code = data.get('language', 'en')
        yoga_engine.set_language(lang_code)
        emit('control_response', {'action': 'set_language', 'language': lang_code, 'success': True})
    
    else:
        emit('error', {'message': f'Unknown action: {action}'})

@socketio.on('pose_select')
def handle_pose_select(data):
    """Handle pose selection -- log session start to MySQL."""
    global yoga_engine

    if not yoga_engine:
        emit('error', {'message': 'Engine not initialized'})
        return

    pose_id      = data.get('pose_id')
    display_name = data.get('display_name', pose_id or '')
    token        = data.get('token', '')

    if pose_id:
        engine_pose_id = DB_TO_ENGINE_POSE.get(pose_id, pose_id)
        success = yoga_engine.set_selected_pose(engine_pose_id)

        if not success:
            emit('error', {'message': f'Invalid or unmapped pose: {pose_id}'})
            return

        # Resolve the user from their session token (if provided)
        user_id = auth.get_session_user_id(token) if token else None
        sid     = request.sid

        if user_id:
            row_id = db.log_session_start(user_id, pose_id, display_name)
            active_workout_sessions[sid]['db_row_id'] = row_id
            active_workout_sessions[sid]['user_id']   = user_id
        else:
            active_workout_sessions[sid]['db_row_id'] = 0
            active_workout_sessions[sid]['user_id']   = None

        emit('pose_select_response', {'pose_id': pose_id, 'success': True})
    else:
        emit('error', {'message': 'No pose_id provided'})

@socketio.on('start_tracking')
def handle_start_tracking():
    """Start real-time tracking after demo"""
    global yoga_engine
    
    if not yoga_engine:
        emit('error', {'message': 'Engine not initialized'})
        return
    
    yoga_engine.start_tracking()
    emit('tracking_started', {'success': True})

@socketio.on('pose_completed_action')
def handle_pose_completed(data):
    """Handle user action after pose completion"""
    global yoga_engine
    
    if not yoga_engine:
        emit('error', {'message': 'Engine not initialized'})
        return
    
    action = data.get('action')
    
    if action == 'repeat':
        yoga_engine.restart_current_pose()
        emit('pose_action_response', {'action': 'repeat', 'success': True})
    elif action == 'select_new':
        yoga_engine.return_to_selection()
        emit('pose_action_response', {'action': 'select_new', 'success': True})
    else:
        emit('error', {'message': f'Unknown action: {action}'})

@socketio.on('end_session')
def handle_end_session():
    """Handle session termination -- mark workout as abandoned if unfinished."""
    global yoga_engine

    if not yoga_engine:
        emit('error', {'message': 'Engine not initialized'})
        return

    sid  = request.sid
    info = active_workout_sessions.get(sid, {})
    if info.get('db_row_id'):
        db.log_session_abandoned(info['db_row_id'])
        active_workout_sessions[sid]['db_row_id'] = 0

    yoga_engine.end_session()
    emit('session_ended', {'success': True})

@app.route('/api/history')
def user_history():
    """Return the authenticated user's recent workout history."""
    try:
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Unauthorised'}), 401
        token   = auth_header.replace('Bearer ', '')
        session = auth.validate_token(token)
        if not session:
            return jsonify({'error': 'Invalid or expired token'}), 401

        limit   = min(int(request.args.get('limit', 20)), 100)
        history = db.get_user_history(session['user_id'], limit)
        return jsonify({'success': True, 'history': history})
    except Exception as e:
        print(f"history endpoint error: {e}")
        return jsonify({'error': 'Failed to fetch history'}), 500


@app.route('/api/stats')
def user_stats():
    """Return the authenticated user's aggregated statistics."""
    try:
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Unauthorised'}), 401
        token   = auth_header.replace('Bearer ', '')
        session = auth.validate_token(token)
        if not session:
            return jsonify({'error': 'Invalid or expired token'}), 401

        stats = db.get_user_stats(session['user_id'])
        return jsonify({'success': True, 'stats': stats})
    except Exception as e:
        print(f"stats endpoint error: {e}")
        return jsonify({'error': 'Failed to fetch stats'}), 500


@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_react(path):
    """Serve React app"""
    build_folder = Path(app.static_folder)
    
    if path != "" and (build_folder / path).exists():
        return send_from_directory(app.static_folder, path)
    else:
        return send_from_directory(app.static_folder, 'index.html')

def start_server(host='0.0.0.0', port=5000):
    """Start the Flask-SocketIO server."""
    global engine_thread

    # ─ Initialise MySQL schema ─────────────────────────────────────────
    db_ok = db.init_db()
    db.purge_expired_sessions()  # clean up on restart

    print("\n" + "="*60)
    print("[YogaBuddy] Server with MySQL Authentication")
    print("="*60)
    print(f"[Server]      http://localhost:{port}")
    print(f"[Video Feed]  http://localhost:{port}/video_feed")
    print(f"[WebSocket]   ws://localhost:{port}")
    print(f"[Auth API]    http://localhost:{port}/api/auth/*")
    print(f"[History API] http://localhost:{port}/api/history")
    print(f"[Stats API]   http://localhost:{port}/api/stats")
    print(f"[MySQL DB]    {'connected (OK)' if db_ok else 'FAILED - check credentials'}")
    print("="*60 + "\n")

    # Start the yoga engine in a separate thread
    engine_thread = threading.Thread(target=run_yoga_engine, daemon=True)
    engine_thread.start()

    # Give the engine time to initialise
    time.sleep(2)

    # Start the Flask-SocketIO server
    socketio.run(app, host=host, port=port, debug=False, allow_unsafe_werkzeug=True)

if __name__ == '__main__':
    start_server()
