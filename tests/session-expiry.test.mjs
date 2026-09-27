import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const result = await build({
  entryPoints: [fileURLToPath(new URL('../src/lib/api.ts', import.meta.url))],
  bundle: true, platform: 'node', format: 'esm', write: false,
  define: { 'import.meta.env.VITE_API_URL': '"http://example.test"' },
});
const { api, token, onSessionExpired } = await import(
  `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`
);

test('expired authenticated requests end the current session, but passcode errors and stale responses do not', async () => {
  const previousFetch = globalThis.fetch;
  const previousStorage = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
  };
  let expired = 0;
  const unsubscribe = onSessionExpired(() => { expired++; });
  const response = (code) => new Response(JSON.stringify({ error: 'Rejected', code, message: code }), {
    status: 401, headers: { 'Content-Type': 'application/json' },
  });
  try {
    token.set('first');
    globalThis.fetch = async () => response('TOKEN_EXPIRED');
    await assert.rejects(api.get('/cards'), (error) => error.code === 'TOKEN_EXPIRED');
    assert.equal(expired, 1);

    globalThis.fetch = async () => response('UNAUTHORIZED');
    await assert.rejects(api.get('/notes/n1/access'), (error) => error.code === 'UNAUTHORIZED');
    assert.equal(expired, 1);

    let complete;
    globalThis.fetch = () => new Promise((resolve) => { complete = resolve; });
    const pending = api.get('/cards');
    token.set('replacement');
    complete(response('TOKEN_EXPIRED'));
    await assert.rejects(pending, (error) => error.code === 'TOKEN_EXPIRED');
    assert.equal(expired, 1);
  } finally {
    unsubscribe();
    globalThis.fetch = previousFetch;
    globalThis.localStorage = previousStorage;
  }
});
