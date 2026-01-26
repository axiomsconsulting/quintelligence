-- Allow users to update their own valuation logs
CREATE POLICY "Users can update their own valuation_logs" 
ON public.valuation_logs 
FOR UPDATE 
USING ((auth.uid() = user_id) OR has_role(auth.uid(), 'admin'::app_role));