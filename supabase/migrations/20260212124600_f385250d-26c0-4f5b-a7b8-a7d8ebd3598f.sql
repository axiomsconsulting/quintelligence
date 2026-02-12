
-- Add notification preference columns to profiles table
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS notify_email_alerts boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_weekly_digest boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS notify_price_alerts boolean NOT NULL DEFAULT true;
