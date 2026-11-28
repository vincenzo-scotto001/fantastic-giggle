// GET /api/keepalive - called once a day by a Vercel cron job (see vercel.json).
//
// Supabase pauses Free-plan projects after about a week without database
// activity, and a paused project that isn't restored is eventually lost. This
// runs one tiny query a day so the database never looks idle.
const { getSupabase } = require('./_supabase');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  // If CRON_SECRET is set in Vercel, only Vercel's cron can call this.
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ ok: false });
  }

  try {
    const { error } = await getSupabase().from('council_elders').select('id').limit(1);
    if (error) throw error;
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Keep-alive query failed:', (error && error.message) || error);
    return res.status(500).json({ ok: false });
  }
};
