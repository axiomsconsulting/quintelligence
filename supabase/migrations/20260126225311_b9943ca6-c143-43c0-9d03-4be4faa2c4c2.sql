-- Update RLS policies to allow superusers to read admin-only tables

-- Training data: Allow superusers to read
DROP POLICY IF EXISTS "Admins can read training_data" ON public.training_data;
CREATE POLICY "Admins and superusers can read training_data"
ON public.training_data
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superuser'::app_role));

-- Training jobs: Allow superusers to read
DROP POLICY IF EXISTS "Admins can read training_jobs" ON public.training_jobs;
CREATE POLICY "Admins and superusers can read training_jobs"
ON public.training_jobs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superuser'::app_role));

-- Audit logs: Allow superusers to read
DROP POLICY IF EXISTS "Admins can read audit_logs" ON public.audit_logs;
CREATE POLICY "Admins and superusers can read audit_logs"
ON public.audit_logs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superuser'::app_role));

-- User roles: Allow superusers to view all roles (read-only)
CREATE POLICY "Superusers can view all roles"
ON public.user_roles
FOR SELECT
USING (has_role(auth.uid(), 'superuser'::app_role));