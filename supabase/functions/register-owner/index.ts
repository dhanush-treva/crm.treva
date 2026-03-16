// supabase/functions/register-owner/index.ts
//
// Handles outlet owner registration in one atomic server-side call:
//   1. Creates the Supabase Auth user (email_confirm: false → sends verification email)
//   2. Inserts the restaurant row using the service role (bypasses RLS)
//   3. Links the owner in restaurant_users
//
// Why an Edge Function?
// After signUp() the user has NO session yet (awaiting email verification),
// so auth.uid() is NULL on the client and RLS inserts are blocked.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

interface RegisterBody {
  email:       string
  password:    string
  owner_name:  string
  owner_phone: string
  rest_name:   string
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body: RegisterBody = await req.json()
    const { email, password, owner_name, owner_phone, rest_name } = body

    // Basic validation
    if (!email || !password || !rest_name || !owner_name) {
      return json({ error: 'Missing required fields' }, 400)
    }
    if (password.length < 8) {
      return json({ error: 'Password must be at least 8 characters' }, 400)
    }

    // Service-role client — full access, no RLS
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // 1. Create auth user — sends a verification email to the owner
    const { data: authData, error: authErr } = await admin.auth.admin.createUser({
      email:         email.trim().toLowerCase(),
      password,
      email_confirm: false,
      user_metadata: {
        user_type: 'outlet_owner',
        full_name: owner_name.trim(),
      },
    })

    if (authErr || !authData.user) {
      return json({ error: authErr?.message ?? 'Failed to create account' }, 400)
    }

    // 2. Insert the restaurant — service role bypasses RLS
    const { data: restaurant, error: restErr } = await admin
      .from('restaurants')
      .insert({
        name:      rest_name.trim(),
        is_active: true,
      })
      .select('id, name')
      .single()

    if (restErr || !restaurant) {
      await admin.auth.admin.deleteUser(authData.user.id)
      return json({ error: 'Failed to create restaurant: ' + restErr?.message }, 500)
    }

    // 3. Link owner in restaurant_users
    const { error: ruErr } = await admin
      .from('restaurant_users')
      .insert({
        restaurant_id: restaurant.id,
        user_id:       authData.user.id,
        role:          'owner',
        name:          owner_name.trim(),
        phone:         owner_phone?.trim() ?? '',
      })

    if (ruErr) {
      await admin.auth.admin.deleteUser(authData.user.id)
      return json({ error: 'Failed to link owner: ' + ruErr.message }, 500)
    }

    return json({
      message: 'Account created. Please check your email to verify your account before signing in.',
      restaurant,
    }, 200)

  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
