
-- Create storage buckets for valuation and comparable images
INSERT INTO storage.buckets (id, name, public) VALUES ('valuation-images', 'valuation-images', true)
ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('comparable-images', 'comparable-images', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for valuation-images bucket
CREATE POLICY "Authenticated users can upload valuation images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'valuation-images' AND auth.role() = 'authenticated');

CREATE POLICY "Anyone can view valuation images"
ON storage.objects FOR SELECT
USING (bucket_id = 'valuation-images');

CREATE POLICY "Authenticated users can delete valuation images"
ON storage.objects FOR DELETE
USING (bucket_id = 'valuation-images' AND auth.role() = 'authenticated');

-- RLS policies for comparable-images bucket
CREATE POLICY "Service role can upload comparable images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'comparable-images');

CREATE POLICY "Anyone can view comparable images"
ON storage.objects FOR SELECT
USING (bucket_id = 'comparable-images');

CREATE POLICY "Service role can delete comparable images"
ON storage.objects FOR DELETE
USING (bucket_id = 'comparable-images');

-- Add image_url column to valuation_logs
ALTER TABLE public.valuation_logs ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Add image_url column to scraped_comparables
ALTER TABLE public.scraped_comparables ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Function to clean up storage images when valuation is deleted
CREATE OR REPLACE FUNCTION public.cleanup_valuation_image()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.image_url IS NOT NULL AND OLD.image_url LIKE '%valuation-images%' THEN
    -- Extract the path from the URL and delete from storage
    PERFORM storage.delete('valuation-images', 
      regexp_replace(OLD.image_url, '^.*/valuation-images/', ''));
  END IF;
  RETURN OLD;
END;
$$;

-- Function to clean up storage images when comparable is deleted
CREATE OR REPLACE FUNCTION public.cleanup_comparable_image()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.image_url IS NOT NULL AND OLD.image_url LIKE '%comparable-images%' THEN
    PERFORM storage.delete('comparable-images',
      regexp_replace(OLD.image_url, '^.*/comparable-images/', ''));
  END IF;
  RETURN OLD;
END;
$$;

-- Triggers to auto-delete images when records are removed
CREATE TRIGGER cleanup_valuation_image_trigger
BEFORE DELETE ON public.valuation_logs
FOR EACH ROW EXECUTE FUNCTION public.cleanup_valuation_image();

CREATE TRIGGER cleanup_comparable_image_trigger
BEFORE DELETE ON public.scraped_comparables
FOR EACH ROW EXECUTE FUNCTION public.cleanup_comparable_image();

-- Also cleanup on update when image_url changes
CREATE OR REPLACE FUNCTION public.cleanup_old_image_on_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.image_url IS NOT NULL AND OLD.image_url IS DISTINCT FROM NEW.image_url THEN
    IF TG_TABLE_NAME = 'valuation_logs' AND OLD.image_url LIKE '%valuation-images%' THEN
      PERFORM storage.delete('valuation-images',
        regexp_replace(OLD.image_url, '^.*/valuation-images/', ''));
    ELSIF TG_TABLE_NAME = 'scraped_comparables' AND OLD.image_url LIKE '%comparable-images%' THEN
      PERFORM storage.delete('comparable-images',
        regexp_replace(OLD.image_url, '^.*/comparable-images/', ''));
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER cleanup_valuation_image_on_update
BEFORE UPDATE ON public.valuation_logs
FOR EACH ROW EXECUTE FUNCTION public.cleanup_old_image_on_update();

CREATE TRIGGER cleanup_comparable_image_on_update
BEFORE UPDATE ON public.scraped_comparables
FOR EACH ROW EXECUTE FUNCTION public.cleanup_old_image_on_update();
