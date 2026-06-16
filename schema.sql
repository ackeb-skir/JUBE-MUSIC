-- ============================================================
--  JUBE Music Platform — Database Schema
--  Run this once in your MySQL / MariaDB database
-- ============================================================

CREATE DATABASE IF NOT EXISTS jube_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE jube_db;

-- ── Roles ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roles (
    id   TINYINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(20) NOT NULL UNIQUE   -- 'regular' | 'artist' | 'admin'
);

INSERT IGNORE INTO roles (name) VALUES ('regular'), ('artist'), ('admin');

-- ── Users ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id         INT UNSIGNED     PRIMARY KEY AUTO_INCREMENT,
    fname      VARCHAR(60)      NOT NULL,
    lname      VARCHAR(60)      NOT NULL,
    email      VARCHAR(150)     NOT NULL UNIQUE,
    password   VARCHAR(255)     NOT NULL,   -- bcrypt hash
    avatar     MEDIUMTEXT       DEFAULT NULL,
    role_id    TINYINT UNSIGNED NOT NULL DEFAULT 1,
    suspended  BOOLEAN          NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP        DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON UPDATE CASCADE
);

-- For existing databases, uncomment and run:
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended BOOLEAN NOT NULL DEFAULT FALSE;

-- ── Sessions (server-side, optional) ────────────────────────
-- Front-end uses JWT stored in localStorage; this table is
-- kept for server-side revocation if needed.
CREATE TABLE IF NOT EXISTS sessions (
    id         INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    user_id    INT UNSIGNED NOT NULL,
    token      VARCHAR(512) NOT NULL UNIQUE,
    expires_at DATETIME     NOT NULL,
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
