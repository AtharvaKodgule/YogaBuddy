"""
YogaBuddy Enhanced Engine - Interactive User-Driven Version with Lazy Camera Initialization
Supports login → pose selection → demo → tracking → completion flow
Camera, MediaPipe, and TTS are initialized ONLY when pose is selected
"""

import cv2
import mediapipe as mp
import time
import numpy as np
import os
import tempfile
import io
import pickle
import joblib
from sklearn.preprocessing import normalize as sk_normalize
from ml import read_landmarks_from_csv
import warnings
warnings.filterwarnings("ignore")

# --- TTS IMPORTS ---
from gtts import gTTS
import pygame.mixer

# --- IMPORT ANGLE FEEDBACK ---
from angle_pose_evaluator import generate_angle_feedback

# Initialize MediaPipe drawing utilities
mp_drawing = mp.solutions.drawing_utils
mp_pose = mp.solutions.pose
mp_hands = mp.solutions.hands



# --- POSE LIST (16 ML POSES + angle-based poses) ---
POSE_LIST = [
    # CNN / ML poses
    "anantasana",       # Side Reclining Leg Lift Pose
    "ardha_uttanasana", # Half Forward Bend Pose
    "cobra_pose",       # Cobra Pose (bhujangasana)
    "cow_pose",         # Cat-Cow Pose (chakravakasana)
    "dandasana",        # Staff Pose
    "makarasana",       # Crocodile Pose
    "sukhasana",        # Easy Pose
    "upward_dog",       # Upward Facing Dog Pose (urdhva mukha svanasana)
    "chair",            # Chair Pose (utkatasana)
    "puppy_pose",       # Puppy Pose (uttana shishosana)
    "triangle",         # Extended Triangle Pose (utthita trikonasana)
    "vajrasana",        # Thunderbolt Pose
    "warrior_2",        # Warrior Pose (virbhadrasana)
    "scorpion_pose",    # Scorpion Pose (vrischikasana)
    "malasana",         # Garland Pose
    # Angle-based poses
    "phalakasana",      # Plank Pose
    "navasana",         # Boat Pose
    "adho_mukha_svanasana", # Downward-Facing Dog
    "vriksasana_left",  # Tree Pose (Left Leg)
    "utkata_konasana",  # Goddess Pose
    "setu_bandhasana",  # Bridge Pose
    "paschimottanasana",# Seated Forward Bend
    "ustrasana",        # Camel Pose
    "anjaneyasana_left",# Low Lunge (Left Leg)
    "ardha_chandrasana_right", # Half Moon Pose (Right Leg)
]

ML_POSES_MAPPING = {
    'anantasana':       'anantasana',
    'ardha_uttanasana': 'ardha uttanasana',
    'cobra_pose':       'bhujangasana',
    'cow_pose':         'chakravakasana',
    'dandasana':        'dandasana',
    'makarasana':       'makarasana',
    'sukhasana':        'sukhasana',
    'upward_dog':       'urdhva mukha svanasana',
    'chair':            'utkatasana',
    'puppy_pose':       'uttana shishosana',
    'triangle':         'utthita trikonasana',
    'vajrasana':        'vajrasana',
    'warrior_2':        'virabhadrasana ii',    # Fixed: model uses 'virabhadrasana ii'
    'scorpion_pose':    'vrischikasana',
    'malasana':         'malasana',
}

# --- TRANSLATIONS ---
TRANSLATIONS = {
    'en': {
        'code': 'en',
        'name': 'English',
        'pose_names': {
            'anantasana':       'Side Reclining Leg Lift',
            'ardha_uttanasana': 'Half Forward Bend',
            'cobra_pose':       'Cobra Pose',
            'cow_pose':         'Cat-Cow Pose',
            'dandasana':        'Staff Pose',
            'makarasana':       'Crocodile Pose',
            'sukhasana':        'Easy Pose',
            'upward_dog':       'Upward Facing Dog',
            'chair':            'Chair Pose',
            'puppy_pose':       'Puppy Pose',
            'triangle':         'Extended Triangle',
            'vajrasana':        'Thunderbolt Pose',
            'warrior_2':        'Warrior Pose',
            'scorpion_pose':    'Scorpion Pose',
            'malasana':         'Garland Pose',
        },
        'PERFECT!': 'Perfect! Hold the pose.',
        'PAUSED': 'Yoga buddy paused.',
        'RESUMED': 'Resuming yoga session.',
        'NO_PERSON': 'Please step into the frame.',
        'CORRECTION': 'Correction needed.',
        'WELL_DONE': 'Well done!'
    },
    'hi': {
        'code': 'hi',
        'name': 'हिन्दी',
        'pose_names': {
            'anantasana':       'अनंतासन',
            'ardha_uttanasana': 'अर्ध उत्तानासन',
            'cobra_pose':       'भुजंगासन',
            'cow_pose':         'चक्रवाकासन',
            'dandasana':        'दंडासन',
            'makarasana':       'मकरासन',
            'sukhasana':        'सुखासन',
            'upward_dog':       'ऊर्ध्व मुख श्वानासन',
            'chair':            'उत्कटासन',
            'puppy_pose':       'उत्तान शिशोसन',
            'triangle':         'त्रिकोणासन',
            'vajrasana':        'वज्रासन',
            'warrior_2':        'वीरभद्रासन दो',
            'scorpion_pose':    'वृश्चिकासन',
            'malasana':         'मालासन',
        },
        'PERFECT!': 'उत्तम! मुद्रा बनाए रखें।',
        'PAUSED': 'योग साथी विराम पर है।',
        'RESUMED': 'योग सत्र फिर से शुरू हो रहा है।',
        'NO_PERSON': 'कृपया फ्रेम में आएं।',
        'CORRECTION': 'सुधार की जरूरत है।',
        'WELL_DONE': 'बहुत बढ़िया!'
    },
    'mr': {
        'code': 'mr',
        'name': 'मराठी',
        'pose_names': {
            'anantasana':       'अनंतासन',
            'ardha_uttanasana': 'अर्ध उत्तानासन',
            'cobra_pose':       'भुजंगासन',
            'cow_pose':         'चक्रवाकासन',
            'dandasana':        'दंडासन',
            'makarasana':       'मकरासन',
            'sukhasana':        'सुखासन',
            'upward_dog':       'ऊर्ध्व मुख श्वानासन',
            'chair':            'उत्कटासन',
            'puppy_pose':       'उत्तान शिशोसन',
            'triangle':         'त्रिकोणासन',
            'vajrasana':        'वज्रासन',
            'warrior_2':        'वीरभद्रासन दोन',
            'scorpion_pose':    'वृश्चिकासन',
            'malasana':         'मालासन',
        },
        'PERFECT!': 'उत्कृष्ट! स्थिती धरून ठेवा।',
        'PAUSED': 'योग बडी थांबले आहे।',
        'RESUMED': 'योग सत्र पुन्हा सुरू करत आहोत।',
        'NO_PERSON': 'कृपया फ्रेम मध्ये या।',
        'CORRECTION': 'सुधार आवश्यक आहे।',
        'WELL_DONE': 'खूप छान!'
    }
}

# --- TTS MANAGER ---
import threading

class TTSManager:
    def __init__(self):
        self.audio_initialized = False
        self.temp_dir = tempfile.gettempdir()
        self.temp_files = []
        self.last_spoken = {"message": "", "time": 0}
        self.cooldown = 2.5
        self.file_counter = 0
        self.is_speaking = False
        
        try:
            pygame.mixer.init(frequency=22050, size=-16, channels=2, buffer=512)
            self.audio_initialized = True
            print("✅ Audio system initialized")
        except:
            print("❌ TTS disabled - audio system unavailable")
            
    def _speak_thread(self, text, lang_code, priority):
        self.is_speaking = True
        try:
            if priority and pygame.mixer.music.get_busy():
                pygame.mixer.music.stop()
                time.sleep(0.1)
                
            self.file_counter += 1
            temp_file = os.path.join(self.temp_dir, f"yoga_tts_{self.file_counter}_{int(time.time()*1000)}.mp3")
            self.temp_files.append(temp_file)
            
            tts = gTTS(text=text, lang=lang_code, slow=False)
            fp = io.BytesIO()
            tts.write_to_fp(fp)
            fp.seek(0)
            
            if pygame.mixer.music.get_busy():
                pygame.mixer.music.stop()
                time.sleep(0.05)
            
            with open(temp_file, "wb") as f:
                f.write(fp.read())
            
            pygame.mixer.music.load(temp_file)
            pygame.mixer.music.play()
            
            self.last_spoken = {"message": text, "time": time.time()}
            
            if len(self.temp_files) > 3:
                old_file = self.temp_files.pop(0)
                try:
                    if os.path.exists(old_file):
                        os.remove(old_file)
                except:
                    pass
                    
            # Wait for audio to finish playing so we don't clear the flag early
            while pygame.mixer.music.get_busy():
                time.sleep(0.1)
                
        except Exception as e:
            print(f"TTS Error: {e}")
        finally:
            self.is_speaking = False
    
    def speak(self, text, lang_code='en', priority=False):
        if not self.audio_initialized or not text:
            return
            
        if self.is_speaking and not priority:
            return  # Skip if we are currently speaking (no queuing)
        
        current_time = time.time()
        if not priority:
            if (text == self.last_spoken["message"] and 
                current_time - self.last_spoken["time"] < self.cooldown):
                return
        
        threading.Thread(target=self._speak_thread, args=(text, lang_code, priority), daemon=True).start()
    
    def get_pose_name(self, pose, lang_code):
        lang = TRANSLATIONS[lang_code]
        return lang['pose_names'].get(pose, pose.replace('_', ' ').title())
    
    def cleanup(self):
        if self.audio_initialized:
            pygame.mixer.music.stop()
            time.sleep(0.2)
            pygame.mixer.quit()
        
        for temp_file in self.temp_files:
            try:
                if os.path.exists(temp_file):
                    os.remove(temp_file)
            except:
                pass

# --- GESTURE DETECTION ---
def detect_pause_gesture(results_hands, frame_h):
    if not results_hands.multi_hand_landmarks:
        return False

    for hand_landmarks in results_hands.multi_hand_landmarks:
        wrist_y = hand_landmarks.landmark[mp_hands.HandLandmark.WRIST].y
        if wrist_y > 0.6:
            continue
        
        fingers_extended = (
            hand_landmarks.landmark[mp_hands.HandLandmark.INDEX_FINGER_TIP].y < 
            hand_landmarks.landmark[mp_hands.HandLandmark.INDEX_FINGER_MCP].y and
            hand_landmarks.landmark[mp_hands.HandLandmark.MIDDLE_FINGER_TIP].y < 
            hand_landmarks.landmark[mp_hands.HandLandmark.MIDDLE_FINGER_MCP].y and
            hand_landmarks.landmark[mp_hands.HandLandmark.RING_FINGER_TIP].y < 
            hand_landmarks.landmark[mp_hands.HandLandmark.RING_FINGER_MCP].y and
            hand_landmarks.landmark[mp_hands.HandLandmark.PINKY_TIP].y < 
            hand_landmarks.landmark[mp_hands.HandLandmark.PINKY_MCP].y
        )
        
        thumb_extended = (hand_landmarks.landmark[mp_hands.HandLandmark.THUMB_TIP].y < 
                         hand_landmarks.landmark[mp_hands.HandLandmark.THUMB_IP].y)
        
        if fingers_extended and thumb_extended:
            return True
    
    return False


class YogaBuddyEngine:
    """Interactive YogaBuddy engine with lazy camera initialization"""
    
    # Session states
    STATE_IDLE = "IDLE"
    STATE_TRACKING = "TRACKING"
    STATE_COMPLETED = "COMPLETED"
    
    def __init__(self, state_callback=None, frame_callback=None, completion_callback=None, enable_tts=True):
        self.state_callback = state_callback
        self.frame_callback = frame_callback
        self.completion_callback = completion_callback
        self.enable_tts = enable_tts
        
        # Resources - NOT initialized yet
        self.cap = None
        self.pose = None
        self.hands = None
        self.tts = None
        
        # ML resources
        self.ml_model = None
        self.ml_label_encoder = None
        # (ml_training_landmarks removed — no longer needed for recognition)
        
        # Session state
        self.session_state = self.STATE_IDLE
        self.current_pose = None
        self.current_lang = 'en'
        
        self.is_paused = False
        self.last_toggle_time = 0
        self.toggle_cooldown = 1.0
        
        self.perfect_start_time = None
        self.perfect_hold_required = 3.0
        
        self.score = 0
        self.streak = 0
        
        self.last_correction_spoken = ""
        self.correction_cooldown = 4.0
        self.last_correction_time = 0
        
        self.running = True
        
        print("✅ YogaBuddy Engine initialized (resources will be loaded on pose selection)")
    
    def initialize_resources(self):
        """Initialize camera, MediaPipe, and TTS when pose is selected"""
        print("🔄 Initializing camera and MediaPipe resources...")
        
        # Initialize webcam
        self.cap = cv2.VideoCapture(0)
        if not self.cap.isOpened():
            print("❌ Could not open webcam")
            return False
        
        # Initialize MediaPipe
        self.pose = mp_pose.Pose(min_detection_confidence=0.5, min_tracking_confidence=0.5)
        self.hands = mp_hands.Hands(min_detection_confidence=0.7, min_tracking_confidence=0.7)
        
        # Initialize TTS
        if self.enable_tts:
            self.tts = TTSManager()
            
        # Initialize ML model + pose centroids
        try:
            self.ml_model = pickle.load(open("xgboost_model.pkl", "rb"))
            self.ml_label_encoder = joblib.load("label_encoder.pkl")

            # Build L2-normalized centroid for each of the 16 target poses
            print("Building pose centroids from training data...")
            train_X, train_y = read_landmarks_from_csv("landmarks.csv")
            train_X = np.array(train_X, dtype=np.float32)
            train_X_norm = sk_normalize(train_X)   # normalize each row to unit length

            self.ml_centroids = {}
            for pose_id, ml_label in ML_POSES_MAPPING.items():
                mask = np.array([y.strip().lower() == ml_label.lower() for y in train_y])
                if mask.sum() > 0:
                    c = train_X_norm[mask].mean(axis=0)
                    c = c / np.linalg.norm(c)          # normalize centroid itself
                    self.ml_centroids[ml_label] = c
            print(f"Pose centroids ready for {len(self.ml_centroids)} poses.")
        except Exception as e:
            print(f"Failed to load ML model: {e}")
            self.ml_centroids = {}

        print("Camera and MediaPipe initialized successfully")
        return True
    
    def release_resources(self):
        """Release camera, MediaPipe, and TTS resources"""
        print("🔄 Releasing camera and MediaPipe resources...")
        
        # Release camera
        if self.cap is not None:
            self.cap.release()
            self.cap = None
            print("✅ Camera released")
        
        # Close MediaPipe
        if self.pose is not None:
            self.pose.close()
            self.pose = None
        
        if self.hands is not None:
            self.hands.close()
            self.hands = None
            print("✅ MediaPipe closed")
        
        # Cleanup TTS
        if self.tts is not None:
            self.tts.cleanup()
            self.tts = None
            print("✅ TTS cleaned up")
    
    def set_selected_pose(self, pose_id):
        """Set the pose selected by user and initialize resources"""
        if pose_id in POSE_LIST:
            self.current_pose = pose_id
            self.session_state = self.STATE_IDLE
            
            # Initialize resources if not already initialized
            if self.cap is None:
                if not self.initialize_resources():
                    print("❌ Failed to initialize resources")
                    return False
            
            print(f"✅ Pose selected: {pose_id}")
            return True
        else:
            print(f"❌ Invalid pose: {pose_id}")
            return False
    
    def start_tracking(self):
        """Start tracking after demo"""
        if self.current_pose:
            self.session_state = self.STATE_TRACKING
            self.perfect_start_time = None
            self.last_correction_spoken = ""
            self._pred_window = []  # reset smoothing window for new pose
            print(f"Started tracking: {self.current_pose}", flush=True)
    
    def restart_current_pose(self):
        """Restart the current pose (after completion)"""
        self.session_state = self.STATE_IDLE
        self.perfect_start_time = None
        self._pred_window = []  # reset smoothing window
        print(f"Restarting pose: {self.current_pose}")
    
    def return_to_selection(self):
        """Return to pose selection (after completion)"""
        # Release resources when returning to selection
        self.release_resources()
        
        self.session_state = self.STATE_IDLE
        self.current_pose = None
        self.perfect_start_time = None
        print("🔙 Returned to pose selection")
    
    def end_session(self):
        """End current session and cleanup resources"""
        # Stop TTS if playing
        if self.tts and pygame.mixer.music.get_busy():
            pygame.mixer.music.stop()
        
        # Release all resources
        self.release_resources()
        
        # Reset to IDLE state
        self.session_state = self.STATE_IDLE
        self.current_pose = None
        self.perfect_start_time = None
        self.last_correction_spoken = ""
        
        print("🛑 Session ended - camera and resources released")
    
    def toggle_pause(self):
        self.is_paused = not self.is_paused
        if self.tts:
            lang = TRANSLATIONS[self.current_lang]
            msg = lang['PAUSED'] if self.is_paused else lang['RESUMED']
            self.tts.speak(msg, lang['code'], priority=True)
    
    def set_language(self, lang_code):
        if lang_code in TRANSLATIONS:
            self.current_lang = lang_code
    
    def emit_state(self, progress_msg, feedback, is_perfect):
        """Emit current state via callback"""
        if self.state_callback:
            lang = TRANSLATIONS[self.current_lang]
            pose_display = self.tts.get_pose_name(self.current_pose, self.current_lang) if (self.tts and self.current_pose) else "Select a Pose"
            
            formatted_feedback = []
            for msg, satisfied in feedback:
                formatted_feedback.append({
                    "message": msg,
                    "type": "success" if satisfied else "correction"
                })
            
            state_data = {
                "session_state": self.session_state,
                "pose": self.current_pose or "none",
                "pose_display": pose_display,
                "progress_message": progress_msg,
                "score": self.score,
                "streak": self.streak,
                "feedback": formatted_feedback,
                "is_paused": self.is_paused,
                "is_perfect": is_perfect,
                "language": self.current_lang
            }
            
            self.state_callback(state_data)
    
    def run(self):
        """Main loop - only processes when camera is initialized"""
        print("\n🧘 YogaBuddy Enhanced Engine Started")
        print("="*50)
        
        while self.running:
            # Only process if camera is initialized
            if self.cap is None or not self.cap.isOpened():
                # Emit idle state
                self.emit_state("Waiting for pose selection...", [], False)
                time.sleep(0.1)
                continue
            
            success, frame = self.cap.read()
            if not success:
                time.sleep(0.033)
                continue
            
            frame = cv2.flip(frame, 1)
            h, w, _ = frame.shape
            image_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            
            # Process with MediaPipe
            results_hands = self.hands.process(image_rgb)
            results_pose = self.pose.process(image_rgb)
            
            # Draw hand landmarks
            if results_hands.multi_hand_landmarks:
                for hand_landmarks in results_hands.multi_hand_landmarks:
                    mp_drawing.draw_landmarks(
                        frame, hand_landmarks, mp_hands.HAND_CONNECTIONS,
                        mp_drawing.DrawingSpec(color=(0, 255, 255), thickness=2, circle_radius=2)
                    )
                
                # Check pause gesture
                if detect_pause_gesture(results_hands, h):
                    current_time = time.time()
                    if current_time - self.last_toggle_time > self.toggle_cooldown:
                        self.toggle_pause()
                        self.last_toggle_time = current_time
            
            # --- PAUSE MODE ---
            if self.is_paused:
                overlay = frame.copy()
                cv2.rectangle(overlay, (0, 0), (w, h), (0, 0, 0), -1)
                frame = cv2.addWeighted(overlay, 0.6, frame, 0.4, 0)
                
                cv2.putText(frame, "⏸ PAUSED", (w//2 - 120, h//2 - 40),
                           cv2.FONT_HERSHEY_SIMPLEX, 2.0, (0, 255, 255), 6)
                cv2.putText(frame, "Hold hand up to RESUME", (w//2 - 200, h//2 + 40),
                           cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 3)
                
                if self.frame_callback:
                    self.frame_callback(frame)
                
                self.emit_state("PAUSED", [], False)
                time.sleep(0.033)
                continue
            
            # --- IDLE STATE ---
            if self.session_state == self.STATE_IDLE:
                if results_pose.pose_landmarks:
                    mp_drawing.draw_landmarks(
                        frame, results_pose.pose_landmarks, mp_pose.POSE_CONNECTIONS,
                        mp_drawing.DrawingSpec(color=(245, 117, 66), thickness=2, circle_radius=2),
                        mp_drawing.DrawingSpec(color=(245, 66, 230), thickness=2, circle_radius=2)
                    )
                
                if self.frame_callback:
                    self.frame_callback(frame)
                
                progress_msg = "Waiting to start..." if self.current_pose else "Select a pose"
                self.emit_state(progress_msg, [], False)
                time.sleep(0.033)
                continue
            
            # --- TRACKING STATE ---
            if self.session_state == self.STATE_TRACKING:
                try:
                    if results_pose.pose_landmarks:
                        mp_drawing.draw_landmarks(
                            frame, results_pose.pose_landmarks, mp_pose.POSE_CONNECTIONS,
                            mp_drawing.DrawingSpec(color=(245, 117, 66), thickness=2, circle_radius=2),
                            mp_drawing.DrawingSpec(color=(245, 66, 230), thickness=2, circle_radius=2)
                        )
                    
                    feedback = []
                    is_perfect = False
                    critical_correction = ""
                    
                    if results_pose.pose_landmarks:
                        if self.current_pose in ML_POSES_MAPPING and self.ml_model is not None:
                            # Extract landmarks (33 × 3 = 99 features)
                            landmarks = []
                            for lm in results_pose.pose_landmarks.landmark:
                                landmarks.extend([lm.x, lm.y, lm.z])

                            landmarks_np = np.array(landmarks, dtype=np.float32).reshape(1, -1)
                            landmarks_norm = sk_normalize(landmarks_np)[0]  # unit-length vector

                            try:
                                expected_ml_label = ML_POSES_MAPPING[self.current_pose]

                                # --- Cosine similarity to each pose centroid ---
                                similarities = {}
                                for label, centroid in self.ml_centroids.items():
                                    similarities[label] = float(np.dot(landmarks_norm, centroid))

                                target_sim  = similarities.get(expected_ml_label, 0.0)
                                nearest_label = max(similarities, key=similarities.get)
                                is_nearest    = nearest_label == expected_ml_label
                                second_best   = sorted(similarities, key=similarities.get, reverse=True)[1]

                                # --- Temporal smoothing over last 10 frames ---
                                if not hasattr(self, '_pred_window'):
                                    self._pred_window = []
                                self._pred_window.append(nearest_label)
                                if len(self._pred_window) > 10:
                                    self._pred_window.pop(0)

                                correct_votes = self._pred_window.count(expected_ml_label)
                                total_votes   = len(self._pred_window)
                                vote_ratio    = correct_votes / total_votes if total_votes else 0

                                # Thresholds (tune if needed):
                                # PERFECT: target is nearest centroid AND similarity > 0.90 AND majority vote
                                # GOOD:    target is nearest centroid AND similarity > 0.87
                                PERFECT_SIM  = 0.90
                                GOOD_SIM     = 0.87
                                VOTE_THRESH  = 0.5

                                if is_nearest and target_sim >= PERFECT_SIM and vote_ratio >= VOTE_THRESH:
                                    feedback.append(("Perfect pose!", True))
                                    feedback.append((f"Match: {target_sim*100:.0f}% ({correct_votes}/{total_votes} frames)", True))
                                elif is_nearest and target_sim >= GOOD_SIM:
                                    feedback.append((f"Good! Hold still — {target_sim*100:.0f}% match", False))
                                elif is_nearest:
                                    feedback.append((f"Getting closer — {target_sim*100:.0f}% match", False))
                                else:
                                    feedback.append(("Adjust your pose to match the guide", False))
                                    feedback.append((f"Looks like: {nearest_label} ({similarities[nearest_label]*100:.0f}%)", False))

                                print(f"[SIM] target='{expected_ml_label}' nearest='{nearest_label}' sim={target_sim:.3f} votes={correct_votes}/{total_votes}", flush=True)

                            except Exception as e:
                                print(f"ML centroid error: {e}", flush=True)
                                import traceback; traceback.print_exc()
                                angle_feedback = generate_angle_feedback(results_pose.pose_landmarks.landmark, self.current_pose)
                                feedback.extend(angle_feedback)
                        else:
                            angle_feedback = generate_angle_feedback(results_pose.pose_landmarks.landmark, self.current_pose)
                            feedback.extend(angle_feedback)


                    else:
                        feedback.append((TRANSLATIONS[self.current_lang]['NO_PERSON'], False))

                    is_perfect = True if len(feedback) > 0 else False
                    for msg, satisfied in feedback:
                        if not satisfied:
                            is_perfect = False  # Must be 100% satisfied
                            if not critical_correction and not msg.startswith("CNN:") and not msg.startswith("Stand") and not msg.startswith("Position") and not msg.startswith("Get"):
                                critical_correction = msg

                    
                    progress_msg = f"Hold: {self.perfect_hold_required:.1f}s"
                    
                    if is_perfect:
                        if self.perfect_start_time is None:
                            self.perfect_start_time = time.time()
                            if self.tts:
                                lang = TRANSLATIONS[self.current_lang]
                                self.tts.speak(lang['PERFECT!'], lang['code'])
                        
                        elapsed = time.time() - self.perfect_start_time
                        remaining = self.perfect_hold_required - elapsed
                        
                        if remaining <= 0:
                            self.score += 100
                            self.streak += 1
                            hold_time = elapsed
                            
                            if self.tts:
                                lang = TRANSLATIONS[self.current_lang]
                                self.tts.speak(lang['WELL_DONE'], lang['code'], priority=True)
                            
                            self.session_state = self.STATE_COMPLETED
                            
                            if self.completion_callback:
                                self.completion_callback({
                                    "hold_time": hold_time,
                                    "score_earned": 100
                                })
                            
                            progress_msg = "✨ COMPLETED! ✨"
                        else:
                            progress_msg = f"⏱ Hold: {remaining:.1f}s"
                    else:
                        if self.perfect_start_time is not None:
                            self.streak = 0
                        self.perfect_start_time = None
                        
                        if critical_correction and self.tts:
                            current_time = time.time()
                            if (critical_correction != self.last_correction_spoken or 
                                current_time - self.last_correction_time > self.correction_cooldown):
                                lang = TRANSLATIONS[self.current_lang]
                                self.tts.speak(f"{lang['CORRECTION']} {critical_correction}", lang['code'])
                                self.last_correction_spoken = critical_correction
                                self.last_correction_time = current_time
                    
                    # Clean video feed - no text overlays, only MediaPipe landmarks
                    # All data is sent via WebSocket and displayed in frontend UI
                    
                    if self.frame_callback:
                        self.frame_callback(frame)
                    
                    self.emit_state(progress_msg, feedback, is_perfect)
                except Exception as e:
                    import traceback
                    print(f"CRITICAL ENGINE CRASH IN TRACKING: {e}", flush=True)
                    traceback.print_exc()
                    self.emit_state(f"Error: {e}", [], False)
            
            # --- COMPLETED STATE ---
            elif self.session_state == self.STATE_COMPLETED:
                if results_pose.pose_landmarks:
                    mp_drawing.draw_landmarks(
                        frame, results_pose.pose_landmarks, mp_pose.POSE_CONNECTIONS,
                        mp_drawing.DrawingSpec(color=(245, 117, 66), thickness=2, circle_radius=2),
                        mp_drawing.DrawingSpec(color=(245, 66, 230), thickness=2, circle_radius=2)
                    )
                
                # Clean video feed - no text overlays
                
                if self.frame_callback:
                    self.frame_callback(frame)
                
                self.emit_state("Pose Completed!", [], False)
            
            time.sleep(0.033)
        
        # Final cleanup
        self.release_resources()
        print("\n👋 YogaBuddy Engine stopped")
    
    def stop(self):
        """Stop the engine"""
        self.running = False
