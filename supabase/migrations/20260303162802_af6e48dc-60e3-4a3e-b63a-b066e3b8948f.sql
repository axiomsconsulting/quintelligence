-- Add unique constraint on (language_code, translation_key) for upsert support
-- First check if it exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'translations_language_code_translation_key_key'
  ) THEN
    ALTER TABLE public.translations ADD CONSTRAINT translations_language_code_translation_key_key UNIQUE (language_code, translation_key);
  END IF;
END $$;
