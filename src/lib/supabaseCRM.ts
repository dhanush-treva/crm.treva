import { createClient } from '@supabase/supabase-js';

const url  = import.meta.env.VITE_CRM_SUPABASE_URL  as string;
const key  = import.meta.env.VITE_CRM_SUPABASE_KEY  as string;

if (!url || !key) {
  console.warn('[CRM] VITE_CRM_SUPABASE_URL or VITE_CRM_SUPABASE_KEY not set — add them to .env');
}

export const crmSupabase = createClient(url ?? '', key ?? '', {
  auth: { persistSession: false },
});
