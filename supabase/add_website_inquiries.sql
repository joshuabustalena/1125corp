-- Inquiries sent from the public company website (/home).
--
-- A visitor is not logged in, so they cannot write to any table directly.
-- Instead the website calls submit_website_inquiry(), which checks the
-- input, limits how many can come in, saves the inquiry, and puts a
-- notification in the system for the Administrator and for the Branch
-- Manager of the branch the visitor picked.
--
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS website_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text NOT NULL,
  business_type text NOT NULL,
  business_location text NOT NULL,
  preferred_branch text,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  amount_needed numeric(12,2),
  message text,
  status text NOT NULL DEFAULT 'new',
  source_ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_website_inquiries_created_at ON website_inquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_website_inquiries_phone ON website_inquiries(phone);

-- Only the Administrator and Branch Managers can read or update inquiries.
-- Nobody can insert directly: inserts only happen inside the function below.
ALTER TABLE website_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "website_inquiries_select" ON website_inquiries;
CREATE POLICY "website_inquiries_select" ON website_inquiries FOR SELECT TO authenticated
  USING (is_admin() OR current_role_name() = 'Branch Manager');

DROP POLICY IF EXISTS "website_inquiries_update" ON website_inquiries;
CREATE POLICY "website_inquiries_update" ON website_inquiries FOR UPDATE TO authenticated
  USING (is_admin() OR current_role_name() = 'Branch Manager')
  WITH CHECK (is_admin() OR current_role_name() = 'Branch Manager');

DROP POLICY IF EXISTS "website_inquiries_delete" ON website_inquiries;
CREATE POLICY "website_inquiries_delete" ON website_inquiries FOR DELETE TO authenticated
  USING (is_admin());

CREATE OR REPLACE FUNCTION submit_website_inquiry(
  p_full_name text,
  p_phone text,
  p_business_type text,
  p_business_location text,
  p_preferred_branch text DEFAULT NULL,
  p_amount_needed numeric DEFAULT NULL,
  p_message text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_name text := btrim(regexp_replace(coalesce(p_full_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_business text := btrim(regexp_replace(coalesce(p_business_type, ''), '\s+', ' ', 'g'));
  v_location text := btrim(regexp_replace(coalesce(p_business_location, ''), '\s+', ' ', 'g'));
  v_message text := nullif(btrim(regexp_replace(coalesce(p_message, ''), '\s+', ' ', 'g')), '');
  v_branch text := nullif(btrim(coalesce(p_preferred_branch, '')), '');
  v_branch_id uuid;
  v_ip text;
  v_note text;
BEGIN
  -- +639XXXXXXXXX and 639XXXXXXXXX are stored as 09XXXXXXXXX.
  IF v_phone ~ '^639[0-9]{9}$' THEN
    v_phone := '0' || substr(v_phone, 3);
  END IF;

  IF length(v_name) NOT BETWEEN 2 AND 80
     OR v_phone !~ '^09[0-9]{9}$'
     OR length(v_business) NOT BETWEEN 2 AND 60
     OR length(v_location) NOT BETWEEN 2 AND 120
     OR length(coalesce(v_message, '')) > 500
     OR (p_amount_needed IS NOT NULL AND (p_amount_needed < 1000 OR p_amount_needed > 10000000))
     OR (v_branch IS NOT NULL AND v_branch NOT IN ('Balanga', 'Dinalupihan'))
  THEN
    RAISE EXCEPTION 'INVALID_INPUT';
  END IF;

  -- The visitor's address as the API gateway reports it; empty when the
  -- function is run from the SQL Editor.
  BEGIN
    v_ip := nullif(btrim(split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1)), '');
  EXCEPTION WHEN OTHERS THEN
    v_ip := NULL;
  END;

  -- Limits, so the form cannot be used to flood the staff with notifications:
  -- 3 a day per mobile number, 5 an hour per address, 40 an hour in total.
  IF (SELECT count(*) FROM website_inquiries WHERE phone = v_phone AND created_at > now() - interval '24 hours') >= 3
     OR (v_ip IS NOT NULL AND (SELECT count(*) FROM website_inquiries WHERE source_ip = v_ip AND created_at > now() - interval '1 hour') >= 5)
     OR (SELECT count(*) FROM website_inquiries WHERE created_at > now() - interval '1 hour') >= 40
  THEN
    RAISE EXCEPTION 'RATE_LIMIT';
  END IF;

  IF v_branch IS NOT NULL THEN
    SELECT id INTO v_branch_id FROM branches WHERE name ILIKE '%' || v_branch || '%' ORDER BY created_at LIMIT 1;
  END IF;

  INSERT INTO website_inquiries (full_name, phone, business_type, business_location, preferred_branch, branch_id, amount_needed, message, source_ip)
  VALUES (v_name, v_phone, v_business, v_location, v_branch, v_branch_id, p_amount_needed, v_message, v_ip);

  v_note := 'Website inquiry: ' || v_name || ' (' || v_phone || '), ' || v_business || ' sa ' || v_location
    || CASE WHEN p_amount_needed IS NOT NULL THEN '. Kailangan: PHP ' || to_char(p_amount_needed, 'FM999,999,999') ELSE '' END
    || CASE WHEN v_branch IS NOT NULL THEN '. Branch: ' || v_branch ELSE '' END
    || CASE WHEN v_message IS NOT NULL THEN '. Mensahe: ' || v_message ELSE '' END;

  INSERT INTO notifications (type, recipient_type, branch_id, message, channel, status, sent_at)
  VALUES ('website_inquiry', 'administrator', NULL, v_note, 'in_app', 'sent', now());

  IF v_branch_id IS NOT NULL THEN
    INSERT INTO notifications (type, recipient_type, branch_id, message, channel, status, sent_at)
    VALUES ('website_inquiry', 'branch_manager', v_branch_id, v_note, 'in_app', 'sent', now());
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION submit_website_inquiry(text, text, text, text, text, numeric, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION submit_website_inquiry(text, text, text, text, text, numeric, text) TO anon, authenticated;
