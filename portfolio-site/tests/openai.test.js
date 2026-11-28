const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWithMocks, api } = require('./helpers');

process.env.OPENAI_API_KEY = 'sk-test';

// Fake axios: records every payload and lets each test decide how the "API" answers.
function setup(respond, env = {}) {
  const saved = {};
  for (const [k, v] of Object.entries(env)) { saved[k] = process.env[k]; process.env[k] = v; }
  const payloads = [];
  const fakeClient = {
    post: async (path, payload) => {
      payloads.push({ path, payload: JSON.parse(JSON.stringify(payload)) });
      return respond(payload, payloads.length);
    },
  };
  const openai = loadWithMocks(api('_openai.js'), { axios: { create: () => fakeClient } });
  for (const [k] of Object.entries(env)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  return { openai, payloads };
}

const reply = (content) => ({ data: { choices: [{ message: { content } }] } });
const reject400 = (message, param) => {
  const error = new Error('Request failed with status code 400');
  error.response = { status: 400, data: { error: { message, type: 'invalid_request_error', param, code: 'unsupported_parameter' } } };
  throw error;
};
const quiet = () => { const w = console.warn; console.warn = () => {}; return () => { console.warn = w; }; };

test('defaults to gpt-6.1-terra with reasoning_effort "none" and max_completion_tokens', async () => {
  const { openai, payloads } = setup(() => reply('Hello.'));
  assert.equal(openai.DEFAULT_MODEL, 'gpt-6.1-terra');
  const text = await openai.chat({
    messages: [{ role: 'user', content: 'hi' }],
    temperature: 0.9,
    max_tokens: 300,
    response_format: { type: 'json_object' },
  });
  assert.equal(text, 'Hello.');
  const sent = payloads[0].payload;
  assert.equal(payloads[0].path, '/chat/completions');
  assert.equal(sent.model, 'gpt-6.1-terra');
  assert.equal(sent.reasoning_effort, 'none');
  assert.equal(sent.max_completion_tokens, 300);
  assert.ok(!('max_tokens' in sent), 'reasoning models expect max_completion_tokens');
  assert.equal(sent.temperature, 0.9);
  assert.deepEqual(sent.response_format, { type: 'json_object' });
});

test('if the model rejects temperature, it retries without it and remembers', async () => {
  const restore = quiet();
  try {
    const { openai, payloads } = setup((payload) =>
      'temperature' in payload
        ? reject400("Unsupported value: 'temperature' does not support 0.9 with this model. Only the default (1) value is supported.", 'temperature')
        : reply('ok'));
    assert.equal(await openai.chat({ messages: [], temperature: 0.9, max_tokens: 50 }), 'ok');
    assert.equal(payloads.length, 2);
    assert.ok(!('temperature' in payloads[1].payload));
    assert.equal(payloads[1].payload.max_completion_tokens, 50); // everything else kept

    await openai.chat({ messages: [], temperature: 0.4 });
    assert.equal(payloads.length, 3, 'second call should skip temperature straight away');
    assert.ok(!('temperature' in payloads[2].payload));
  } finally { restore(); }
});

test('falls back to max_tokens if max_completion_tokens is refused, and drops reasoning_effort if refused', async () => {
  const restore = quiet();
  try {
    const { openai, payloads } = setup((payload) => {
      if ('max_completion_tokens' in payload) return reject400("Unsupported parameter: 'max_completion_tokens' is not supported with this model.", null);
      if ('reasoning_effort' in payload) return reject400("Unrecognized request argument supplied: reasoning_effort", 'reasoning_effort');
      return reply('fine');
    });
    assert.equal(await openai.chat({ messages: [], max_tokens: 120 }), 'fine');
    const last = payloads[payloads.length - 1].payload;
    assert.equal(last.max_tokens, 120);
    assert.ok(!('reasoning_effort' in last));
    assert.equal(payloads.length, 3);
  } finally { restore(); }
});

test('real errors are not retried in a loop', async () => {
  const { openai, payloads } = setup(() => reject400("Invalid value for 'messages': empty.", 'messages'));
  await assert.rejects(openai.chat({ messages: [], temperature: 0.5 }), /400/);
  assert.equal(payloads.length, 1);

  const auth = setup(() => { const e = new Error('401'); e.response = { status: 401, data: { error: { message: "Incorrect API key provided: 'temperature'" } } }; throw e; });
  await assert.rejects(auth.openai.chat({ messages: [], temperature: 0.5 }), /401/);
  assert.equal(auth.payloads.length, 1);
});

test('a complaint about a setting we did not send is not "fixed" by retrying', async () => {
  const { openai, payloads } = setup(() => reject400("Unsupported parameter: 'top_p'", 'top_p'));
  await assert.rejects(openai.chat({ messages: [] }));
  assert.equal(payloads.length, 1);
});

test('OPENAI_MODEL and OPENAI_REASONING_EFFORT override the defaults; an explicit model wins', async () => {
  const { openai, payloads } = setup(() => reply('x'), { OPENAI_MODEL: 'gpt-6-luna', OPENAI_REASONING_EFFORT: 'low' });
  await openai.chat({ messages: [] });
  assert.equal(payloads[0].payload.model, 'gpt-6-luna');
  assert.equal(payloads[0].payload.reasoning_effort, 'low');
  await openai.chat({ model: 'gpt-6.1-sol', messages: [] });
  assert.equal(payloads[1].payload.model, 'gpt-6.1-sol');
});

test('embeddings keep using text-embedding-3-large (the Pinecone index depends on it)', async () => {
  const { openai, payloads } = setup(() => ({ data: { data: [{ embedding: [0.1, 0.2] }] } }));
  assert.deepEqual(await openai.embed('hello'), [0.1, 0.2]);
  assert.deepEqual(payloads[0], { path: '/embeddings', payload: { input: 'hello', model: 'text-embedding-3-large' } });
});

test('an empty completion comes back as an empty string (callers fall back), a malformed one throws', async () => {
  let { openai } = setup(() => reply(''));
  assert.equal(await openai.chat({ messages: [] }), '');
  ({ openai } = setup(() => ({ data: {} })));
  await assert.rejects(openai.chat({ messages: [] }), /Unexpected OpenAI response shape/);
});
