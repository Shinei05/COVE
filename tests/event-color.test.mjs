import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/utils/eventColor.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2020 },
});
const { eventColor } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('event color uses blue for new and older events without a chosen color', () => {
  assert.equal(eventColor({ calendarId: 'personal', color: '#c0392f' }), '#c0392f');
  assert.equal(eventColor({ calendarId: 'personal', color: null }), '#2563c9');
  assert.equal(eventColor({ calendarId: 'personal' }), '#2563c9');
  assert.equal(eventColor({ calendarId: 'other', color: null }), '#2563c9');
});
