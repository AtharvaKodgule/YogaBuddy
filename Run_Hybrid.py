import cv2
import mediapipe as mp
import time
import numpy as np
import os
import tempfile
import io


# --- TTS IMPORTS ---
from gtts import gTTS
import pygame.mixer

# --- IMPORT ANGLE FEEDBACK ---
from Yoga_poses import generate_feedback as generate_angle_feedback

# Initialize MediaPipe
mp_drawing = mp.solutions.drawing_utils
mp_pose = mp.solutions.pose
mp_hands = mp.solutions.hands



# --- POSE LIST (28 POSES) ---
POSE_LIST = [
    "mountain_pose", "tree", "warrior_2", "triangle", "half_moon", "chair", "reverse_warrior", 
    "pyramid_pose", "cobra_pose", "camel_pose", "bow_pose", "wheel_pose", "t_pose", 
    "forward_fold", "high_lunge", "plank", "low_lunge", "standing_forward_fold", 
    "goddess_pose", "child_pose", "cow_pose", "seated_forward_fold", "bridge_pose", 
    "corpse_pose", "downdog", "ardha_chandrasana", "baddha_konasana", "natarajasana"
]

# --- ENHANCED TRANSLATIONS WITH ALL POSES ---
TRANSLATIONS = {
    'en': {
        'code': 'en',
        'name': 'English',
        'pose_names': {
            'mountain_pose': 'Mountain Pose (Tadasana)', 'tree': 'Tree Pose', 'warrior_2': 'Warrior Two',
            'triangle': 'Triangle Pose', 'half_moon': 'Half Moon', 'chair': 'Chair Pose',
            'reverse_warrior': 'Reverse Warrior', 'pyramid_pose': 'Pyramid Pose',
            'cobra_pose': 'Cobra Pose', 'camel_pose': 'Camel Pose', 'bow_pose': 'Bow Pose',
            'wheel_pose': 'Wheel Pose', 't_pose': 'T Pose', 'forward_fold': 'Forward Fold',
            'high_lunge': 'High Lunge', 'plank': 'Plank', 'low_lunge': 'Low Lunge',
            'standing_forward_fold': 'Standing Forward Fold', 'goddess_pose': 'Goddess Pose',
            'child_pose': 'Child Pose', 'cow_pose': 'Cow Pose',
            'seated_forward_fold': 'Seated Forward Fold', 'bridge_pose': 'Bridge Pose',
            'corpse_pose': 'Corpse Pose', 'downdog': 'Downward Dog',
            'ardha_chandrasana': 'Half Moon Pose', 'baddha_konasana': 'Bound Angle Pose',
            'natarajasana': 'Dancer Pose'
        },
        'PERFECT!': 'Perfect! Hold the pose.',
        'NEXT_POSE': 'Next pose.',
        'GET_READY': 'Get ready for',
        'PAUSED': 'Yoga buddy paused.',
        'RESUMED': 'Resuming yoga session.',
        'NO_PERSON': 'Please step into the frame.',
        'CORRECTION': 'Correction needed.',
        'HOLD_POSE': 'Hold for',
        'SECONDS': 'seconds',
        'WELL_DONE': 'Well done! Moving to next pose.',
        'WELCOME': 'Welcome to Yoga Buddy. Starting with'
    },
    'hi': {
        'code': 'hi',
        'name': 'हिन्दी',
        'pose_names': {
            'mountain_pose': 'पर्वतासन', 'tree': 'वृक्षासन', 'warrior_2': 'वीरभद्रासन दो',
            'triangle': 'त्रिकोणासन', 'half_moon': 'अर्ध चंद्रासन', 'chair': 'उत्कटासन',
            'downdog': 'अधोमुख श्वानासन', 'plank': 'फलकासन', 'child_pose': 'बालासन',
            'cobra_pose': 'भुजंगासन', 'bridge_pose': 'सेतु बंधासन',
            'corpse_pose': 'शवासन', 't_pose': 'टी मुद्रा',
            'ardha_chandrasana': 'अर्ध चंद्रासन', 'baddha_konasana': 'बद्ध कोणासन',
            'natarajasana': 'नटराजासन'
        },
        'PERFECT!': 'उत्तम! मुद्रा बनाए रखें।',
        'NEXT_POSE': 'अगली मुद्रा।',
        'GET_READY': 'तैयार हो जाइए',
        'PAUSED': 'योग साथी विराम पर है।',
        'RESUMED': 'योग सत्र फिर से शुरू हो रहा है।',
        'NO_PERSON': 'कृपया फ्रेम में आएं।',
        'CORRECTION': 'सुधार की जरूरत है।',
        'HOLD_POSE': 'पकड़ें',
        'SECONDS': 'सेकंड',
        'WELL_DONE': 'बहुत बढ़िया! अगली मुद्रा की ओर बढ़ रहे हैं।',
        'WELCOME': 'योग बडी में आपका स्वागत है। शुरू कर रहे हैं'
    },
    'mr': {
        'code': 'mr',
        'name': 'मराठी',
        'pose_names': {
            'mountain_pose': 'पर्वतासन', 'tree': 'वृक्षासन', 'warrior_2': 'वीरभद्रासन दोन',
            'triangle': 'त्रिकोणासन', 'half_moon': 'अर्ध चंद्रासन', 'chair': 'उत्कटासन',
            'downdog': 'अधोमुख श्वानासन', 'plank': 'फलकासन', 'child_pose': 'बालासन',
            'cobra_pose': 'भुजंगासन', 'bridge_pose': 'सेतु बंधासन',
            'corpse_pose': 'शवासन', 't_pose': 'टी मुद्रा',
            'ardha_chandrasana': 'अर्ध चंद्रासन', 'baddha_konasana': 'बद्ध कोणासन',
            'natarajasana': 'नटराजासन'
        },
        'PERFECT!': 'उत्कृष्ट! स्थिती धरून ठेवा।',
        'NEXT_POSE': 'पुढची मुद्रा।',
        'GET_READY': 'तयारी करा',
        'PAUSED': 'योग बडी थांबले आहे।',
        'RESUMED': 'योग सत्र पुन्हा सुरू करत आहोत।',
        'NO_PERSON': 'कृपया फ्रेम मध्ये या।',
        'CORRECTION': 'सुधार आवश्यक आहे।',
        'HOLD_POSE': 'धरा',
        'SECONDS': 'सेकंद',
        'WELL_DONE': 'खूप छान! पुढच्या मुद्रेकडे जात आहोत।',
        'WELCOME': 'योग बडी मध्ये स्वागत आहे। सुरुवात करत आहोत'
    }
}

# --- ENHANCED TTS SYSTEM ---
class TTSManager:
    def __init__(self):
        self.audio_initialized = False
        self.temp_dir = tempfile.gettempdir()
        self.temp_files = []  # Track all temp files for cleanup
        self.last_spoken = {"message": "", "time": 0}
        self.cooldown = 2.5  # Reduced for better responsiveness
        self.file_counter = 0
        
        # Initialize audio
        try:
            pygame.mixer.init(frequency=22050, size=-16, channels=2, buffer=512)
            self.audio_initialized = True
            print("✅ Audio system initialized")
        except pygame.error as e:
            print(f"⚠ Audio initialization failed: {e}")
            try:
                pygame.mixer.init(driver='directsound')
                self.audio_initialized = True
                print("✅ Audio initialized with directsound driver")
            except:
                print("❌ TTS disabled - audio system unavailable")
    
    def speak(self, text, lang_code='en', priority=False):
        """Generate and play TTS audio using unique temp files"""
        if not self.audio_initialized or not text:
            return
        
        # Check cooldown for non-priority messages
        current_time = time.time()
        if not priority:
            if (text == self.last_spoken["message"] and 
                current_time - self.last_spoken["time"] < self.cooldown):
                return
        
        # Stop current playback if priority message
        if priority and pygame.mixer.music.get_busy():
            pygame.mixer.music.stop()
            time.sleep(0.1)
        
        try:
            # Create unique temp file for this speech
            self.file_counter += 1
            temp_file = os.path.join(self.temp_dir, f"yoga_tts_{self.file_counter}_{int(time.time()*1000)}.mp3")
            self.temp_files.append(temp_file)
            
            # Generate TTS
            tts = gTTS(text=text, lang=lang_code, slow=False)
            
            # Save to buffer first
            fp = io.BytesIO()
            tts.write_to_fp(fp)
            fp.seek(0)
            
            # Stop mixer before file operations
            if pygame.mixer.music.get_busy():
                pygame.mixer.music.stop()
                time.sleep(0.05)
            
            # Write to unique temp file
            with open(temp_file, "wb") as f:
                f.write(fp.read())
            
            # Play audio
            pygame.mixer.music.load(temp_file)
            pygame.mixer.music.play()
            
            # Update tracking
            self.last_spoken = {"message": text, "time": current_time}
            
            # Clean up old temp files (keep last 3)
            if len(self.temp_files) > 3:
                old_file = self.temp_files.pop(0)
                try:
                    if os.path.exists(old_file):
                        os.remove(old_file)
                except:
                    pass  # File might still be in use
            
        except Exception as e:
            print(f"TTS Error: {e}")
    
    def get_pose_name(self, pose, lang_code):
        """Get translated pose name"""
        lang = TRANSLATIONS[lang_code]
        return lang['pose_names'].get(pose, pose.replace('_', ' ').title())
    
    def cleanup(self):
        """Clean up all temp files"""
        if self.audio_initialized:
            pygame.mixer.music.stop()
            time.sleep(0.2)  # Give time for file to be released
            pygame.mixer.quit()
        
        # Clean up all tracked temp files
        for temp_file in self.temp_files:
            try:
                if os.path.exists(temp_file):
                    os.remove(temp_file)
            except:
                pass  # Ignore if file is still locked

# --- GESTURE DETECTION ---
def detect_pause_gesture(results_hands, frame_h):
    """Detect open palm held up"""
    if not results_hands.multi_hand_landmarks:
        return False

    for hand_landmarks in results_hands.multi_hand_landmarks:
        wrist_y = hand_landmarks.landmark[mp_hands.HandLandmark.WRIST].y
        if wrist_y > 0.6:
            continue
        
        # Check if fingers are extended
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

# --- MAIN APPLICATION ---
def main():
    # Initialize systems
    tts = TTSManager()
    cap = cv2.VideoCapture(0)
    
    if not cap.isOpened():
        print("❌ Could not open webcam")
        return
    
    # Initialize MediaPipe
    pose = mp_pose.Pose(min_detection_confidence=0.5, min_tracking_confidence=0.5)
    hands = mp_hands.Hands(min_detection_confidence=0.7, min_tracking_confidence=0.7)
    
    # State variables
    current_pose_index = 0
    current_pose = POSE_LIST[current_pose_index]
    current_lang = 'en'
    
    is_paused = False
    last_toggle_time = 0
    toggle_cooldown = 1.0
    
    perfect_start_time = None
    perfect_hold_required = 3.0
    
    score = 0
    streak = 0
    
    last_pose_spoken = ""
    last_correction_spoken = ""
    correction_cooldown = 4.0
    last_correction_time = 0
    
    # Welcome message
    lang = TRANSLATIONS[current_lang]
    pose_name = tts.get_pose_name(current_pose, current_lang)
    tts.speak(f"{lang['WELCOME']} {pose_name}", lang['code'], priority=True)
    time.sleep(2)  # Give time for welcome message
    
    print("\n🧘 YogaBuddy Enhanced TTS Version")
    print("=" * 50)
    print("Controls:")
    print("  🖐  Hold palm up to PAUSE/RESUME")
    print("  1️⃣  English  |  2️⃣  Hindi  |  3️⃣  Marathi")
    print("  Q  Quit")
    print("=" * 50)
    
    # Main loop
    while cap.isOpened():
        success, frame = cap.read()
        if not success:
            continue
        
        frame = cv2.flip(frame, 1)
        h, w, _ = frame.shape
        image_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        
        # Process with MediaPipe
        results_hands = hands.process(image_rgb)
        results_pose = pose.process(image_rgb)
        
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
                if current_time - last_toggle_time > toggle_cooldown:
                    is_paused = not is_paused
                    last_toggle_time = current_time
                    
                    lang = TRANSLATIONS[current_lang]
                    msg = lang['PAUSED'] if is_paused else lang['RESUMED']
                    tts.speak(msg, lang['code'], priority=True)
        
        # --- PAUSE MODE ---
        if is_paused:
            overlay = frame.copy()
            cv2.rectangle(overlay, (0, 0), (w, h), (0, 0, 0), -1)
            frame = cv2.addWeighted(overlay, 0.6, frame, 0.4, 0)
            
            cv2.putText(frame, "⏸ PAUSED", (w//2 - 120, h//2 - 40),
                       cv2.FONT_HERSHEY_SIMPLEX, 2.0, (0, 255, 255), 6)
            cv2.putText(frame, "Hold hand up to RESUME", (w//2 - 200, h//2 + 40),
                       cv2.FONT_HERSHEY_SIMPLEX, 1.0, (255, 255, 255), 3)
            cv2.putText(frame, f"Language: {TRANSLATIONS[current_lang]['name']} (1/2/3)",
                       (w - 400, h - 20), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
            
            cv2.imshow("YogaBuddy Enhanced", frame)
            
            key = cv2.waitKey(1) & 0xFF
            if key == ord('1'): current_lang = 'en'
            elif key == ord('2'): current_lang = 'hi'
            elif key == ord('3'): current_lang = 'mr'
            elif key == ord('q') or key == 27: break
            
            continue
        
        # --- ACTIVE MODE ---
        
        # Announce new pose
        if current_pose != last_pose_spoken:
            lang = TRANSLATIONS[current_lang]
            pose_name = tts.get_pose_name(current_pose, current_lang)
            tts.speak(f"{lang['NEXT_POSE']} {lang['GET_READY']} {pose_name}",
                     lang['code'], priority=True)
            last_pose_spoken = current_pose
            last_correction_spoken = ""  # Reset correction tracking
        
        # Draw pose landmarks
        if results_pose.pose_landmarks:
            mp_drawing.draw_landmarks(
                frame, results_pose.pose_landmarks, mp_pose.POSE_CONNECTIONS,
                mp_drawing.DrawingSpec(color=(245, 117, 66), thickness=2, circle_radius=2),
                mp_drawing.DrawingSpec(color=(245, 66, 230), thickness=2, circle_radius=2)
            )
        
        # Generate feedback
        feedback = []
        is_perfect = False
        critical_correction = ""
        
        # Angle-based feedback
        if results_pose.pose_landmarks:
            angle_feedback = generate_angle_feedback(results_pose.pose_landmarks.landmark, current_pose)
            feedback.extend(angle_feedback)
        else:
            feedback.append((TRANSLATIONS[current_lang]['NO_PERSON'], False))
            tts.speak(TRANSLATIONS[current_lang]['NO_PERSON'], current_lang)
        
        # Check for perfect pose and corrections
        for msg, satisfied in feedback:
            if "✅ Perfect" in msg:
                is_perfect = True
            elif not satisfied and not msg.startswith("CNN:") and not msg.startswith("Stand"):
                if not critical_correction:
                    critical_correction = msg
        
        # Pose progression logic
        progress_msg = f"Hold: {perfect_hold_required:.1f}s"
        
        if is_perfect:
            if perfect_start_time is None:
                perfect_start_time = time.time()
                lang = TRANSLATIONS[current_lang]
                tts.speak(lang['PERFECT!'], lang['code'])
            
            elapsed = time.time() - perfect_start_time
            remaining = perfect_hold_required - elapsed
            
            if remaining <= 0:
                # Progress to next pose
                score += 100
                streak += 1
                
                lang = TRANSLATIONS[current_lang]
                tts.speak(lang['WELL_DONE'], lang['code'], priority=True)
                
                current_pose_index = (current_pose_index + 1) % len(POSE_LIST)
                current_pose = POSE_LIST[current_pose_index]
                perfect_start_time = None
                progress_msg = "✨ NEXT POSE! ✨"
            else:
                progress_msg = f"⏱ Hold: {remaining:.1f}s"
        else:
            if perfect_start_time is not None:
                streak = 0
            perfect_start_time = None
            
            # Speak correction (with cooldown)
            if critical_correction:
                current_time = time.time()
                if (critical_correction != last_correction_spoken or 
                    current_time - last_correction_time > correction_cooldown):
                    lang = TRANSLATIONS[current_lang]
                    tts.speak(f"{lang['CORRECTION']} {critical_correction}", lang['code'])
                    last_correction_spoken = critical_correction
                    last_correction_time = current_time
        
        # Display UI
        # Header
        cv2.putText(frame, f"Pose: {current_pose.upper().replace('_', ' ')}", 
                   (10, 35), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 0), 2)
        
        # Progress
        color = (0, 255, 0) if is_perfect else (255, 255, 0)
        cv2.putText(frame, progress_msg, (w - 300, 35),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.8, color, 2)
        
        # Feedback
        y = 70
        for msg, satisfied in feedback:
            color = (0, 200, 0) if satisfied else (0, 165, 255)
            cv2.putText(frame, msg, (10, y), cv2.FONT_HERSHEY_SIMPLEX, 0.65, color, 2)
            y += 28
        
        # Score & Streak
        cv2.putText(frame, f"Score: {score}", (10, h - 50),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
        cv2.putText(frame, f"Streak: {streak}", (250, h - 50),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2)
        
        # Language
        cv2.putText(frame, f"Lang: {TRANSLATIONS[current_lang]['name']} (1/2/3)",
                   (w - 350, h - 20), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        
        # Perfect splash
        if is_perfect and perfect_start_time:
            cv2.putText(frame, "PERFECT!", (w//2 - 150, h//2),
                       cv2.FONT_HERSHEY_SIMPLEX, 2.5, (0, 255, 0), 8, cv2.LINE_AA)
        
        cv2.imshow("YogaBuddy Enhanced", frame)
        
        # Key handling
        key = cv2.waitKey(1) & 0xFF
        if key == ord('1'): current_lang = 'en'
        elif key == ord('2'): current_lang = 'hi'
        elif key == ord('3'): current_lang = 'mr'
        elif key == ord('q') or key == 27: break
    
    # Cleanup
    cap.release()
    cv2.destroyAllWindows()
    pose.close()
    hands.close()
    tts.cleanup()
    print("\n👋 Thank you for using YogaBuddy!")

if __name__ == "__main__":
    main()