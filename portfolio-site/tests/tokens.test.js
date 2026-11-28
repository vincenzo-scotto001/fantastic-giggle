const test = require('node:test');
const assert = require('node:assert/strict');

process.env.COUNCIL_SECRET = 'test-secret';
const tokens = require('../api/_tokens');

test('a debate token round-trips and carries question, order and id', () => {
  const token = tokens.createDebateToken({ id: 'd1', question: 'Q?', order: [3, 8, 22] });
  const payload = tokens.verifyDebateToken(token);
  assert.equal(payload.id, 'd1');
  assert.equal(payload.q, 'Q?');
  assert.deepEqual(payload.o, [3, 8, 22]);
});

test('tampered, malformed or expired tokens are rejected', () => {
  const token = tokens.createDebateToken({ id: 'd1', question: 'Q?', order: [3, 8, 22] });
  const [body, sig] = token.split('.');

  const forgedBody = Buffer.from(JSON.stringify({ v: 1, id: 'd1', q: 'Q?', o: [1, 2], exp: 9999999999 })).toString('base64url');
  assert.equal(tokens.verifyDebateToken(`${forgedBody}.${sig}`), null); // swapped elders
  assert.equal(tokens.verifyDebateToken(`${body}.${sig.slice(0, -2)}xx`), null);
  assert.equal(tokens.verifyDebateToken(`${body}.${sig}.extra`), null);
  assert.equal(tokens.verifyDebateToken('garbage'), null);
  assert.equal(tokens.verifyDebateToken(undefined), null);
  assert.equal(tokens.verifyDebateToken(123), null);

  const expired = tokens.createDebateToken({ id: 'd1', question: 'Q?', order: [3, 8], ttlSeconds: -1 });
  assert.equal(tokens.verifyDebateToken(expired), null);
});

test('a token signed with a different secret is rejected', () => {
  const token = tokens.createDebateToken({ id: 'd1', question: 'Q?', order: [3, 8] });
  process.env.COUNCIL_SECRET = 'another-secret';
  try {
    assert.equal(tokens.verifyDebateToken(token), null);
  } finally {
    process.env.COUNCIL_SECRET = 'test-secret';
  }
});

test('transcript signatures detect any edit, reorder, or other debate', () => {
  const mac = tokens.transcriptMac('d1', ['a', 'b']);
  assert.equal(tokens.verifyTranscript('d1', ['a', 'b'], mac), true);
  assert.equal(tokens.verifyTranscript('d1', ['a', 'B'], mac), false);
  assert.equal(tokens.verifyTranscript('d1', ['b', 'a'], mac), false);
  assert.equal(tokens.verifyTranscript('d1', ['a'], mac), false);
  assert.equal(tokens.verifyTranscript('d2', ['a', 'b'], mac), false);
  assert.equal(tokens.verifyTranscript('d1', ['a', 'b'], undefined), false);
});

test('falls back to a key derived from OPENAI_API_KEY when COUNCIL_SECRET is unset', () => {
  delete process.env.COUNCIL_SECRET;
  process.env.OPENAI_API_KEY = 'sk-test';
  try {
    const token = tokens.createDebateToken({ id: 'd1', question: 'Q?', order: [3, 8] });
    assert.ok(tokens.verifyDebateToken(token));
    assert.notEqual(tokens.hashIdentifier('1.2.3.4'), '1.2.3.4');
    assert.equal(tokens.hashIdentifier('1.2.3.4'), tokens.hashIdentifier('1.2.3.4'));
    delete process.env.OPENAI_API_KEY;
    assert.throws(() => tokens.createDebateToken({ id: 'd1', question: 'Q?', order: [3, 8] }), /COUNCIL_SECRET/);
  } finally {
    process.env.COUNCIL_SECRET = 'test-secret';
  }
});
