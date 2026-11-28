// Lazily-created Supabase client (server-side only).
//
// Key: SUPABASE_SECRET_KEY (the new "sb_secret_..." key) or, for older projects,
// the legacy SUPABASE_SERVICE_ROLE_KEY. Both bypass Row Level Security, so they
// must never be exposed to the browser.
//
// Created on first use, so a missing env var only breaks the database features
// rather than crashing every route at cold start.
const { createClient } = require('@supabase/supabase-js');

let client;

function getSupabase() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are not configured');
    }
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

module.exports = { getSupabase };
