// Lazily-created Supabase client.
// Previously the client was created at module load, so a missing env var threw
// during cold start and took down every route in the file (including the
// chatbot). Now it only fails when the database is actually needed.
const { createClient } = require('@supabase/supabase-js');

let client;

function getSupabase() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not configured');
    }
    client = createClient(url, key);
  }
  return client;
}

module.exports = { getSupabase };
