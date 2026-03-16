// supabase/functions/create-staff-user/index.ts
// Runs server-side with the service role key.
// Called by the outlet owner when adding a new staff member.
// Uses admin.createUser() with email_confirm: true so staff
// can log in immediately without any email verification.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

interface CreateStaffBody {
  email:     string;
  password:  string;
  name:      string;
  role:      string;
  section?:  string;
  phone?:    string;
  emp_id?:   string;
  pin?:      string;   // default PIN the owner assigns (4 digits). Falls back to '0000'
  outlet_id: number;
}

Deno.serve(async (req: Request) => {
  // ── CORS preflight ────────────────────────────────────────────────────────
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // ── 1. Verify the caller is an authenticated outlet owner ─────────────
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return json({ error: 'Missing Authorization header' }, 401)
    }

    // Anon client scoped to the caller's JWT (to verify their identity)
    const callerClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )
    const { data: { user: caller }, error: callerErr } = await callerClient.auth.getUser()
    if (callerErr || !caller) {
      return json({ error: 'Unauthorized' }, 401)
    }

    // ── 2. Service-role client (full access, no RLS) ──────────────────────
    const adminClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // ── 3. Parse + validate body ──────────────────────────────────────────
    const body: CreateStaffBody = await req.json()
    const { email, password, name, role, section, phone, emp_id, outlet_id } = body
    const pin = body.pin ?? '0000'

    if (!email || !password || !name || !role || !outlet_id) {
      return json({ error: 'Missing required fields: email, password, name, role, outlet_id' }, 400)
    }
    if (password.length < 6) {
      return json({ error: 'Password must be at least 6 characters' }, 400)
    }

    // ── 4. Verify the caller actually owns this outlet ────────────────────
    const { data: outlet, error: outletErr } = await adminClient
      .from('outlets')
      .select('id, name')
      .eq('id', outlet_id)
      .eq('owner_id', caller.id)
      .maybeSingle()

    if (outletErr || !outlet) {
      return json({ error: 'Forbidden: you do not own this outlet' }, 403)
    }

    // ── 5. Create the Supabase Auth user — email_confirm: true means ──────
    //       no verification email is sent and the account is active immediately
    const { data: authData, error: createErr } = await adminClient.auth.admin.createUser({
      email:         email.trim().toLowerCase(),
      password,
      email_confirm: true,                             // ← skip verification
      user_metadata: {
        full_name:  name.trim(),
        user_type:  'staff',
        outlet_id,
      },
    })

    if (createErr || !authData.user) {
      // If the email already exists in auth, surface a clear message
      const msg = createErr?.message ?? 'Failed to create auth user'
      return json({ error: msg }, 400)
    }

    // ── 6. Hash the default PIN via pgcrypto RPC ─────────────────────────
    const { data: pinHash, error: hashErr } = await adminClient.rpc('hash_pin', { pin })
    if (hashErr || !pinHash) {
      // Clean up the auth user we just created so there's no orphan
      await adminClient.auth.admin.deleteUser(authData.user.id)
      return json({ error: 'Failed to hash PIN' }, 500)
    }

    // ── 7. Insert into the staff table ────────────────────────────────────
    const avatar = name.trim().split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()

    const { data: staffRow, error: staffErr } = await adminClient
      .from('staff')
      .insert({
        outlet_id,
        name:        name.trim(),
        role,
        section:     section  || null,
        phone:       phone    || null,
        email:       email.trim().toLowerCase(),
        emp_id:      emp_id   || null,
        avatar,
        pin_hash:    pinHash,
        auth_user_id: authData.user.id,
        is_active:   true,
      })
      .select()
      .single()

    if (staffErr) {
      // Clean up the auth user so there's no orphan record
      await adminClient.auth.admin.deleteUser(authData.user.id)
      return json({ error: staffErr.message }, 500)
    }

    return json({ staff: staffRow }, 200)

  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})

// ── Helper ────────────────────────────────────────────────────────────────────
function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
