CREATE POLICY "Users can delete their own exploration"
ON public.user_feature_exploration
FOR DELETE
USING (auth.uid() = user_id);