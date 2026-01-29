-- Ensure model_versions deletes cascade to training_jobs
ALTER TABLE public.training_jobs
  DROP CONSTRAINT IF EXISTS training_jobs_model_version_id_fkey;

ALTER TABLE public.training_jobs
  ADD CONSTRAINT training_jobs_model_version_id_fkey
  FOREIGN KEY (model_version_id)
  REFERENCES public.model_versions(id)
  ON DELETE CASCADE;