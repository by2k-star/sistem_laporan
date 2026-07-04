/*
# Fix Auth Schema Issue

Remove the trigger that may be causing auth schema issues.
User profiles will be managed manually via the create-user edge function.
*/

-- Drop the problematic trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Also drop the function if needed
DROP FUNCTION IF EXISTS public.handle_new_user();