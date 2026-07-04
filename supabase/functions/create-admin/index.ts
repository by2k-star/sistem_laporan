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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Check if admin user already exists
    const { data: { users } } = await supabase.auth.admin.listUsers();
    const adminExists = users?.some(u => u.email === 'admin@sipekan.local');

    if (adminExists) {
      return new Response(
        JSON.stringify({
          message: 'Admin user already exists',
          email: 'admin@sipekan.local',
          password: 'Admin123!'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create admin user using Supabase Admin API (proper way)
    const { data, error } = await supabase.auth.admin.createUser({
      email: 'admin@sipekan.local',
      password: 'Admin123!',
      email_confirm: true,
      user_metadata: {
        full_name: 'Administrator',
      },
    });

    if (error) {
      throw error;
    }

    if (!data.user) {
      throw new Error('Failed to create user');
    }

    // Get admin role ID
    const { data: roleData } = await supabase
      .from('roles')
      .select('id')
      .eq('name', 'admin')
      .single();

    if (roleData) {
      // Update the profile with admin role
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          role_id: roleData.id,
          full_name: 'Administrator'
        })
        .eq('id', data.user.id);

      if (updateError) {
        console.error('Failed to update profile:', updateError);
      }
    }

    return new Response(
      JSON.stringify({
        message: 'Admin user created successfully',
        email: 'admin@sipekan.local',
        password: 'Admin123!',
        note: 'Please login with these credentials'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || 'Failed to create admin user' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
