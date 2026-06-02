# YogaBuddy — AI Gamified Yoga Companion 🧘‍♀️

YogaBuddy is an intelligent, gamified Yoga companion that uses real-time computer vision and machine learning to track your poses, correct your alignment, and reward your consistency. It features an interactive "Journey Map" where you progress through a sequence of poses, leveling up your skills from "Seedling 🌱" to "Enlightened 🌟".

## Architecture Overview

The platform is split into three distinct running services:
1. **Python AI Engine (Port 5000)**: Handles real-time webcam processing (MediaPipe), the ML pose detection model, TTS (Text-to-Speech), and WebSockets for real-time tracking feedback.
2. **Node.js API (Port 3001)**: Handles user authentication, profile creation, and the personalized pose journey map logic.
3. **React Frontend (Port 3000)**: The UI, displaying the glassmorphic journey map, the real-time webcam feed overlay, and onboarding workflows.

---

## Prerequisites
- **Node.js** (v16+)
- **Python** (3.9+)
- **MySQL Server** (8.0+)
- **Webcam** (for pose tracking)

---

## 🛠️ Step-by-Step Setup Guide for a New System

### 1. Database Setup (MySQL)
1. Ensure your local MySQL server is running.
2. Log into MySQL and create the database:
   ```sql
   CREATE DATABASE yogabuddy;
   USE yogabuddy;
   ```
3. Run the complete SQL schema to create all required tables and insert the master poses:
   ```bash
   mysql -u root -p yogabuddy < schema.sql
   ```

### 2. Node.js Backend API Setup
1. Open a new terminal and navigate to the `api` folder:
   ```bash
   cd api
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file inside the `api` folder with your database credentials:
   ```env
   PORT=3001
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=yogabuddy
   JWT_SECRET=super_secret_jwt_key_change_me
   ```
4. Start the Node API server:
   ```bash
   node src/index.js
   ```
   *(This must be left running on port 3001)*

### 3. Python AI Engine Setup
1. Open a new terminal and navigate to the root directory.
2. Create and activate a Python virtual environment:
   ```bash
   # Windows
   python -m venv venv
   .\venv\Scripts\activate
   
   # Mac/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install the required Python packages:
   ```bash
   pip install -r requirements.txt
   ```
4. **Configure Database**: Update your MySQL credentials inside `database.py` and `auth.py` so the Python server can read/write session tracking data.
5. **Start the Python Server**: Windows requires UTF-8 encoding for the terminal so the terminal doesn't crash when printing emojis:
   ```bash
   # On Windows Command Prompt:
   set PYTHONIOENCODING=utf-8 && python server.py
   
   # On Windows PowerShell:
   $env:PYTHONIOENCODING="utf-8"; python server.py
   
   # On Mac/Linux:
   python server.py
   ```
   *(This must be left running on port 5000)*

### 4. React Frontend Setup
1. Open a third terminal and navigate to the `frontend` folder:
   ```bash
   cd frontend
   ```
2. Install the React dependencies:
   ```bash
   npm install
   ```
3. Start the React development server:
   ```bash
   npm start
   ```
4. The application will automatically open in your browser at `http://localhost:3000`.

---

## Troubleshooting

- **"Cannot reach the server" on Login**: Ensure the Node.js API (Port 3001) is running.
- **Webcam not starting**: Ensure the Python Server (Port 5000) is running, and that your browser has granted webcam permissions.
- **Python UnicodeEncodeError**: Ensure you started the Python server with `PYTHONIOENCODING=utf-8` as instructed above.
