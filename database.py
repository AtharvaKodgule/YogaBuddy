"""
database.py -- YogaBuddy MySQL Database Layer (Flask/Python side)
Handles workout session tracking and user history for the real-time engine.

NOTE: The canonical schema (users, poses, gamification, etc.) is managed by
schema.sql and the Node.js API. This module only owns the three lightweight
tables it needs for real-time session tracking:
  - workout_sessions
  - user_stats
  - sessions  (legacy token sessions, kept for backward compatibility)

It uses `users.user_id` (VARCHAR/UUID) as the FK target -- matching schema.sql.
"""

import mysql.connector
from mysql.connector import pooling, Error
import time
import secrets
from werkzeug.security import generate_password_hash, check_password_hash

# -- Connection Config --------------------------------------------------------
DB_CONFIG = {
    'host':      'localhost',
    'port':      3306,
    'user':      'root',
    'password':  'Ak@758822',
    'database':  'yogabuddy',
    'charset':   'utf8mb4',
    'collation': 'utf8mb4_unicode_ci',
    'autocommit': True,
}

SESSION_DURATION = 24 * 60 * 60  # 24 hours in seconds

# -- Connection Pool ----------------------------------------------------------
_pool = None

def get_pool():
    """Return the singleton connection pool, creating it if needed."""
    global _pool
    if _pool is None:
        _pool = pooling.MySQLConnectionPool(
            pool_name='yogabuddy_pool',
            pool_size=5,
            **DB_CONFIG
        )
    return _pool

def get_conn():
    """Get a connection from the pool."""
    return get_pool().get_connection()

# -- Schema Bootstrap --------------------------------------------------------
# These DDL statements are ADDITIVE to schema.sql.
# They reference users.user_id (VARCHAR(36)) which schema.sql defines.
# All use IF NOT EXISTS so they are safe to run repeatedly.
SCHEMA_SQL = [
    # Legacy token sessions (used by auth.py for Flask-side validation)
    """
    CREATE TABLE IF NOT EXISTS sessions (
        id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        token      VARCHAR(64)  NOT NULL UNIQUE,
        user_id    VARCHAR(36)  NOT NULL,
        created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME     NOT NULL,
        INDEX idx_token   (token),
        INDEX idx_user_id (user_id),
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """,

    # Lightweight workout tracking (real-time engine)
    """
    CREATE TABLE IF NOT EXISTS workout_sessions (
        id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id      VARCHAR(36)  NOT NULL,
        pose_id      VARCHAR(100) NOT NULL,
        display_name VARCHAR(150) NOT NULL,
        started_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME     NULL,
        hold_time    FLOAT        NOT NULL DEFAULT 0,
        score_earned INT          NOT NULL DEFAULT 0,
        streak       INT          NOT NULL DEFAULT 0,
        status       ENUM('started','completed','abandoned') NOT NULL DEFAULT 'started',
        INDEX idx_user_id  (user_id),
        INDEX idx_pose_id  (pose_id),
        INDEX idx_started  (started_at),
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """,

    # Aggregated stats per user (updated on each completion)
    """
    CREATE TABLE IF NOT EXISTS user_stats (
        user_id         VARCHAR(36)  NOT NULL PRIMARY KEY,
        total_sessions  INT          NOT NULL DEFAULT 0,
        total_score     INT          NOT NULL DEFAULT 0,
        best_streak     INT          NOT NULL DEFAULT 0,
        total_hold_time FLOAT        NOT NULL DEFAULT 0,
        favourite_pose  VARCHAR(100) NULL,
        updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
                                     ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """,
]

def init_db():
    """
    Ensure the yogabuddy database exists, then create supplemental tables.
    Safe to call on every server start -- uses IF NOT EXISTS throughout.
    """
    try:
        # Step 1: Create database if it doesn't exist
        cfg = {k: v for k, v in DB_CONFIG.items() if k != 'database'}
        conn = mysql.connector.connect(**cfg)
        cur  = conn.cursor()
        cur.execute(
            "CREATE DATABASE IF NOT EXISTS yogabuddy "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        )
        cur.execute("USE yogabuddy")
        conn.commit()
        cur.close()
        conn.close()

        # Step 2: Create supplemental tables through the pool
        conn = get_conn()
        cur  = conn.cursor()
        for ddl in SCHEMA_SQL:
            try:
                cur.execute(ddl)
            except Error as ddl_err:
                # Table already exists with different structure -- skip gracefully
                print(f"[WARN] database.py DDL skipped: {ddl_err}")
        cur.close()
        conn.close()

        print("[OK] MySQL: yogabuddy schema ready")
        return True

    except Error as e:
        print(f"[ERROR] MySQL init error: {e}")
        return False

# -- User Management (legacy -- new auth handled by Node.js API) --------------

def create_user(email: str, password: str, full_name: str):
    """
    Legacy create_user for Flask auth.py compatibility.
    Returns (success: bool, error_msg: str | None, user_id: str | None)
    """
    import uuid
    email     = email.strip().lower()
    full_name = full_name.strip()

    if not email or not password or not full_name:
        return False, 'All fields are required', None
    if len(password) < 6:
        return False, 'Password must be at least 6 characters', None

    try:
        conn = get_conn()
        cur  = conn.cursor()

        cur.execute("SELECT user_id FROM users WHERE email = %s", (email,))
        if cur.fetchone():
            cur.close(); conn.close()
            return False, 'Email already registered', None

        user_id   = str(uuid.uuid4())
        pw_hash   = generate_password_hash(password)
        cur.execute(
            "INSERT INTO users (user_id, email, display_name, password_hash) "
            "VALUES (%s, %s, %s, %s)",
            (user_id, email, full_name, pw_hash)
        )
        cur.execute(
            "INSERT IGNORE INTO user_gamification (user_id) VALUES (%s)",
            (user_id,)
        )
        cur.execute(
            "INSERT INTO user_stats (user_id) VALUES (%s) "
            "ON DUPLICATE KEY UPDATE user_id = user_id",
            (user_id,)
        )
        cur.close()
        conn.close()
        return True, None, user_id

    except Error as e:
        print(f"create_user error: {e}")
        return False, 'Registration failed', None


def verify_user(email: str, password: str):
    """
    Verify credentials.
    Returns (success: bool, error_msg: str | None, user_row: dict | None)
    """
    email = email.strip().lower()
    if not email or not password:
        return False, 'Email and password required', None

    try:
        conn = get_conn()
        cur  = conn.cursor(dictionary=True)
        cur.execute(
            "SELECT user_id, email, display_name, password_hash "
            "FROM users WHERE email = %s",
            (email,)
        )
        user = cur.fetchone()
        if not user or not check_password_hash(user['password_hash'], password):
            cur.close(); conn.close()
            return False, 'Invalid email or password', None

        cur.execute(
            "UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE user_id = %s",
            (user['user_id'],)
        )
        cur.close()
        conn.close()
        return True, None, user

    except Error as e:
        print(f"verify_user error: {e}")
        return False, 'Login failed', None


def get_user_by_id(user_id: str):
    """Fetch a user row by primary key."""
    try:
        conn = get_conn()
        cur  = conn.cursor(dictionary=True)
        cur.execute(
            "SELECT user_id, email, display_name, created_at, last_login "
            "FROM users WHERE user_id = %s",
            (user_id,)
        )
        row = cur.fetchone()
        cur.close()
        conn.close()
        return row
    except Error:
        return None

# -- Session Management (legacy token sessions) -------------------------------

def create_session(user_id: str) -> str:
    """Create a DB-backed session token."""
    token      = secrets.token_urlsafe(32)
    expires_at = time.strftime(
        '%Y-%m-%d %H:%M:%S',
        time.localtime(time.time() + SESSION_DURATION)
    )
    try:
        conn = get_conn()
        cur  = conn.cursor()
        cur.execute(
            "INSERT INTO sessions (token, user_id, expires_at) VALUES (%s, %s, %s)",
            (token, user_id, expires_at)
        )
        cur.close()
        conn.close()
    except Error as e:
        print(f"create_session error: {e}")
    return token


def validate_session(token: str):
    """
    Validate a session token.
    Returns the user dict if valid, None otherwise.
    """
    try:
        conn = get_conn()
        cur  = conn.cursor(dictionary=True)
        cur.execute(
            """
            SELECT u.user_id, u.email, u.display_name
            FROM sessions s
            JOIN users u ON u.user_id = s.user_id
            WHERE s.token = %s AND s.expires_at > CURRENT_TIMESTAMP
            """,
            (token,)
        )
        user = cur.fetchone()
        cur.close()
        conn.close()
        return user
    except Error:
        return None


def delete_session(token: str):
    """Delete (logout) a session by token."""
    try:
        conn = get_conn()
        cur  = conn.cursor()
        cur.execute("DELETE FROM sessions WHERE token = %s", (token,))
        cur.close()
        conn.close()
    except Error as e:
        print(f"delete_session error: {e}")


def purge_expired_sessions():
    """Remove all expired sessions."""
    try:
        conn = get_conn()
        cur  = conn.cursor()
        cur.execute("DELETE FROM sessions WHERE expires_at <= CURRENT_TIMESTAMP")
        deleted = cur.rowcount
        cur.close()
        conn.close()
        if deleted:
            print(f"[DB] Purged {deleted} expired session(s)")
    except Error as e:
        print(f"purge_expired_sessions error: {e}")

# -- Workout History ----------------------------------------------------------

def log_session_start(user_id: str, pose_id: str, display_name: str) -> int:
    """
    Insert a new workout_sessions row when a user begins a pose.
    Returns the new row id.
    """
    try:
        conn = get_conn()
        cur  = conn.cursor()
        cur.execute(
            "INSERT INTO workout_sessions (user_id, pose_id, display_name, status) "
            "VALUES (%s, %s, %s, 'started')",
            (user_id, pose_id, display_name)
        )
        row_id = cur.lastrowid
        cur.close()
        conn.close()
        return row_id
    except Error as e:
        print(f"log_session_start error: {e}")
        return 0


def log_session_complete(session_row_id: int, hold_time: float,
                         score_earned: int, streak: int, user_id: str,
                         pose_id: str):
    """Mark a workout session as completed and update user stats."""
    try:
        conn = get_conn()
        cur  = conn.cursor()

        cur.execute(
            """
            UPDATE workout_sessions
            SET completed_at = CURRENT_TIMESTAMP,
                hold_time    = %s,
                score_earned = %s,
                streak       = %s,
                status       = 'completed'
            WHERE id = %s
            """,
            (hold_time, score_earned, streak, session_row_id)
        )

        cur.execute(
            """
            INSERT INTO user_stats
                (user_id, total_sessions, total_score, best_streak,
                 total_hold_time, favourite_pose)
            VALUES (%s, 1, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
                total_sessions  = total_sessions  + 1,
                total_score     = total_score     + VALUES(total_score),
                best_streak     = GREATEST(best_streak, VALUES(best_streak)),
                total_hold_time = total_hold_time + VALUES(total_hold_time)
            """,
            (user_id, score_earned, streak, hold_time, pose_id)
        )
        cur.close()
        conn.close()
    except Error as e:
        print(f"log_session_complete error: {e}")


def log_session_abandoned(session_row_id: int):
    """Mark a session as abandoned (user disconnected early)."""
    try:
        conn = get_conn()
        cur  = conn.cursor()
        cur.execute(
            "UPDATE workout_sessions SET status = 'abandoned' WHERE id = %s",
            (session_row_id,)
        )
        cur.close()
        conn.close()
    except Error as e:
        print(f"log_session_abandoned error: {e}")

# -- Analytics Queries -------------------------------------------------------

def get_user_history(user_id: str, limit: int = 20):
    """Return recent completed workout sessions for a user."""
    try:
        conn = get_conn()
        cur  = conn.cursor(dictionary=True)
        cur.execute(
            """
            SELECT pose_id, display_name, started_at, completed_at,
                   hold_time, score_earned, streak
            FROM workout_sessions
            WHERE user_id = %s AND status = 'completed'
            ORDER BY completed_at DESC
            LIMIT %s
            """,
            (user_id, limit)
        )
        rows = cur.fetchall()
        for r in rows:
            if r.get('started_at'):
                r['started_at'] = r['started_at'].isoformat()
            if r.get('completed_at'):
                r['completed_at'] = r['completed_at'].isoformat()
        cur.close()
        conn.close()
        return rows
    except Error as e:
        print(f"get_user_history error: {e}")
        return []


def get_user_stats(user_id: str):
    """Return the aggregated stats row for a user."""
    try:
        conn = get_conn()
        cur  = conn.cursor(dictionary=True)
        cur.execute(
            "SELECT * FROM user_stats WHERE user_id = %s",
            (user_id,)
        )
        row = cur.fetchone()
        cur.close()
        conn.close()
        if row and row.get('updated_at'):
            row['updated_at'] = row['updated_at'].isoformat()
        return row or {}
    except Error as e:
        print(f"get_user_stats error: {e}")
        return {}
