-- ============================================================
-- YogaBuddy — Full MySQL 8.0+ Schema
-- Requires MySQL 8.0.13+ (expression defaults via DEFAULT (UUID()))
-- Run: mysql -u root -p < schema.sql
-- ⚠  This DROP block migrates from the old Python-backend schema.
-- ============================================================

CREATE DATABASE IF NOT EXISTS yogabuddy
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE yogabuddy;

-- ── Drop in reverse-dependency order ─────────────────────────
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS user_pose_map;
DROP TABLE IF EXISTS user_sequences;
DROP TABLE IF EXISTS user_badges;
DROP TABLE IF EXISTS user_gamification;
DROP TABLE IF EXISTS practice_sessions;
DROP TABLE IF EXISTS user_pose_progress;
DROP TABLE IF EXISTS user_profile;
DROP TABLE IF EXISTS daily_challenges;
-- Legacy Python-backend tables
DROP TABLE IF EXISTS workout_sessions;
DROP TABLE IF EXISTS user_stats;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS badges;
DROP TABLE IF EXISTS poses;
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- LAYER 0 — Master Reference
-- ============================================================

CREATE TABLE poses (
    pose_id              VARCHAR(60)   NOT NULL,
    sanskrit             VARCHAR(100)  NOT NULL,
    english              VARCHAR(100)  NOT NULL,
    description          TEXT,
    difficulty           ENUM('Beginner','Intermediate','Advanced') NOT NULL,
    benefit_tags         JSON          NOT NULL,
    contraindications    JSON          NOT NULL,
    avg_duration_seconds INT           DEFAULT 300,
    created_at           TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (pose_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE badges (
    badge_id      VARCHAR(60)   NOT NULL,
    name          VARCHAR(100)  NOT NULL,
    description   TEXT,
    icon_key      VARCHAR(60),
    trigger_type  ENUM('pose_mastered','streak','level_up','category_complete','special') NOT NULL,
    trigger_value VARCHAR(100),
    xp_reward     INT           DEFAULT 0,
    created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (badge_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE daily_challenges (
    challenge_date DATE          NOT NULL,
    pose_id        VARCHAR(60)   NOT NULL,
    xp_multiplier  DECIMAL(3,1)  DEFAULT 2.0,
    created_at     TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (challenge_date),
    CONSTRAINT fk_dc_pose FOREIGN KEY (pose_id) REFERENCES poses (pose_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- LAYER 1 — Identity
-- ============================================================

CREATE TABLE users (
    user_id              CHAR(36)      NOT NULL DEFAULT (UUID()),
    email                VARCHAR(255)  NOT NULL,
    password_hash        VARCHAR(255)              COMMENT 'NULL when auth_provider = google',
    display_name         VARCHAR(100),
    avatar_url           VARCHAR(500),
    auth_provider        ENUM('email','google')    DEFAULT 'email',
    is_verified          BOOLEAN                   DEFAULT FALSE,
    refresh_token_hash   VARCHAR(255),
    created_at           TIMESTAMP                 DEFAULT CURRENT_TIMESTAMP,
    last_login           TIMESTAMP     NULL,
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- LAYER 2 — Physical Profile
-- ============================================================

CREATE TABLE user_profile (
    user_id              CHAR(36)      NOT NULL,
    height_cm            DECIMAL(5,1),
    weight_kg            DECIMAL(5,1),
    age                  TINYINT UNSIGNED,
    gender               ENUM('male','female','non_binary','prefer_not_to_say'),
    fitness_level        ENUM('beginner','moderate','active'),
    flexibility_level    TINYINT       CHECK (flexibility_level BETWEEN 1 AND 5),
    experience_years     ENUM('none','less_than_1','one_to_three','three_plus'),
    primary_goal         ENUM('weight_loss','stress_relief','strength','flexibility','balance'),
    health_conditions    JSON          DEFAULT (JSON_ARRAY()),
    available_minutes    TINYINT       DEFAULT 20,
    preferred_units      ENUM('metric','imperial') DEFAULT 'metric',
    profile_completed_at TIMESTAMP     NULL,
    last_recalculated_at TIMESTAMP     NULL,
    updated_at           TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- LAYER 3 — Progress & Activity
-- ============================================================

CREATE TABLE user_pose_progress (
    progress_id    CHAR(36)    NOT NULL DEFAULT (UUID()),
    user_id        CHAR(36)    NOT NULL,
    pose_id        VARCHAR(60) NOT NULL,
    attempts       INT         DEFAULT 0,
    mastery_level  TINYINT     DEFAULT 0,
    is_unlocked    BOOLEAN     DEFAULT FALSE,
    is_favourite   BOOLEAN     DEFAULT FALSE,
    last_practiced TIMESTAMP   NULL,
    PRIMARY KEY (progress_id),
    UNIQUE KEY uq_user_pose (user_id, pose_id),
    INDEX idx_user_progress (user_id, mastery_level),
    CONSTRAINT fk_upp_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_upp_pose FOREIGN KEY (pose_id) REFERENCES poses (pose_id),
    CONSTRAINT chk_mastery CHECK (mastery_level BETWEEN 0 AND 3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE practice_sessions (
    session_id          CHAR(36)    NOT NULL DEFAULT (UUID()),
    user_id             CHAR(36)    NOT NULL,
    pose_id             VARCHAR(60) NOT NULL,
    duration_seconds    INT         NOT NULL DEFAULT 0,
    feedback_score      TINYINT,
    xp_earned           INT         DEFAULT 0,
    was_daily_challenge BOOLEAN     DEFAULT FALSE,
    completed_at        TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (session_id),
    INDEX idx_user_sessions (user_id, completed_at),
    CONSTRAINT fk_ps_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_ps_pose FOREIGN KEY (pose_id) REFERENCES poses (pose_id),
    CONSTRAINT chk_feedback CHECK (feedback_score BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- LAYER 4 — Gamification State
-- ============================================================

CREATE TABLE user_gamification (
    user_id                  CHAR(36)   NOT NULL,
    total_xp                 INT        DEFAULT 0,
    current_level            TINYINT    DEFAULT 1,
    current_streak           SMALLINT   DEFAULT 0,
    longest_streak           SMALLINT   DEFAULT 0,
    streak_shield_available  BOOLEAN    DEFAULT FALSE,
    last_activity_date       DATE,
    updated_at               TIMESTAMP  DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_gam_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE user_badges (
    id         CHAR(36)    NOT NULL DEFAULT (UUID()),
    user_id    CHAR(36)    NOT NULL,
    badge_id   VARCHAR(60) NOT NULL,
    earned_at  TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_user_badge (user_id, badge_id),
    CONSTRAINT fk_ub_user  FOREIGN KEY (user_id)  REFERENCES users  (user_id)  ON DELETE CASCADE,
    CONSTRAINT fk_ub_badge FOREIGN KEY (badge_id) REFERENCES badges (badge_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE user_sequences (
    sequence_id     CHAR(36)     NOT NULL DEFAULT (UUID()),
    user_id         CHAR(36)     NOT NULL,
    name            VARCHAR(100) NOT NULL,
    pose_ids        JSON         NOT NULL,
    auto_difficulty ENUM('Beginner','Intermediate','Advanced'),
    times_completed INT          DEFAULT 0,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (sequence_id),
    CONSTRAINT fk_seq_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================
-- LAYER 5 — Personalised Map
-- ============================================================

CREATE TABLE user_pose_map (
    id                CHAR(36)     NOT NULL DEFAULT (UUID()),
    user_id           CHAR(36)     NOT NULL,
    pose_id           VARCHAR(60)  NOT NULL,
    priority_score    DECIMAL(5,2) DEFAULT 0,
    recommended_order INT,
    is_recommended    BOOLEAN      DEFAULT FALSE,
    is_locked         BOOLEAN      DEFAULT TRUE,
    reason_tags       JSON         DEFAULT (JSON_ARRAY()),
    warning_message   VARCHAR(255),
    recalculated_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_user_map_pose (user_id, pose_id),
    INDEX idx_user_map_order (user_id, recommended_order),
    CONSTRAINT fk_upm_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_upm_pose FOREIGN KEY (pose_id) REFERENCES poses (pose_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
