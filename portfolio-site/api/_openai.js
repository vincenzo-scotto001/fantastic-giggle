// Thin OpenAI client shared by the API functions.
// - one axios instance with a request timeout (previously: none, so a hung
//   upstream call would hang the whole serverless invocation)
// - one quick retry on 429 / 5xx
const axios = require('axios');

const client = axios.create({
  baseURL: 'https://api.openai.com/v1',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

function authHeaders() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    const err = new Error('OPENAI_API_KEY is not configured');
    err.code = 'NO_API_KEY';
    throw err;
  }
  return { Authorization: `Bearer ${key}` };
}

function isRetryable(error) {
  const status = error.response && error.response.status;
  return status === 429 || (status >= 500 && status < 600);
}

async function post(path, payload) {
  const config = { headers: authHeaders() };
  try {
    return await client.post(path, payload, config);
  } catch (error) {
    if (!isRetryable(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 400));
    return client.post(path, payload, config);
  }
}

// Returns the assistant message content (string). Throws on any failure.
async function chat({ messages, model, ...params }) {
  const response = await post('/chat/completions', { model, messages, ...params });
  const content =
    response.data && response.data.choices && response.data.choices[0] &&
    response.data.choices[0].message && response.data.choices[0].message.content;
  if (typeof content !== 'string') {
    throw new Error('Unexpected OpenAI response shape');
  }
  return content;
}

// Returns the embedding vector (array of numbers).
async function embed(input, model = 'text-embedding-3-large') {
  const response = await post('/embeddings', { input, model });
  return response.data.data[0].embedding;
}

// Compact, loggable description of an upstream error.
function describeError(error) {
  return (error.response && error.response.data) || error.message;
}

module.exports = { chat, embed, describeError };
