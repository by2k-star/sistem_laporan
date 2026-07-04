/*
# Create Admin User

Creates an admin user with credentials:
- Email: admin@sipekan.local
- Password: Admin123!
*/

-- Check if user exists first
DO $$
DECLARE
  user_id uuid;
  admin_role_id uuid;
BEGIN
  -- Get admin role ID
  SELECT id INTO admin_role_id FROM public.roles WHERE name = 'admin' LIMIT 1;
  
  -- Check if admin user already exists
  SELECT id INTO user_id FROM auth.users WHERE email = 'admin@sipekan.local';
  
  -- Only create if doesn't exist
  IF user_id IS NULL THEN
    -- Insert user
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      created_at,
      updated_at,
      raw_app_meta_data,
      raw_user_meta_data,
      is_sso_user,
      aud,
      role
    ) VALUES (
      gen_random_uuid(),
      '00000000-0000-0000-0000-000000000000',
      'admin@sipekan.local',
      crypt('Admin123!', gen_salt('bf')),
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"Administrator"}',
      false,
      'authenticated',
      'authenticated'
    ) RETURNING id INTO user_id;
    
    -- Create identity
    INSERT INTO auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    ) VALUES (
      gen_random_uuid(),
      user_id,
      'admin@sipekan.local',
      jsonb_build_object('sub', user_id::text, 'email', 'admin@sipekan.local'),
      'email',
      now(),
      now(),
      now()
    );
    
    -- Update profile to admin role
    UPDATE public.profiles 
    SET role_id = admin_role_id, full_name = 'Administrator'
    WHERE id = user_id;
    
    RAISE NOTICE 'Admin user created successfully: admin@sipekan.local';
  ELSE
    RAISE NOTICE 'Admin user already exists';
  END IF;
END $$;