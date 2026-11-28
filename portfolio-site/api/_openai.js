// Thin OpenAI client shared by the API functions.
// - one axios instance with a request timeout
// - one quick retry on 429 / 5xx
// - one default chat model for the whole site (gpt-6.1-terra)
//
// gpt-6.1-terra is a reasoning model. Every chat call runs with
// reasoning_effort "none" (fast, no hidden "thinking" tokens) and uses
// `max_completion_tokens`, the output limit reasoning models expect. Callers
// keep passing `max_tokens`; it is translated here.
//
// If the API rejects one of the optional settings for this model (for example
// a custom temperature), the call is retried without it and that setting is
// skipped for this model from then on, so a parameter-policy change can't
// silently break the elders.
const axios = require('axios');

// Override per deployment with OPENAI_MODEL (all chat calls) or, more narrowly,
// COUNCIL_MODEL / CHAT_MODEL. OPENAI_REASONING_EFFORT: none|low|medium|high|xhigh.
const DEFAULT_MODEL = process.env.OPENAI_MODEL || 'gpt-6.1-terra';
const REASONING_EFFORT = process.env.OPENAI_REASONING_EFFORT || 'none';

// Optional settings we know how to drop or rename if the model refuses them.
const ADAPTABLE = ['temperature', 'top_p', 'reasoning_effort', 'response_format', 'max_completion_tokens', 'max_tokens'];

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

// model -> Set of settings that model has rejected (per function instance)
const rejectedByModel = new Map();

function rejectedFor(model) {
  if (!rejectedByModel.has(model)) rejectedByModel.set(model, new Set());
  return rejectedByModel.get(model);
}

function buildPayload({ model, messages, temperature, top_p, max_tokens, response_format, ...rest }) {
  const rejected = rejectedFor(model);
  const payload = { model, messages, ...rest };

  if (REASONING_EFFORT && !rejected.has('reasoning_effort')) payload.reasoning_effort = REASONING_EFFORT;
  if (max_tokens) {
    payload[rejected.has('max_completion_tokens') ? 'max_tokens' : 'max_completion_tokens'] = max_tokens;
  }
  if (temperature !== undefined && !rejected.has('temperature')) payload.temperature = temperature;
  if (top_p !== undefined && !rejected.has('top_p')) payload.top_p = top_p;
  if (response_format && !rejected.has('response_format')) payload.response_format = response_format;
  return payload;
}

// Which optional setting did a 400 complain about? null if it wasn't one of ours.
function rejectedSetting(error, payload) {
  if (!error.response || error.response.status !== 400) return null;
  const details = (error.response.data && error.response.data.error) || {};
  const message = String(details.message || '');
  const param =
    ADAPTABLE.find((name) => details.param === name) ||
    ADAPTABLE.find((name) => message.includes(`'${name}'`) || message.includes(`"${name}"`));
  return param && param in payload ? param : null;
}

// Returns the assistant message content (string, possibly empty). Throws on failure.
async function chat({ model = DEFAULT_MODEL, ...params }) {
  const resolvedModel = model || DEFAULT_MODEL;

  for (let attempt = 0; ; attempt++) {
    const payload = buildPayload({ model: resolvedModel, ...params });
    let response;
    try {
      response = await post('/chat/completions', payload);
    } catch (error) {
      const setting = attempt < ADAPTABLE.length ? rejectedSetting(error, payload) : null;
      if (!setting) throw error;

      const rejected = rejectedFor(resolvedModel);
      if (setting === 'max_tokens') rejected.delete('max_completion_tokens'); // switch back
      else rejected.add(setting);
      console.warn(`OpenAI rejected '${setting}' for ${resolvedModel}; retrying without it.`);
      continue;
    }

    const content =
      response.data && response.data.choices && response.data.choices[0] &&
      response.data.choices[0].message && response.data.choices[0].message.content;
    if (typeof content !== 'string') {
      throw new Error('Unexpected OpenAI response shape');
    }
    return content;
  }
}

// Returns the embedding vector (array of numbers). Embeddings stay on
// text-embedding-3-large: the chatbot's Pinecone index was built with it, and
// vectors from a different model would not match.
async function embed(input, model = 'text-embedding-3-large') {
  const response = await post('/embeddings', { input, model });
  return response.data.data[0].embedding;
}

// Compact, loggable description of an upstream error.
function describeError(error) {
  return (error.response && error.response.data) || error.message;
}

module.exports = { chat, embed, describeError, DEFAULT_MODEL };
