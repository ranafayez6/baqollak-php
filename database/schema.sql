CREATE TABLE IF NOT EXISTS users (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(40)  NOT NULL,
    username        VARCHAR(15)  NOT NULL,
    email           VARCHAR(120) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    bio             VARCHAR(160) NOT NULL DEFAULT '',
    location        VARCHAR(40)  NOT NULL DEFAULT '',
    website         VARCHAR(100) NOT NULL DEFAULT '',
    color           CHAR(7)      NOT NULL DEFAULT '#7B5CFF',
    avatar_path     VARCHAR(255) NULL,
    verified        TINYINT(1)   NOT NULL DEFAULT 0,
    role            ENUM ('user', 'moderator', 'admin') NOT NULL DEFAULT 'user',
    suspended       TINYINT(1)   NOT NULL DEFAULT 0,
    pinned_post_id  INT UNSIGNED NULL,
    created_at      DATETIME     NOT NULL,
    UNIQUE KEY uk_users_username (username),
    UNIQUE KEY uk_users_email (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS posts (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    author_id    INT UNSIGNED NOT NULL,
    text         VARCHAR(1200) NOT NULL DEFAULT '',
    image_path   VARCHAR(255) NULL,
    audience     ENUM ('public', 'followers') NOT NULL DEFAULT 'public',
    reply_to_id  INT UNSIGNED NULL,
    quote_of_id  INT UNSIGNED NULL,
    is_reply     TINYINT(1) NOT NULL DEFAULT 0,
    is_quote     TINYINT(1) NOT NULL DEFAULT 0,
    created_at   DATETIME   NOT NULL,
    edited_at    DATETIME   NULL,
    KEY idx_posts_author (author_id),
    KEY idx_posts_created (created_at),
    CONSTRAINT fk_posts_author   FOREIGN KEY (author_id)   REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_posts_reply_to FOREIGN KEY (reply_to_id) REFERENCES posts (id) ON DELETE SET NULL,
    CONSTRAINT fk_posts_quote_of FOREIGN KEY (quote_of_id) REFERENCES posts (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS polls (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    post_id     INT UNSIGNED NOT NULL,
    ends_at     DATETIME     NOT NULL,
    UNIQUE KEY uk_polls_post (post_id),
    CONSTRAINT fk_polls_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS poll_options (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    poll_id     INT UNSIGNED NOT NULL,
    text        VARCHAR(25)  NOT NULL,
    position    TINYINT UNSIGNED NOT NULL,
    CONSTRAINT fk_options_poll FOREIGN KEY (poll_id) REFERENCES polls (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS poll_votes (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    poll_id     INT UNSIGNED NOT NULL,
    option_id   INT UNSIGNED NOT NULL,
    created_at  DATETIME     NOT NULL,
    UNIQUE KEY uk_vote_user_poll (user_id, poll_id),
    CONSTRAINT fk_votes_user   FOREIGN KEY (user_id)   REFERENCES users (id)        ON DELETE CASCADE,
    CONSTRAINT fk_votes_poll   FOREIGN KEY (poll_id)   REFERENCES polls (id)        ON DELETE CASCADE,
    CONSTRAINT fk_votes_option FOREIGN KEY (option_id) REFERENCES poll_options (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS post_likes (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    post_id     INT UNSIGNED NOT NULL,
    created_at  DATETIME     NOT NULL,
    UNIQUE KEY uk_like_user_post (user_id, post_id),
    CONSTRAINT fk_likes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_likes_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reposts (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    post_id     INT UNSIGNED NOT NULL,
    created_at  DATETIME     NOT NULL,
    UNIQUE KEY uk_repost_user_post (user_id, post_id),
    CONSTRAINT fk_reposts_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_reposts_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bookmarks (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    post_id     INT UNSIGNED NOT NULL,
    created_at  DATETIME     NOT NULL,
    UNIQUE KEY uk_bookmark_user_post (user_id, post_id),
    CONSTRAINT fk_bookmarks_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_bookmarks_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS follows (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    target_id   INT UNSIGNED NOT NULL,
    created_at  DATETIME     NOT NULL,
    UNIQUE KEY uk_follow (user_id, target_id),
    CONSTRAINT fk_follows_user   FOREIGN KEY (user_id)   REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_follows_target FOREIGN KEY (target_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blocks (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    target_id   INT UNSIGNED NOT NULL,
    created_at  DATETIME     NOT NULL,
    UNIQUE KEY uk_block (user_id, target_id),
    CONSTRAINT fk_blocks_user   FOREIGN KEY (user_id)   REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_blocks_target FOREIGN KEY (target_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mutes (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    target_id   INT UNSIGNED NOT NULL,
    created_at  DATETIME     NOT NULL,
    UNIQUE KEY uk_mute (user_id, target_id),
    CONSTRAINT fk_mutes_user   FOREIGN KEY (user_id)   REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_mutes_target FOREIGN KEY (target_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    recipient_id  INT UNSIGNED NOT NULL,
    actor_id      INT UNSIGNED NOT NULL,
    type          ENUM ('like', 'repost', 'reply', 'quote', 'follow', 'mention') NOT NULL,
    post_id       INT UNSIGNED NULL,
    is_read       TINYINT(1) NOT NULL DEFAULT 0,
    created_at    DATETIME   NOT NULL,
    KEY idx_notifications_recipient (recipient_id, created_at),
    CONSTRAINT fk_notif_recipient FOREIGN KEY (recipient_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_notif_actor     FOREIGN KEY (actor_id)     REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_notif_post      FOREIGN KEY (post_id)      REFERENCES posts (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    attempt_key VARCHAR(190) NOT NULL,
    created_at  DATETIME     NOT NULL,
    KEY idx_attempts_key (attempt_key, created_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
    id          VARCHAR(128) NOT NULL PRIMARY KEY,
    data        MEDIUMBLOB   NOT NULL,
    updated_at  INT UNSIGNED NOT NULL,
    KEY idx_sessions_updated (updated_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media (
    id          CHAR(32)     NOT NULL PRIMARY KEY,
    mime        VARCHAR(20)  NOT NULL,
    data        MEDIUMBLOB   NOT NULL,
    created_at  DATETIME     NOT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

SET @fk_exists =(SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
                  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND CONSTRAINT_NAME = 'fk_users_pinned_post');
SET @sql = IF(@fk_exists = 0,
              'ALTER TABLE users ADD CONSTRAINT fk_users_pinned_post FOREIGN KEY (pinned_post_id) REFERENCES posts (id) ON DELETE SET NULL',
              'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
