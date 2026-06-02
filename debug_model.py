"""
Debug script - run from project directory to inspect what labels the model knows
and test the recognition logic.
"""
import pickle, joblib
import numpy as np
from ml import read_landmarks_from_csv

print("=== Loading model ===")
model = pickle.load(open("xgboost_model.pkl", "rb"))
le    = joblib.load("label_encoder.pkl")

print(f"\n✅ Model type : {type(model).__name__}")
print(f"✅ Label classes ({len(le.classes_)}):")
for i, c in enumerate(le.classes_):
    print(f"   [{i}] '{c}'")

print("\n=== ML_POSES_MAPPING expected labels ===")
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
    'warrior_2':        'virbhadrasana',
    'tree':             'vriksasana',
    'scorpion_pose':    'vrischikasana',
    'malasana':         'malasana',
}

known = [c.lower() for c in le.classes_]
print()
for pose_id, expected in ML_POSES_MAPPING.items():
    found = expected.lower() in known
    # also try exact match
    actual_match = next((c for c in le.classes_ if c.lower() == expected.lower()), None)
    status = "✅ MATCH" if found else "❌ MISSING"
    print(f"  {status}  pose={pose_id:20s}  expected='{expected}'  actual='{actual_match}'")

print("\n=== Loading training data (first 3 rows) ===")
train_X, train_y = read_landmarks_from_csv("landmarks.csv")
print(f"Training data shape: {train_X.shape}")
print(f"Unique labels in CSV: {sorted(set(train_y))}")
print(f"Sample labels: {train_y[:5]}")
