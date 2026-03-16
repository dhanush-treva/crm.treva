-- Migration: add hash_pin() helper
-- Run this in Supabase SQL Editor BEFORE deploying the create-staff-user edge function.
-- The edge function calls this RPC to hash the staff member's default PIN.

CREATE OR REPLACE FUNCTION hash_pin(pin TEXT)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT crypt(pin, gen_salt('bf'));
$$;

-- Allow the service_role (used by edge functions) to call this
GRANT EXECUTE ON FUNCTION hash_pin TO service_role;
