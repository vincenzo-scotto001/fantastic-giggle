// POST /api  -> "CenzGPT" chatbot (RAG over Pinecone, answers about Vincenzo)
// GET  /api?action=getLeaderboard -> Council of Elders leaderboard
//
// (routed here by vercel.json). The Council debate itself lives in api/council.js.
//
// Changes vs. the previous version:
//  - removed the dead Council handlers that were duplicated here (the client
//    uses /api/council for those) and the unauthenticated `updatePoints` action;
//    points are now awarded server-side by api/council.js
//  - interaction logging uses waitUntil() so it actually finishes after the
//    response is sent (un-awaited promises can be frozen when a serverless
//    function returns, silently dropping the log write)
//  - Supabase / Pinecone clients are created lazily
//  - removed per-request console.log of every Pinecone match
//  - input validation (type + length) and request timeouts
//  - rate limited per visitor (CHAT_QUESTIONS_PER_IP_PER_10_MIN, default 30)
const { Pinecone } = require('@pinecone-database/pinecone');
const { waitUntil } = require('@vercel/functions');
const { chat, embed, describeError, DEFAULT_MODEL } = require('./_openai');
const { applyCors, readBody } = require('./_http');
const { getSupabase } = require('./_supabase');
const { getLeaderboard } = require('./_leaderboard');
const { RATE_LIMITS, enforceRateLimits } = require('./_rate-limit');

const MAX_INPUT_LENGTH = 1000;
const CHAT_MODEL = process.env.CHAT_MODEL || DEFAULT_MODEL; // gpt-6.1-terra

const SYSTEM_PROMPT = `
                You are an assistant that answers questions based strictly on the provided context.
                - If no context is provided or the question cannot be answered with the given context, respond with:
                  "I'm sorry, I don't have enough information to answer that."
                - Do not guess or use external information beyond the provided context.
                - Use a professional and clear tone. If necessary, explain concepts in a way that a high school student can understand.
                - Keep formatting light: **bold** for a key name or fact, and a short "-" list when naming several things. No headings, tables or code blocks.
              `;

let pineconeIndex;
function getPineconeIndex() {
  if (!pineconeIndex) {
    const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
    pineconeIndex = pinecone.index(process.env.PINECONE_INDEX_NAME);
  }
  return pineconeIndex;
}

// Logs the interaction to Supabase. Never throws.
async function logInteraction(question, answer, context) {
  try {
    const { error } = await getSupabase()
      .from('Questions_and_Answers')
      .insert([
        {
          Question: question,
          Answer: answer,
          Datetime: new Date().toISOString(),
          Context: context,
        },
      ]);

    if (error) {
      console.error('Supabase Logging Error:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
    }
  } catch (error) {
    console.error('Database logging failed:', error.message || error);
  }
}

async function getContext(userInput) {
  try {
    const embedding = await embed(userInput);
    const queryResponse = await getPineconeIndex().query({
      vector: embedding,
      topK: 5,
      includeMetadata: true,
    });
    return queryResponse.matches.map((match) => match.metadata.text).join('\n\n');
  } catch (error) {
    console.error('Context retrieval error:', describeError(error));
    return ''; // Return empty context if retrieval fails
  }
}

async function handleQuestion(req, res) {
  const body = readBody(req);
  const userInput = typeof body.userInput === 'string' ? body.userInput.trim() : '';

  if (!userInput) {
    return res.status(400).json({ result: 'Please type a question.' });
  }
  if (userInput.length > MAX_INPUT_LENGTH) {
    return res
      .status(400)
      .json({ result: `Please keep your question under ${MAX_INPUT_LENGTH} characters.` });
  }

  if (!(await enforceRateLimits(req, res, [RATE_LIMITS.chatPerIp]))) return undefined;

  try {
    // Get relevant context from Pinecone
    const context = await getContext(userInput);

    // Prepare the enhanced prompt
    const enhancedPrompt = context
      ? `Context:\n${context}\n\nQuestion: ${userInput}`
      : "I'm sorry, I don't have enough information to answer that.";

    const answerText = await chat({
      model: CHAT_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: enhancedPrompt },
      ],
      max_tokens: 300,
    });

    // Log without delaying the response, but keep the function alive until done.
    waitUntil(logInteraction(userInput, answerText, context));

    return res.status(200).json({ result: answerText });
  } catch (error) {
    console.error('Error:', describeError(error));
    return res.status(500).json({ error: 'Failed to fetch response' });
  }
}

async function handleLeaderboard(res) {
  try {
    return res.status(200).json({ elders: await getLeaderboard() });
  } catch (error) {
    console.error('Error fetching leaderboard:', error.message || error);
    return res.status(200).json({ elders: [] });
  }
}

module.exports = async (req, res) => {
  applyCors(res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'POST') {
    return handleQuestion(req, res);
  }

  if (req.method === 'GET') {
    if (req.query && req.query.action === 'getLeaderboard') {
      return handleLeaderboard(res);
    }
    return res.status(404).json({ error: 'Not found' });
  }

  res.setHeader('Allow', ['POST', 'GET']);
  return res.status(405).end(`Method ${req.method} Not Allowed`);
};
