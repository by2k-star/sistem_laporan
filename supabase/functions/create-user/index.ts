import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      throw new Error('Method not allowed');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // Get the authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Unauthorized: No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');

    // Create client with user's token to verify they are admin
    const userClient = createClient(supabaseUrl, anonKey, {
      global: {
        headers: { Authorization: `Bearer ${token}` },
      },
    });

    // Verify the user is authenticated and is admin
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      throw new Error('Unauthorized: Invalid token');
    }

    // Get user's profile to check role
    const { data: profile, error: profileError } = await userClient
      .from('profiles')
      .select('*, roles(*)')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      throw new Error('User profile not found');
    }

    // Check if user is pimpinan or admin (level >= 80)
    const userRole = profile.roles as { level: number; name: string };
    if (!userRole || userRole.level < 80) {
      throw new Error('Forbidden: Only administrators can create users');
    }

    // Parse request body
    const { email, password, full_name, role_id, division_id } = await req.json();

    if (!email || !password || !full_name || !role_id) {
      throw new Error('Missing required fields: email, password, full_name, role_id');
    }

    // Create admin client to create user
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Check if user already exists
    const { data: existingUsers } = await adminClient.auth.admin.listUsers();
    const userExists = existingUsers?.users?.some(u => u.email === email);
    if (userExists) {
      throw new Error('User with this email already exists');
    }

    // Create the user
    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name,
      },
    });

    if (createError) {
      throw createError;
    }

    if (!newUser.user) {
      throw new Error('Failed to create user');
    }

    // Check if profile exists, update or insert
    const { data: existingProfile } = await adminClient
      .from('profiles')
      .select('id')
      .eq('id', newUser.user.id)
      .single();

    if (existingProfile) {
      // Update existing profile
      await adminClient
        .from('profiles')
        .update({
          full_name,
          role_id,
          division_id: division_id || null,
        })
        .eq('id', newUser.user.id);
    } else {
      // Insert new profile
      const { error: insertError } = await adminClient
        .from('profiles')
        .insert({
          id: newUser.user.id,
          email: newUser.user.email,
          full_name,
          role_id,
          division_id: division_id || null,
        });

      if (insertError) {
        console.error('Failed to insert profile:', insertError);
      }
    }

    return new Response(
      JSON.stringify({
        message: 'User created successfully',
        user: {
          id: newUser.user.id,
          email: newUser.user.email,
          full_name,
        },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err.message || 'Failed to create user';
    const status = message.includes('Unauthorized') || message.includes('Forbidden') ? 401 : 400;

    return new Response(
      JSON.stringify({ error: message }),
      { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
