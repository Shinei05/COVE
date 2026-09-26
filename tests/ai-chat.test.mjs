import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

async function loadModule(path) {
  const result = await build({ entryPoints: [fileURLToPath(new URL(path, import.meta.url))],
    bundle: true, platform: 'node', format: 'esm', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const { chatContext, saveAiChat, loadAiChat, clearAiChat } = await loadModule('../src/lib/aiChatHistory.ts');
const { chatCompletion } = await loadModule('../src/lib/ollamaClient.ts');

test('AI chat belongs to the signed-in session and pending changes do not survive reload as actionable', () => {
  const data = new Map();
  const previousWindow = globalThis.window;
  globalThis.window = { sessionStorage: {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  } };
  try {
    saveAiChat('user-a', [{ id: 'turn-1', prompt: 'Clear my cards', reply: 'I found two.',
      actionSummaries: ['Delete card: Task A', 'Delete card: Task B'], status: 'proposed' }]);
    assert.equal(loadAiChat('user-b').length, 0);
    const restored = loadAiChat('user-a');
    assert.equal(restored[0].status, 'not_applied');
    assert.equal(restored[0].reply, 'I found two.');
    clearAiChat();
    assert.equal(loadAiChat('user-a').length, 0);
  } finally { globalThis.window = previousWindow; }
});

test('follow-up context labels proposed actions as not applied', () => {
  const messages = chatContext([{ id: 'turn-1', prompt: 'Delete the overdue task', reply: 'I found it.',
    actionSummaries: ['Delete card: Task A'], status: 'not_applied' }]);
  assert.deepEqual(messages.map((message) => message.role), ['user', 'assistant']);
  assert.match(messages[1].content, /proposed but not applied/);
  assert.match(messages[1].content, /Task A/);
});

test('Ollama receives prior turns between the fresh system prompt and follow-up', async () => {
  const originalFetch = globalThis.fetch;
  let sent;
  globalThis.fetch = async (_url, init) => {
    sent = JSON.parse(init.body);
    return { ok: true, json: async () => ({ message: { role: 'assistant', content: '{"message":"Done"}' } }) };
  };
  try {
    await chatCompletion('http://localhost:11434', 'test-model', 'Current workspace', 'What about tomorrow?', undefined,
      [{ role: 'user', content: 'What is due today?' }, { role: 'assistant', content: 'One card is due.' }]);
    assert.deepEqual(sent.messages.map((message) => message.role), ['system', 'user', 'assistant', 'user']);
    assert.equal(sent.messages[0].content, 'Current workspace');
    assert.equal(sent.messages[3].content, 'What about tomorrow?');
  } finally { globalThis.fetch = originalFetch; }
});
