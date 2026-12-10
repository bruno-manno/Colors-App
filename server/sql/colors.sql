-- Reference schema. The API creates and migrates this table on startup (server/src/index.ts).
CREATE TABLE IF NOT EXISTS colors (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_hash CHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  hex VARCHAR(7) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_colors_owner_hex (owner_hash, hex)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
