-- =====================================================================================
-- Forma — schema PostgreSQL (lato server / sincronizzazione)
--
-- Gemello di src/db/schema.ts (SQLite sul dispositivo, offline-first). Stesse tabelle e
-- stessi nomi di colonna; qui gli id restano TEXT per essere compatibili con quelli
-- generati sul telefono, i JSON diventano JSONB e i tempi TIMESTAMPTZ.
--
-- Ricerca: FTS (tsvector 'simple' senza accenti, ricerca per prefisso) + pg_trgm per la
-- tolleranza ai refusi ("mozarela" → Mozzarella). Tutti i calcoli sono deterministici:
--   e1rm()            1RM stimato (Epley/Brzycki, stesse regole di src/lib/training.ts)
--   v_workout_volume  volume di sessione Σ peso × ripetizioni
--   detect_prs()      nuovi record di una sessione rispetto alle precedenti
--   muscle_heatmap()  JSON della heatmap muscolare (stesse regole di src/lib/heatmap.ts)
-- =====================================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- unaccent() non è IMMUTABLE: wrapper per poterlo usare in colonne generate e indici
CREATE OR REPLACE FUNCTION f_unaccent(t text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, t) $$;

-- -------------------------------------------------------------------------------------
-- Utenti
-- -------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id          uuid PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- -------------------------------------------------------------------------------------
-- Alimenti: CREA/INRAN (curati), USDA FDC SR Legacy (tradotti), Open Food Facts, utente
-- -------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS foods (
  id              text PRIMARY KEY,                    -- 'crea:…' | 'usda:…' | 'off:<ean>' | 'user:…'
  barcode         text,
  name            text NOT NULL,
  brand           text,
  is_custom       boolean NOT NULL DEFAULT false,
  source          text NOT NULL CHECK (source IN ('crea', 'usda', 'openfoodfacts', 'user')),
  serving_size_g  real CHECK (serving_size_g IS NULL OR serving_size_g > 0),
  calories_100g   real NOT NULL CHECK (calories_100g >= 0),
  protein_100g    real NOT NULL DEFAULT 0,
  carbs_100g      real NOT NULL DEFAULT 0,
  fat_100g        real NOT NULL DEFAULT 0,
  fiber_100g      real,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- estensioni
  sugars_100g     real,
  sat_fat_100g    real,
  salt_100g       real,
  aliases         text NOT NULL DEFAULT '',            -- sinonimi separati da virgola
  emoji           text,
  category        text,
  portions        jsonb NOT NULL DEFAULT '[]',         -- [{"label":"1 vasetto","g":125}, …]
  image_url       text,
  nutriscore      text,
  source_ref      text,
  owner_id        uuid REFERENCES users(id) ON DELETE CASCADE,  -- solo per source = 'user'
  -- testo normalizzato (minuscolo, senza accenti) per FTS e trigrammi
  search_text     text GENERATED ALWAYS AS (
                    f_unaccent(lower(name || ' ' || aliases || ' ' || coalesce(brand, '')))
                  ) STORED,
  search_tsv      tsvector GENERATED ALWAYS AS (
                    setweight(to_tsvector('simple', f_unaccent(lower(name))), 'A') ||
                    setweight(to_tsvector('simple', f_unaccent(lower(aliases))), 'B') ||
                    setweight(to_tsvector('simple', f_unaccent(lower(coalesce(brand, '')))), 'C')
                  ) STORED
);
CREATE UNIQUE INDEX IF NOT EXISTS foods_barcode_uq ON foods (barcode) WHERE barcode IS NOT NULL AND source <> 'user';
CREATE INDEX IF NOT EXISTS foods_tsv ON foods USING gin (search_tsv);
CREATE INDEX IF NOT EXISTS foods_trgm ON foods USING gin (search_text gin_trgm_ops);

-- cache dei prodotti Open Food Facts letti online (record completo API v2)
CREATE TABLE IF NOT EXISTS cached_foods (
  barcode       text PRIMARY KEY,
  food_id       text NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
  payload       jsonb NOT NULL,
  fetched_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz NOT NULL DEFAULT now(),
  hits          integer NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS cached_foods_lru ON cached_foods (last_used_at);

CREATE TABLE IF NOT EXISTS food_logs (
  id            text PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  food_id       text NOT NULL REFERENCES foods(id),
  meal_type     text NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  amount_grams  real NOT NULL CHECK (amount_grams > 0),
  logged_at     timestamptz NOT NULL DEFAULT now(),
  log_date      date NOT NULL                          -- giorno locale dell'utente
);
CREATE INDEX IF NOT EXISTS food_logs_day ON food_logs (user_id, log_date);

/**
 * Ricerca con tolleranza ai refusi.
 * 1) prefisso su tsvector ("mozz" → mozzarella)  2) similarità a trigrammi per parola ("mozarela")
 * Punteggio = max(rank FTS, similarità) + piccolo bonus per fonte (curati > USDA > OFF).
 */
CREATE OR REPLACE FUNCTION search_foods(q text, lim integer DEFAULT 30, p_user uuid DEFAULT NULL)
RETURNS TABLE (id text, name text, brand text, source text, calories_100g real, score real)
LANGUAGE sql STABLE
AS $$
  WITH nq AS (
    SELECT f_unaccent(lower(trim(q))) AS t
  ), tq AS (
    SELECT nq.t,
           (SELECT to_tsquery('simple', string_agg(quote_literal(w) || ':*', ' & '))
              FROM regexp_split_to_table(regexp_replace(nq.t, '[^[:alnum:] ]', ' ', 'g'), '\s+') AS w
             WHERE w <> '') AS tsq
      FROM nq
  ), cand AS (
    SELECT f.*, ts_rank_cd(f.search_tsv, tq.tsq) AS r, word_similarity(tq.t, f.search_text) AS ws
      FROM foods f, tq
     WHERE (f.owner_id IS NULL OR f.owner_id = p_user)
       AND (f.search_tsv @@ tq.tsq OR tq.t <% f.search_text)
  )
  SELECT c.id, c.name, c.brand, c.source, c.calories_100g,
         (greatest(least(c.r * 10, 1), c.ws)
          + CASE c.source WHEN 'user' THEN 0.10 WHEN 'crea' THEN 0.07 WHEN 'usda' THEN 0.02 ELSE 0 END)::real AS score
    FROM cand c
   ORDER BY score DESC, length(c.name)
   LIMIT lim
$$;

-- -------------------------------------------------------------------------------------
-- Esercizi (struttura hasaneyldrm/exercises-dataset; categoria in italiano)
-- -------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS exercises (
  id                 text PRIMARY KEY,
  name               text NOT NULL,
  category           text NOT NULL CHECK (category IN ('Bilanciere', 'Manubri', 'Macchina', 'Corpo libero', 'Cavi', 'Kettlebell', 'Elastici', 'Cardio', 'Altro')),
  equipment          text,
  primary_muscle     text NOT NULL,                    -- id SVG: chest, lats, quadriceps, … o 'cardio'
  secondary_muscles  jsonb NOT NULL DEFAULT '[]',
  instructions       jsonb NOT NULL DEFAULT '[]',      -- passaggi in italiano
  animation_url      text,
  name_en            text,
  body_part          text,
  images             jsonb NOT NULL DEFAULT '[]',
  popularity         integer NOT NULL DEFAULT 0,
  is_custom          boolean NOT NULL DEFAULT false,
  owner_id           uuid REFERENCES users(id) ON DELETE CASCADE,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exercises_trgm ON exercises USING gin (f_unaccent(lower(name || ' ' || coalesce(name_en, ''))) gin_trgm_ops);

-- -------------------------------------------------------------------------------------
-- Allenamenti
-- -------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS workout_templates (
  id          text PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       text NOT NULL,
  notes       text,
  color       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS template_exercises (
  template_id  text NOT NULL REFERENCES workout_templates(id) ON DELETE CASCADE,
  position     integer NOT NULL,
  exercise_id  text NOT NULL REFERENCES exercises(id),
  target_sets  integer NOT NULL DEFAULT 3,
  target_reps  integer NOT NULL DEFAULT 10,
  PRIMARY KEY (template_id, position)
);

CREATE TABLE IF NOT EXISTS workouts (
  id                text PRIMARY KEY,
  user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  template_id       text REFERENCES workout_templates(id) ON DELETE SET NULL,
  name              text NOT NULL,
  start_time        timestamptz NOT NULL,
  end_time          timestamptz,
  duration_seconds  integer GENERATED ALWAYS AS (
                      CASE WHEN end_time IS NULL THEN NULL ELSE extract(epoch FROM end_time - start_time)::integer END
                    ) STORED,
  notes             text
);
CREATE INDEX IF NOT EXISTS workouts_time ON workouts (user_id, start_time);

CREATE TABLE IF NOT EXISTS workout_sets (
  id                 text PRIMARY KEY,
  workout_id         text NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id        text NOT NULL REFERENCES exercises(id),
  exercise_position  integer NOT NULL,
  set_index          integer NOT NULL,
  weight_kg          numeric(6, 2) CHECK (weight_kg IS NULL OR weight_kg >= 0),
  reps               integer CHECK (reps IS NULL OR reps >= 0),
  rpe                numeric(3, 1) CHECK (rpe IS NULL OR rpe BETWEEN 1 AND 10),
  set_type           text NOT NULL DEFAULT 'normal' CHECK (set_type IN ('warmup', 'normal', 'dropset', 'failure')),
  is_completed       boolean NOT NULL DEFAULT false,
  UNIQUE (workout_id, exercise_position, set_index)
);
CREATE INDEX IF NOT EXISTS workout_sets_exercise ON workout_sets (exercise_id);

CREATE TABLE IF NOT EXISTS personal_records (
  id              text PRIMARY KEY,                    -- '<workout_id>:<exercise_id>'
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id     text NOT NULL REFERENCES exercises(id),
  max_weight_kg   numeric(6, 2),
  max_volume_set  numeric(10, 2),
  max_reps        integer,
  estimated_1rm   numeric(6, 2),
  kinds           text[] NOT NULL DEFAULT '{}',        -- weight | e1rm | volume | reps
  achieved_at     timestamptz NOT NULL,
  workout_id      text REFERENCES workouts(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS personal_records_ex ON personal_records (user_id, exercise_id, achieved_at);

-- -------------------------------------------------------------------------------------
-- 1RM stimato
--   1 rep → peso · 2–10 → media Epley/Brzycki · 11–20 → Epley · >20 → NULL
--   Epley = w·(1 + r/30)      Brzycki = w·36/(37 − r)
-- -------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION e1rm(kg numeric, reps integer) RETURNS numeric
LANGUAGE sql IMMUTABLE PARALLEL SAFE
AS $$
  SELECT CASE
    WHEN kg IS NULL OR reps IS NULL OR kg <= 0 OR reps <= 0 OR reps > 20 THEN NULL
    WHEN reps = 1 THEN kg
    WHEN reps <= 10 THEN (kg * (1 + reps / 30.0) + kg * 36.0 / (37 - reps)) / 2
    ELSE kg * (1 + reps / 30.0)
  END
$$;

-- serie "di lavoro": completate, con ripetizioni, riscaldamento escluso (record e heatmap)
CREATE OR REPLACE VIEW v_work_sets AS
SELECT s.*, w.user_id, w.start_time
  FROM workout_sets s
  JOIN workouts w ON w.id = s.workout_id
 WHERE s.is_completed AND coalesce(s.reps, 0) > 0 AND s.set_type <> 'warmup';

-- volume di sessione: Σ peso × reps su tutte le serie completate (riscaldamento incluso)
CREATE OR REPLACE VIEW v_workout_volume AS
SELECT w.id AS workout_id, w.user_id, w.start_time,
       coalesce(sum(coalesce(s.weight_kg, 0) * s.reps) FILTER (WHERE s.is_completed AND s.reps > 0), 0) AS total_volume_kg,
       count(*) FILTER (WHERE s.is_completed AND s.reps > 0) AS completed_sets
  FROM workouts w
  LEFT JOIN workout_sets s ON s.workout_id = w.id
 GROUP BY w.id;

-- -------------------------------------------------------------------------------------
-- Record personali di una sessione rispetto alle sessioni PRECEDENTI dello stesso utente.
-- Un esercizio mai eseguito prima non genera record (la prima volta fissa la base).
-- -------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION detect_prs(p_workout text)
RETURNS TABLE (exercise_id text, kinds text[], max_weight_kg numeric, max_volume_set numeric, max_reps integer, estimated_1rm numeric)
LANGUAGE sql STABLE
AS $$
  WITH w AS (
    SELECT id, user_id, start_time FROM workouts WHERE id = p_workout
  ), now_b AS (
    SELECT s.exercise_id,
           max(coalesce(s.weight_kg, 0))            AS mw,
           max(coalesce(s.weight_kg, 0) * s.reps)   AS mv,
           max(s.reps)                              AS mr,
           coalesce(max(e1rm(s.weight_kg, s.reps)), 0) AS e1
      FROM v_work_sets s
     WHERE s.workout_id = p_workout
     GROUP BY s.exercise_id
  ), prev_b AS (
    SELECT s.exercise_id,
           max(coalesce(s.weight_kg, 0))            AS mw,
           max(coalesce(s.weight_kg, 0) * s.reps)   AS mv,
           max(s.reps)                              AS mr,
           coalesce(max(e1rm(s.weight_kg, s.reps)), 0) AS e1
      FROM v_work_sets s, w
     WHERE s.user_id = w.user_id AND s.workout_id <> w.id AND s.start_time < w.start_time
       AND s.exercise_id IN (SELECT exercise_id FROM now_b)
     GROUP BY s.exercise_id
  )
  SELECT n.exercise_id,
         array_remove(ARRAY[
           CASE WHEN n.mw > p.mw THEN 'weight' END,
           CASE WHEN n.e1 > p.e1 + 0.05 THEN 'e1rm' END,
           CASE WHEN n.mv > p.mv THEN 'volume' END,
           CASE WHEN n.mr > p.mr THEN 'reps' END
         ], NULL),
         n.mw, n.mv, n.mr, round(n.e1, 2)
    FROM now_b n
    JOIN prev_b p USING (exercise_id)
   WHERE n.mr > 0 AND p.mr > 0
     AND (n.mw > p.mw OR n.e1 > p.e1 + 0.05 OR n.mv > p.mv OR n.mr > p.mr)
$$;

-- salva i record rilevati (da chiamare al salvataggio della sessione); ritorna quanti sono
CREATE OR REPLACE FUNCTION save_prs(p_workout text) RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE n integer;
BEGIN
  DELETE FROM personal_records WHERE workout_id = p_workout;
  INSERT INTO personal_records (id, user_id, exercise_id, max_weight_kg, max_volume_set, max_reps, estimated_1rm, kinds, achieved_at, workout_id)
  SELECT p_workout || ':' || d.exercise_id, w.user_id, d.exercise_id, d.max_weight_kg, d.max_volume_set, d.max_reps,
         d.estimated_1rm, d.kinds, coalesce(w.end_time, w.start_time), p_workout
    FROM detect_prs(p_workout) d, workouts w
   WHERE w.id = p_workout;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END
$$;

-- -------------------------------------------------------------------------------------
-- Heatmap muscolare
--   +1 serie al muscolo primario, +0,5 a ciascun secondario (serie di lavoro completate)
--   intensità = min(1, (serie / settimane) / 20)  → 0 = grigio, 10/sett. = 0,5, 20+/sett. = 1
-- -------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION heat_color(t numeric) RETURNS text
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE
AS $$
DECLARE
  x numeric;
  a integer[];
  b integer[];
  k numeric;
  out text := '#';
BEGIN
  IF t IS NULL OR t <= 0 THEN RETURN '#262626'; END IF;
  x := least(1, t);
  IF x <= 0.5 THEN a := ARRAY[19, 43, 68];  b := ARRAY[51, 140, 237];  k := x / 0.5;
  ELSE             a := ARRAY[51, 140, 237]; b := ARRAY[157, 210, 255]; k := (x - 0.5) / 0.5;
  END IF;
  FOR i IN 1..3 LOOP
    out := out || lpad(to_hex(round(a[i] + (b[i] - a[i]) * k)::integer), 2, '0');
  END LOOP;
  RETURN out;
END
$$;

CREATE OR REPLACE FUNCTION muscle_heatmap(p_user uuid, p_days integer, p_now timestamptz DEFAULT now())
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
  WITH params AS (
    SELECT p_now - make_interval(days => p_days) AS t0, p_now AS t1, p_days / 7.0 AS weeks
  ), muscles(id) AS (
    VALUES ('chest'), ('biceps'), ('abs'), ('obliques'), ('front-delt'), ('side-delt'), ('quadriceps'), ('forearms'), ('traps'),
           ('lats'), ('upper-back'), ('rear-delt'), ('triceps'), ('glutes'), ('hamstrings'), ('calves'), ('lower-back')
  ), work AS (
    SELECT s.exercise_id, count(*)::numeric AS n
      FROM v_work_sets s, params
     WHERE s.user_id = p_user AND s.start_time >= params.t0 AND s.start_time <= params.t1
     GROUP BY s.exercise_id
  ), contrib AS (
    SELECT e.primary_muscle AS muscle, w.n AS sets
      FROM work w JOIN exercises e ON e.id = w.exercise_id
    UNION ALL
    SELECT m.muscle, 0.5 * w.n
      FROM work w
      JOIN exercises e ON e.id = w.exercise_id
      CROSS JOIN LATERAL (SELECT DISTINCT jsonb_array_elements_text(e.secondary_muscles) AS muscle) m
     WHERE m.muscle <> e.primary_muscle
  ), agg AS (
    SELECT mu.id, coalesce(sum(c.sets), 0) AS sets
      FROM muscles mu LEFT JOIN contrib c ON c.muscle = mu.id
     GROUP BY mu.id
  )
  SELECT jsonb_build_object(
           'period_days', p_days,
           'from', params.t0,
           'to', params.t1,
           'weeks', round(params.weeks, 2),
           'muscles', jsonb_object_agg(
             a.id,
             jsonb_build_object(
               'sets', round(a.sets, 1),
               'intensity', round(least(1, a.sets / params.weeks / 20), 3),
               'fill', heat_color(least(1, a.sets / params.weeks / 20))
             )
           )
         )
    FROM agg a, params
   GROUP BY params.t0, params.t1, params.weeks
$$;

-- Esempi:
--   SELECT * FROM search_foods('mozarela', 10);
--   SELECT * FROM v_workout_volume WHERE user_id = $1 ORDER BY start_time DESC;
--   SELECT save_prs('<workout_id>');
--   SELECT muscle_heatmap($1, 30);
