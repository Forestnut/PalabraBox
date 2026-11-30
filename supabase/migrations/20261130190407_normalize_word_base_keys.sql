-- Normalize four legacy base keys to lowercase snake_case without changing word IDs.
-- Collision checks were performed first; IDs (and therefore question word_id references) remain stable.
DO $normalize$
DECLARE
  updated_count integer;
BEGIN
  UPDATE public.words
  SET base_key = CASE base_key
    WHEN 'I' THEN 'i'
    WHEN 'going to' THEN 'going_to'
    WHEN 'last week' THEN 'last_week'
    WHEN 'next week' THEN 'next_week'
  END
  WHERE base_key IN ('I', 'going to', 'last week', 'next week');

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  IF updated_count <> 4 THEN
    RAISE EXCEPTION 'Expected to normalize 4 base keys, updated %', updated_count;
  END IF;
END $normalize$;
