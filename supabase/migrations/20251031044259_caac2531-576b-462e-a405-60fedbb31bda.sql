-- Create classification_history table
CREATE TABLE public.classification_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  email_body_snippet TEXT NOT NULL,
  classification TEXT NOT NULL CHECK (classification IN ('SPAM', 'HAM')),
  confidence NUMERIC(5,4),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for faster queries
CREATE INDEX idx_classification_history_user_id ON public.classification_history(user_id);
CREATE INDEX idx_classification_history_created_at ON public.classification_history(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.classification_history ENABLE ROW LEVEL SECURITY;

-- Create policies for authenticated users
CREATE POLICY "Users can view their own classification history" 
  ON public.classification_history 
  FOR SELECT 
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own classifications" 
  ON public.classification_history 
  FOR INSERT 
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Enable realtime for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.classification_history;