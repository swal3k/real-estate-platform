-- NULL always means "unknown". We never store 0 for a missing price or area.

CREATE TABLE IF NOT EXISTS listings (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  source               VARCHAR(32)  NOT NULL,
  source_id            VARCHAR(64)  NOT NULL,
  url                  VARCHAR(512) NOT NULL,
  title                VARCHAR(512) NOT NULL,
  description_clean    TEXT         NOT NULL,
  summary              TEXT         NULL,              -- AI, 2 neutral sentences
  images               JSON         NOT NULL,

  transaction          ENUM('RENT','SELL') NOT NULL,
  property_type        ENUM('FLAT','ROOM') NOT NULL,

  price_pln            INT UNSIGNED NULL,              -- rent per month, or sale price
  admin_fee_pln        INT UNSIGNED NULL,              -- "czynsz administracyjny"
  utilities_included   BOOLEAN      NULL,              -- are media part of the price?
  utilities_pln        INT UNSIGNED NULL,              -- only when the description states an amount
  total_monthly_pln    INT UNSIGNED NULL,              -- RENT: price + admin fee + known utilities
  deposit_pln          INT UNSIGNED NULL,
  price_per_m2         INT UNSIGNED NULL,

  area_m2              DECIMAL(7,2) NULL,
  rooms                TINYINT UNSIGNED NULL,
  floor                TINYINT      NULL,              -- 0 = ground floor, -1 = basement
  total_floors         TINYINT UNSIGNED NULL,
  build_year           SMALLINT     NULL,
  market               ENUM('PRIMARY','SECONDARY') NULL,
  `condition`          ENUM('new','good','to_renovate') NULL,

  has_balcony          BOOLEAN NULL,
  has_lift             BOOLEAN NULL,
  has_parking          BOOLEAN NULL,
  is_furnished         BOOLEAN NULL,
  pets_allowed         BOOLEAN NULL,
  students_welcome     BOOLEAN NULL,
  has_air_conditioning BOOLEAN NULL,
  has_garden           BOOLEAN NULL,
  neighbourhood_tags   JSON    NULL,

  city                 VARCHAR(128) NULL,
  district             VARCHAR(128) NULL,
  street               VARCHAR(255) NULL,
  lat                  DECIMAL(9,6) NULL,
  lng                  DECIMAL(9,6) NULL,
  location_exact       BOOLEAN NOT NULL DEFAULT FALSE,  -- otodom radius = 0

  advertiser_type      VARCHAR(32)  NULL,
  is_cross_listed      BOOLEAN NOT NULL DEFAULT FALSE,
  quality_score        TINYINT UNSIGNED NULL,          -- 0-100, field completeness
  quality_flags        JSON NULL,                      -- e.g. ["price_out_of_range"]
  description_conflicts JSON NULL,                     -- AI: where the text contradicts the fields
  dedupe_group_id      INT UNSIGNED NULL,
  provenance           JSON NOT NULL,                  -- field -> portal | description | ai | derived
  source_created_at    DATETIME NULL,
  scraped_at           DATETIME NOT NULL,

  UNIQUE KEY uq_source (source, source_id),
  KEY ix_search (transaction, property_type, city, total_monthly_pln),
  KEY ix_city_price (city, price_pln),
  FULLTEXT KEY ft_text (title, description_clean, district, street)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS geocode_cache (
  query       VARCHAR(255) NOT NULL PRIMARY KEY,
  lat         DECIMAL(9,6) NULL,
  lng         DECIMAL(9,6) NULL,
  label       VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Feeds the success metric: searches that end with opening a top-10 offer without editing the chips.
CREATE TABLE IF NOT EXISTS search_events (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  text              VARCHAR(1000) NULL,
  preferences       JSON NOT NULL,
  result_count      INT UNSIGNED NOT NULL,
  opened_listing_id INT UNSIGNED NULL,
  opened_rank       TINYINT UNSIGNED NULL,
  edited_chips      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS schema_migrations (
  name       VARCHAR(255) NOT NULL PRIMARY KEY,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
