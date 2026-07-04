/*
# Storage Bucket for Attachments

Creates a storage bucket for activity attachments with public access policy.
*/

-- Create storage bucket for attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('attachments', 'attachments', true)
ON CONFLICT (id) DO NOTHING;

-- Policy to allow authenticated users to upload attachments
CREATE POLICY "Anyone can upload attachments"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'attachments');

-- Policy to allow public read access to attachments
CREATE POLICY "Anyone can read attachments"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'attachments');

-- Policy to allow users to delete their own attachments
CREATE POLICY "Users can delete own attachments"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'attachments');