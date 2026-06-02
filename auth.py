"""
auth.py — YogaBuddy Authentication Module (MySQL-backed)
All user and session data now lives in MySQL via database.py.
The flat users.json file is no longer used.
"""

import database as db

SESSION_DURATION = db.SESSION_DURATION  # re-export for backwards compat


def register_user(email: str, password: str, full_name: str):
    """
    Register a new user and return an active session token.
    Returns: (success, token_or_error, user_data)
    """
    success, error, user_id = db.create_user(email, password, full_name)
    if not success:
        return False, error, None

    token = db.create_session(user_id)
    email = email.strip().lower()
    full_name = full_name.strip()

    user_data = {
        'id':          user_id,
        'email':       email,
        'displayName': full_name,
    }
    return True, token, user_data


def login_user(email: str, password: str):
    """
    Verify credentials and create a session.
    Returns: (success, token_or_error, user_data)
    """
    success, error, user = db.verify_user(email, password)
    if not success:
        return False, error, None

    token = db.create_session(user['id'])
    user_data = {
        'id':          user['id'],
        'email':       user['email'],
        'displayName': user['full_name'],
    }
    return True, token, user_data


def validate_token(token: str):
    """
    Validate a session token.
    Returns the user dict on success, None on failure/expiry.
    """
    user = db.validate_session(token)
    if not user:
        return None
    # Return shape that server.py already expects
    return {
        'email':     user['email'],
        'full_name': user['full_name'],
        'user_id':   user['id'],
    }


def logout_user(token: str):
    """Invalidate a session token."""
    db.delete_session(token)
    return True


def get_session_user_id(token: str):
    """
    Convenience helper: return just the user_id for an active token,
    or None if the token is invalid/expired.
    """
    session = validate_token(token)
    return session['user_id'] if session else None
