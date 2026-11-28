// Council of Elders persistence (see supabase/schema.sql).
const { getSupabase } = require('./_supabase');

async function getLeaderboard() {
  const { data, error } = await getSupabase()
    .from('council_elders')
    .select('id, name, points, last_win')
    .order('points', { ascending: false });
  if (error) throw error;
  return data || [];
}

// Saves a finished debate and, when `award` is true, gives the winner one point.
// Runs as one database function, so the point is added atomically and a debate
// can only ever be counted once (replaying the same debate awards nothing).
// Returns true if a point was awarded.
async function recordDebate({ id, question, participants, transcript, closings, ballots, winner, award }) {
  const { data, error } = await getSupabase().rpc('council_record_debate', {
    p_id: id,
    p_question: question,
    p_participants: participants.map((e) => e.id),
    p_transcript: transcript.map((m) => ({ elder_id: m.elderId, content: m.content })),
    p_closings: closings,
    p_ballots: ballots,
    p_winner_id: winner ? winner.id : null,
    p_winner_name: winner ? winner.name : null,
    p_award: Boolean(award && winner),
  });
  if (error) throw error;
  return data === true;
}

module.exports = { getLeaderboard, recordDebate };
