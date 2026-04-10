-- Photo capture log: binary image + metadata, timestamped per row.
-- Run once against your MySQL database (same DB as colors.sql).

CREATE TABLE IF NOT EXISTS photo_captures (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(128) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  tags JSON NOT NULL,
  image_mime VARCHAR(64) NOT NULL DEFAULT 'image/jpeg',
  image_data LONGBLOB NOT NULL,
  sampled_hex VARCHAR(7) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_photo_captures_created (created_at),
  KEY idx_photo_captures_username_created (username, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
