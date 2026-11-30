/*
# Create published_apps table for Syntax0 AI Builder

1. New Tables
- `published_apps`
  - `id` (uuid, primary key)
  - `slug` (text, unique, not null) — URL-safe identifier for sharing
  - `prompt` (text, not null) — the user's generation prompt
  - `html_code` (text, not null) — the generated single-file HTML5 app
  - `author_username` (text, not null) — Telegram @username of the creator
  - `created_at` (timestamptz, default now())

2. Security
- Enable RLS on `published_apps`.
- Grant CRUD to `anon` + `authenticated` so the builder (no auth) can publish and fetch.
- All data is intentionally public/shared — published mini-apps are meant to be opened by anyone via ?app=slug.
- Four separate policies: SELECT, INSERT, UPDATE, DELETE.

3. Important Notes
- Single-tenant app with no sign-in screen; policies use `TO anon, authenticated`.
- `USING (true)` / `WITH CHECK (true)` is acceptable here because published apps are public by design.
*/

CREATE TABLE IF NOT EXISTS published_apps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  prompt text NOT NULL,
  html_code text NOT NULL,
  author_username text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE published_apps ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON published_apps TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_published_apps" ON published_apps;
CREATE POLICY "anon_select_published_apps"
ON published_apps FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_published_apps" ON published_apps;
CREATE POLICY "anon_insert_published_apps"
ON published_apps FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_published_apps" ON published_apps;
CREATE POLICY "anon_update_published_apps"
ON published_apps FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_published_apps" ON published_apps;
CREATE POLICY "anon_delete_published_apps"
ON published_apps FOR DELETE
TO anon, authenticated USING (true);
