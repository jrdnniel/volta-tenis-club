import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyDatabaseNameToSchema } from '../src/utils/schemaSql.js';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const schemaSql = await readFile(path.resolve(currentDirectory, '../schema.sql'), 'utf8');

test('configures both schema database directives from DB_NAME', () => {
  const configuredSchema = applyDatabaseNameToSchema(schemaSql, 'volta-test_db');

  assert.match(configuredSchema, /CREATE DATABASE IF NOT EXISTS `volta-test_db`/);
  assert.match(configuredSchema, /^USE `volta-test_db`;/m);
  assert.doesNotMatch(configuredSchema, /`volta-tenis-club`/);
});

test('escapes backticks in a configured database identifier', () => {
  const configuredSchema = applyDatabaseNameToSchema(schemaSql, 'club`test');

  assert.match(configuredSchema, /CREATE DATABASE IF NOT EXISTS `club``test`/);
  assert.match(configuredSchema, /^USE `club``test`;/m);
});

test('rejects invalid database names and schemas missing database directives', () => {
  assert.throws(() => applyDatabaseNameToSchema(schemaSql, ''), /DB_NAME harus berisi/);
  assert.throws(() => applyDatabaseNameToSchema(schemaSql, 'x'.repeat(65)), /DB_NAME harus berisi/);
  assert.throws(() => applyDatabaseNameToSchema(schemaSql, 'club\nname'), /DB_NAME harus berisi/);
  assert.throws(
    () => applyDatabaseNameToSchema('CREATE TABLE example (id INT);', 'club'),
    /tepat 2 direktif/
  );
});
