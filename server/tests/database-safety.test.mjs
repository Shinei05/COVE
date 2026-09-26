import assert from 'node:assert/strict';
import test from 'node:test';
import { dropTestSchemaSql, testDatabaseConfig } from './database-safety.mjs';

test('requires an explicit local test database and rejects connection overrides', () => {
  for (const value of [
    undefined, '', 'invalid',
    'https://localhost/cove_test',
    'postgresql://db.example.com/cove_test',
    'postgresql://localhost/production',
    'postgresql://localhost/cove_test?schema=public',
    'postgresql://localhost/cove_test?host=db.example.com',
    'postgresql://localhost/cove_test#fragment',
  ]) {
    assert.throws(() => testDatabaseConfig(value));
  }
});

test('allocates a different disposable schema for every run', () => {
  const first = testDatabaseConfig('postgresql://postgres:postgres@127.0.0.1:5432/cove_test');
  const second = testDatabaseConfig('postgresql://postgres:postgres@localhost:5432/cove_test');
  assert.notEqual(first.schema, second.schema);
  assert.equal(new URL(first.url).searchParams.get('schema'), first.schema);
  assert.match(dropTestSchemaSql(first.schema), /^DROP SCHEMA IF EXISTS "cove_test_[a-f0-9]{32}" CASCADE$/);
});

test('cleanup cannot target public, an arbitrary schema, or injected SQL', () => {
  for (const schema of ['public', 'cove_test', 'production', 'cove_test_"; DROP DATABASE cove_test;--']) {
    assert.throws(() => dropTestSchemaSql(schema));
  }
});
