-- Create app_role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles (prevents RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  email TEXT,
  display_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Trigger to create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email)
  VALUES (NEW.id, NEW.email);
  
  -- Give first user admin role, others get user role
  IF (SELECT COUNT(*) FROM public.user_roles) = 0 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Add user_id to buses for ownership
ALTER TABLE public.buses ADD COLUMN user_id UUID REFERENCES auth.users(id);

-- Add user_id to seller_profiles for ownership
ALTER TABLE public.seller_profiles ADD COLUMN user_id UUID REFERENCES auth.users(id);

-- Add user_id to buyer_personas for ownership
ALTER TABLE public.buyer_personas ADD COLUMN user_id UUID REFERENCES auth.users(id);

-- Add user_id to valuation_logs for ownership
ALTER TABLE public.valuation_logs ADD COLUMN user_id UUID REFERENCES auth.users(id);

-- RLS Policies for user_roles (only admins can manage roles)
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Drop old permissive policies on buses
DROP POLICY IF EXISTS "Allow public read on buses" ON public.buses;
DROP POLICY IF EXISTS "Allow public insert on buses" ON public.buses;
DROP POLICY IF EXISTS "Allow public update on buses" ON public.buses;
DROP POLICY IF EXISTS "Allow public delete on buses" ON public.buses;

-- New secure RLS policies for buses
CREATE POLICY "Authenticated users can read buses"
  ON public.buses FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert their own buses"
  ON public.buses FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own buses"
  ON public.buses FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can delete their own buses"
  ON public.buses FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- Drop old permissive policies on seller_profiles
DROP POLICY IF EXISTS "Allow public read on seller_profiles" ON public.seller_profiles;
DROP POLICY IF EXISTS "Allow public insert on seller_profiles" ON public.seller_profiles;
DROP POLICY IF EXISTS "Allow public update on seller_profiles" ON public.seller_profiles;
DROP POLICY IF EXISTS "Allow public delete on seller_profiles" ON public.seller_profiles;

-- New secure RLS policies for seller_profiles
CREATE POLICY "Authenticated users can read seller_profiles"
  ON public.seller_profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert their own seller_profiles"
  ON public.seller_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own seller_profiles"
  ON public.seller_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can delete their own seller_profiles"
  ON public.seller_profiles FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- Drop old permissive policies on buyer_personas
DROP POLICY IF EXISTS "Allow public read on buyer_personas" ON public.buyer_personas;
DROP POLICY IF EXISTS "Allow public insert on buyer_personas" ON public.buyer_personas;
DROP POLICY IF EXISTS "Allow public update on buyer_personas" ON public.buyer_personas;
DROP POLICY IF EXISTS "Allow public delete on buyer_personas" ON public.buyer_personas;

-- New secure RLS policies for buyer_personas
CREATE POLICY "Authenticated users can read buyer_personas"
  ON public.buyer_personas FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert their own buyer_personas"
  ON public.buyer_personas FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own buyer_personas"
  ON public.buyer_personas FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can delete their own buyer_personas"
  ON public.buyer_personas FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- Drop old permissive policies on valuation_logs
DROP POLICY IF EXISTS "Allow public read on valuation_logs" ON public.valuation_logs;
DROP POLICY IF EXISTS "Allow public insert on valuation_logs" ON public.valuation_logs;

-- New secure RLS policies for valuation_logs
CREATE POLICY "Users can read their own valuation_logs"
  ON public.valuation_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can insert their own valuation_logs"
  ON public.valuation_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Drop old permissive policies on model_versions
DROP POLICY IF EXISTS "Allow public read on model_versions" ON public.model_versions;
DROP POLICY IF EXISTS "Allow public insert on model_versions" ON public.model_versions;
DROP POLICY IF EXISTS "Allow public update on model_versions" ON public.model_versions;
DROP POLICY IF EXISTS "Allow public delete on model_versions" ON public.model_versions;

-- New secure RLS policies for model_versions (admin only for write)
CREATE POLICY "Authenticated users can read model_versions"
  ON public.model_versions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can insert model_versions"
  ON public.model_versions FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update model_versions"
  ON public.model_versions FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete model_versions"
  ON public.model_versions FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Drop old permissive policies on training_data
DROP POLICY IF EXISTS "Allow public read on training_data" ON public.training_data;
DROP POLICY IF EXISTS "Allow public insert on training_data" ON public.training_data;
DROP POLICY IF EXISTS "Allow public update on training_data" ON public.training_data;
DROP POLICY IF EXISTS "Allow public delete on training_data" ON public.training_data;

-- New secure RLS policies for training_data (admin only)
CREATE POLICY "Admins can read training_data"
  ON public.training_data FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert training_data"
  ON public.training_data FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update training_data"
  ON public.training_data FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete training_data"
  ON public.training_data FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Drop old permissive policies on training_jobs
DROP POLICY IF EXISTS "Allow public read on training_jobs" ON public.training_jobs;
DROP POLICY IF EXISTS "Allow public insert on training_jobs" ON public.training_jobs;
DROP POLICY IF EXISTS "Allow public update on training_jobs" ON public.training_jobs;

-- New secure RLS policies for training_jobs (admin only)
CREATE POLICY "Admins can read training_jobs"
  ON public.training_jobs FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert training_jobs"
  ON public.training_jobs FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update training_jobs"
  ON public.training_jobs FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));