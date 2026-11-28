// Leaderboard persistence for the Council of Elders (Supabase table: council_elders).
const { getSupabase } = require('./_supabase');

const TABLE = 'council_elders';

async function getLeaderboard() {
  const { data, error } = await getSupabase()
    .from(TABLE)
    .select('*')
    .order('points', { ascending: false });
  if (error) throw error;
  return data || [];
}

// Adds one point to an elder (creating the row on their first win).
// Same logic that used to live in the public `updatePoints` action, but it is
// now only reachable from the server-side voting step instead of being a
// free-for-all endpoint anyone could POST to.
async function awardPoint(elder) {
  const supabase = getSupabase();

  const { data: existing, error: fetchError } = await supabase
    .from(TABLE)
    .select('*')
    .eq('id', elder.id)
    .single();

  // PGRST116 = "no rows", which just means this elder has never won.
  if (fetchError && fetchError.code !== 'PGRST116') throw fetchError;

  const now = new Date().toISOString();

  if (existing) {
    const { data, error } = await supabase
      .from(TABLE)
      .update({ points: existing.points + 1, last_win: now })
      .eq('id', elder.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from(TABLE)
    .insert([{ id: elder.id, name: elder.name, points: 1, last_win: now }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

module.exports = { getLeaderboard, awardPoint };
