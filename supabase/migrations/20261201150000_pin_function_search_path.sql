-- Pin the search_path of the three helper functions of schema v2 (Supabase security linter 0011).
-- An empty path is enough: the bodies use only pg_catalog functions and operators.
alter function public.exercise_payload_valid(public.exercise_type, jsonb) set search_path = '';
alter function public.lang_rank(text, text, text) set search_path = '';
alter function public.dialect_rank(text, text) set search_path = '';
