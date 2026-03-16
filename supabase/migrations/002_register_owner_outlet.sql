-- Migration: register_owner_outlet
-- SECURITY DEFINER so it runs as the DB owner (bypasses RLS).
-- Called client-side immediately after supabase.auth.signUp() to insert
-- the outlet row before any redirect can occur.
--
-- IMPORTANT: Parameters are in alphabetical order (p_name, p_type, p_user_id)
-- so PostgREST schema cache can match them correctly when called with named args.
--
-- Run this in Supabase SQL Editor.

DROP FUNCTION IF EXISTS register_owner_outlet(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS register_owner_outlet(TEXT, TEXT, UUID);

CREATE OR REPLACE FUNCTION register_owner_outlet(
  p_name     TEXT,
  p_type     TEXT DEFAULT 'Fine Dining',
  p_user_id  UUID DEFAULT NULL
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_outlet_id BIGINT;
BEGIN
  INSERT INTO outlets (name, type, status, owner_id)
  VALUES (p_name, p_type, 'open', p_user_id)
  RETURNING id INTO v_outlet_id;

  RETURN v_outlet_id;
END;
$$;

GRANT EXECUTE ON FUNCTION register_owner_outlet TO anon;
GRANT EXECUTE ON FUNCTION register_owner_outlet TO authenticated;
