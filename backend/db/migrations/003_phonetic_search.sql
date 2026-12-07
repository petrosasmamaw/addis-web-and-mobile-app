-- 003_phonetic_search.sql
-- Spelling-tolerant product search. Trigrams miss sound-alike spellings that share no
-- three-letter run ("kabel" vs "cable"), so we also index the metaphone code of every word
-- of the title and brand ("Copper cable" -> "kpr kbl") and match the query the same way.

CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;

-- Latin words of 3+ letters -> their metaphone codes, space separated. IMMUTABLE so the
-- generated column below can use it. Schema-qualified so restores with an empty search_path work.
CREATE OR REPLACE FUNCTION phonetic_words(input text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT coalesce(string_agg(public.metaphone(w, 10), ' '), '')
  FROM regexp_split_to_table(lower(input), '[^a-z]+') AS w
  WHERE length(w) >= 3
$$;

ALTER TABLE products ADD COLUMN phonetic tsvector GENERATED ALWAYS AS (
  to_tsvector('simple', public.phonetic_words(coalesce(title, '') || ' ' || coalesce(brand, '')))
) STORED;

CREATE INDEX idx_products_phonetic ON products USING gin (phonetic);

-- A counted view bumps view_count only; that is not an edit, so it must not touch updated_at.
-- (Generated columns are not computed yet in a BEFORE trigger, so they are left out of the compare.)
CREATE OR REPLACE FUNCTION set_products_updated_at() RETURNS trigger AS $$
BEGIN
  IF (to_jsonb(NEW) - '{view_count,updated_at,search_vector,phonetic}'::text[])
     IS DISTINCT FROM (to_jsonb(OLD) - '{view_count,updated_at,search_vector,phonetic}'::text[]) THEN
    NEW.updated_at = now();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER trg_products_updated ON products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_products_updated_at();

-- Public list default sort ("newest"), published rows only.
CREATE INDEX idx_products_published_created ON products (created_at DESC) WHERE status = 'published';
