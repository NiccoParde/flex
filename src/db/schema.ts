/**
 * Schema SQLite del client (offline-first).
 * Stesso schema per i tre file di database:
 *   - ref.sqlite   → seed in sola lettura distribuito con l'app (alimenti generici + libreria esercizi)
 *   - pack.sqlite  → pacchetto opzionale scaricabile (prodotti confezionati italiani da Open Food Facts)
 *   - main.sqlite  → dati dell'utente (diario, allenamenti, record, cache OFF, cibi/esercizi personali)
 * Questo file è importato sia dal worker del browser sia dagli script Node di build (type stripping).
 */

export const SCHEMA_VERSION = 1

/** Cibi + indici full-text (FTS5 parole intere/prefissi + FTS5 trigram per la tolleranza ai refusi) */
export const FOODS_SQL = /* sql */ `
CREATE TABLE IF NOT EXISTS foods (
  id              TEXT PRIMARY KEY,
  barcode         TEXT,
  name            TEXT NOT NULL,
  brand           TEXT,
  is_custom       INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
  source          TEXT NOT NULL CHECK (source IN ('crea', 'usda', 'openfoodfacts', 'user')),
  serving_size_g  REAL CHECK (serving_size_g IS NULL OR serving_size_g > 0),
  calories_100g   REAL NOT NULL CHECK (calories_100g >= 0),
  protein_100g    REAL NOT NULL DEFAULT 0,
  carbs_100g      REAL NOT NULL DEFAULT 0,
  fat_100g        REAL NOT NULL DEFAULT 0,
  fiber_100g      REAL,
  created_at      INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  -- estensioni per l'interfaccia italiana
  sugars_100g     REAL,
  sat_fat_100g    REAL,
  salt_100g       REAL,
  aliases         TEXT NOT NULL DEFAULT '',
  emoji           TEXT,
  category        TEXT,
  portions_json   TEXT NOT NULL DEFAULT '[]',
  image_url       TEXT,
  nutriscore      TEXT,
  source_ref      TEXT
);
CREATE INDEX IF NOT EXISTS foods_barcode ON foods(barcode) WHERE barcode IS NOT NULL;

CREATE VIRTUAL TABLE IF NOT EXISTS foods_fts USING fts5(
  name, aliases, brand,
  content = 'foods', content_rowid = 'rowid',
  tokenize = 'unicode61 remove_diacritics 2', prefix = '2 3'
);
CREATE VIRTUAL TABLE IF NOT EXISTS foods_tri USING fts5(
  txt, content = '', contentless_delete = 1,
  tokenize = 'trigram remove_diacritics 1'
);

CREATE TRIGGER IF NOT EXISTS foods_ai AFTER INSERT ON foods BEGIN
  INSERT INTO foods_fts(rowid, name, aliases, brand) VALUES (new.rowid, new.name, new.aliases, coalesce(new.brand, ''));
  INSERT INTO foods_tri(rowid, txt) VALUES (new.rowid, new.name || ' ' || new.aliases || ' ' || coalesce(new.brand, ''));
END;
CREATE TRIGGER IF NOT EXISTS foods_ad AFTER DELETE ON foods BEGIN
  INSERT INTO foods_fts(foods_fts, rowid, name, aliases, brand) VALUES ('delete', old.rowid, old.name, old.aliases, coalesce(old.brand, ''));
  DELETE FROM foods_tri WHERE rowid = old.rowid;
END;
CREATE TRIGGER IF NOT EXISTS foods_au AFTER UPDATE ON foods BEGIN
  INSERT INTO foods_fts(foods_fts, rowid, name, aliases, brand) VALUES ('delete', old.rowid, old.name, old.aliases, coalesce(old.brand, ''));
  DELETE FROM foods_tri WHERE rowid = old.rowid;
  INSERT INTO foods_fts(rowid, name, aliases, brand) VALUES (new.rowid, new.name, new.aliases, coalesce(new.brand, ''));
  INSERT INTO foods_tri(rowid, txt) VALUES (new.rowid, new.name || ' ' || new.aliases || ' ' || coalesce(new.brand, ''));
END;
`

/** Libreria esercizi (struttura hasaneyldrm/exercises-dataset) */
export const EXERCISES_SQL = /* sql */ `
CREATE TABLE IF NOT EXISTS exercises (
  id                      TEXT PRIMARY KEY,
  name                    TEXT NOT NULL,
  category                TEXT NOT NULL,
  equipment               TEXT,
  primary_muscle          TEXT NOT NULL,
  secondary_muscles_json  TEXT NOT NULL DEFAULT '[]',
  instructions_json       TEXT NOT NULL DEFAULT '[]',
  animation_url           TEXT,
  -- estensioni
  name_en                 TEXT,
  body_part               TEXT,
  images_json             TEXT NOT NULL DEFAULT '[]',
  legacy_id               TEXT,
  popularity              INTEGER NOT NULL DEFAULT 0,
  is_custom               INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
  created_at              INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE VIRTUAL TABLE IF NOT EXISTS exercises_fts USING fts5(
  name, name_en,
  content = 'exercises', content_rowid = 'rowid',
  tokenize = 'unicode61 remove_diacritics 2', prefix = '2 3'
);
CREATE TRIGGER IF NOT EXISTS exercises_ai AFTER INSERT ON exercises BEGIN
  INSERT INTO exercises_fts(rowid, name, name_en) VALUES (new.rowid, new.name, coalesce(new.name_en, ''));
END;
CREATE TRIGGER IF NOT EXISTS exercises_ad AFTER DELETE ON exercises BEGIN
  INSERT INTO exercises_fts(exercises_fts, rowid, name, name_en) VALUES ('delete', old.rowid, old.name, coalesce(old.name_en, ''));
END;
CREATE TRIGGER IF NOT EXISTS exercises_au AFTER UPDATE ON exercises BEGIN
  INSERT INTO exercises_fts(exercises_fts, rowid, name, name_en) VALUES ('delete', old.rowid, old.name, coalesce(old.name_en, ''));
  INSERT INTO exercises_fts(rowid, name, name_en) VALUES (new.rowid, new.name, coalesce(new.name_en, ''));
END;
`

/** Dati utente (solo main.sqlite) */
export const USER_SQL = /* sql */ `
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);

CREATE TABLE IF NOT EXISTS cached_foods (
  barcode       TEXT PRIMARY KEY,
  food_id       TEXT NOT NULL,
  payload_json  TEXT NOT NULL,
  fetched_at    INTEGER NOT NULL,
  last_used_at  INTEGER NOT NULL,
  hits          INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS cached_foods_lru ON cached_foods(last_used_at);

CREATE TABLE IF NOT EXISTS food_logs (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL DEFAULT 'local',
  food_id       TEXT NOT NULL REFERENCES foods(id),
  meal_type     TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  amount_grams  REAL NOT NULL CHECK (amount_grams > 0),
  logged_at     INTEGER NOT NULL,
  log_date      TEXT NOT NULL,
  slot          TEXT
);
CREATE INDEX IF NOT EXISTS food_logs_day ON food_logs(user_id, log_date);

CREATE TABLE IF NOT EXISTS workout_templates (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL DEFAULT 'local',
  title       TEXT NOT NULL,
  notes       TEXT,
  created_at  INTEGER NOT NULL,
  color       TEXT,
  icon        TEXT,
  activity    TEXT
);
CREATE TABLE IF NOT EXISTS template_exercises (
  template_id  TEXT NOT NULL REFERENCES workout_templates(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  exercise_id  TEXT NOT NULL,
  target_sets  INTEGER NOT NULL DEFAULT 3,
  target_reps  INTEGER NOT NULL DEFAULT 10,
  target_sec   INTEGER,
  target_km    REAL,
  rest_sec     INTEGER,
  PRIMARY KEY (template_id, position)
);

CREATE TABLE IF NOT EXISTS workouts (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL DEFAULT 'local',
  template_id       TEXT REFERENCES workout_templates(id) ON DELETE SET NULL,
  name              TEXT NOT NULL,
  start_time        INTEGER NOT NULL,
  end_time          INTEGER,
  duration_seconds  INTEGER,
  notes             TEXT,
  total_volume_kg   REAL NOT NULL DEFAULT 0,
  icon              TEXT,
  photos            TEXT,
  photo_fx          TEXT,
  activity          TEXT,
  kcal              INTEGER
);
CREATE INDEX IF NOT EXISTS workouts_time ON workouts(user_id, start_time);

CREATE TABLE IF NOT EXISTS workout_exercises (
  workout_id   TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  exercise_id  TEXT NOT NULL,
  note         TEXT,
  rest_sec     INTEGER,
  PRIMARY KEY (workout_id, position)
);

CREATE TABLE IF NOT EXISTS workout_sets (
  id                 TEXT PRIMARY KEY,
  workout_id         TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id        TEXT NOT NULL,
  exercise_position  INTEGER NOT NULL,
  set_index          INTEGER NOT NULL,
  weight_kg          REAL,
  reps               INTEGER,
  rpe                REAL CHECK (rpe IS NULL OR (rpe >= 1 AND rpe <= 10)),
  set_type           TEXT NOT NULL DEFAULT 'normal' CHECK (set_type IN ('warmup', 'normal', 'dropset', 'failure')),
  is_completed       INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
  completed_at       INTEGER,
  duration_sec       INTEGER,
  distance_km        REAL
);
CREATE INDEX IF NOT EXISTS workout_sets_workout ON workout_sets(workout_id);
CREATE INDEX IF NOT EXISTS workout_sets_exercise ON workout_sets(exercise_id);

CREATE TABLE IF NOT EXISTS personal_records (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL DEFAULT 'local',
  exercise_id     TEXT NOT NULL,
  max_weight_kg   REAL,
  max_volume_set  REAL,
  max_reps        INTEGER,
  estimated_1rm   REAL,
  achieved_at     INTEGER NOT NULL,
  workout_id      TEXT REFERENCES workouts(id) ON DELETE CASCADE,
  kinds           TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS personal_records_ex ON personal_records(user_id, exercise_id, achieved_at);

CREATE TABLE IF NOT EXISTS packs (
  id            TEXT PRIMARY KEY,
  version       TEXT NOT NULL,
  file          TEXT NOT NULL,
  products      INTEGER NOT NULL,
  bytes         INTEGER NOT NULL,
  sha256        TEXT NOT NULL,
  installed_at  INTEGER NOT NULL
);
`

export const META_SQL = `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);`

/** schema completo di un database utente */
export const MAIN_SCHEMA = FOODS_SQL + EXERCISES_SQL + USER_SQL
/** schema del seed / del pacchetto */
export const REF_SCHEMA = FOODS_SQL + EXERCISES_SQL + META_SQL
