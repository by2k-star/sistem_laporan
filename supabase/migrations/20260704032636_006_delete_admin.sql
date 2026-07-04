/*
# Recreate Admin User with Proper Password

Delete existing admin user and recreate using proper Supabase auth.
This will be done via SQL direct manipulation.
*/

-- First delete the profile (due to foreign key constraints)
DELETE FROM public.profiles WHERE email = 'admin@sipekan.local';

-- Delete identities
DELETE FROM auth.identities WHERE user_id IN (
  SELECT id FROM auth.users WHERE email = 'admin@sipekan.local'
);

-- Delete the user
DELETE FROM auth.users WHERE email = 'admin@sipekan.local';