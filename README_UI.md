# YogaBuddy Enhanced - Startup Guide

## Prerequisites

Make sure you have the following installed:
- Python 3.8 or higher
- Node.js 14 or higher
- Webcam connected

## Installation

### 1. Install Python Dependencies

```bash
pip install flask flask-socketio flask-cors python-socketio eventlet opencv-python mediapipe tensorflow gtts pygame numpy
```

### 2. Install Node.js Dependencies

```bash
cd my-new-app
npm install
```

## Running the Application

### Option 1: Run Backend and Frontend Separately

**Terminal 1 - Start the Python Backend:**
```bash
python server.py
```

**Terminal 2 - Start the React Frontend (in development mode):**
```bash
cd my-new-app
npm start
```

The React app will open automatically at `http://localhost:3000`

### Option 2: Run Production Build

**Build the React app:**
```bash
cd my-new-app
npm run build
cd ..
```

**Start the server (serves both backend and frontend):**
```bash
python server.py
```

Then open `http://localhost:5000` in your browser.

## Features

- **Real-time Video Feed**: Live webcam stream with MediaPipe pose landmarks overlay
- **Pose Detection**: CNN-based pose classification with angle-based feedback
- **Multi-language Support**: English, Hindi, and Marathi
- **Interactive Controls**: 
  - Pause/Resume via button or hand gesture (open palm)
  - Language selection
- **Real-time Feedback**: Color-coded feedback messages (green for correct, orange for corrections)
- **Progress Tracking**: Score, streak, and hold timer
- **Visual Feedback**: "PERFECT!" splash when pose is correct

## Troubleshooting

### Backend Issues

- **Webcam not detected**: Make sure your webcam is connected and not being used by another application
- **Model not found**: Run `train_model.py` first to generate `yoga_cnn_model.h5`
- **Port 5000 already in use**: Change the port in `server.py`

### Frontend Issues

- **Cannot connect to server**: Make sure the Python backend is running on `http://localhost:5000`
- **Video feed not showing**: Check browser console for errors and ensure the backend is streaming video

## Controls

- **Pause/Resume**: Click the button or hold your palm up (hand gesture)
- **Language**: Click on the language buttons (🇬🇧 English, 🇮🇳 हिंदी, 🇮🇳 मराठी)
- **Quit**: Close the browser tab and stop the Python server (Ctrl+C)

## Architecture

- **Backend**: Flask + Flask-SocketIO for WebSocket communication and MJPEG video streaming
- **Frontend**: React with Socket.IO client for real-time updates
- **Engine**: Refactored `Run_Hybrid.py` into `Run_Hybrid_Engine.py` for modular use
- **Communication**: WebSocket for bidirectional state updates, HTTP for video streaming

Enjoy your yoga practice! 🧘‍♀️🧘‍♂️
