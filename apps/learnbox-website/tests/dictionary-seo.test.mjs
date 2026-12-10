import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

test('sitemap and page indexing use the same minimum-content rule', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dict-seo-'));
  const file = join(dir, 'dict-test.sqlite');
  const db = new DatabaseSync(file);
  try {
    db.exec('CREATE TABLE entry (lemma TEXT PRIMARY KEY, pos TEXT, freq INTEGER, data TEXT)');
    const add = db.prepare('INSERT INTO entry VALUES (?, ?, ?, ?)');
    add.run('Bare', null, 5, JSON.stringify({ examples: [] }));
    add.run('Grammar', 'noun', 4, JSON.stringify({ examples: [] }));
    add.run('Example', null, 3, JSON.stringify({ examples: [{ de: 'Beispiel' }] }));
    db.close();
    process.env.LEARNBOX_DICTIONARY_FILE = file;
    const { indexable, lemmas } = await import('../src/dictionary/store.ts');
    assert.equal(indexable(null, 0), false);
    assert.equal(indexable('noun', 0), true);
    assert.equal(indexable(null, 1), true);
    assert.deepEqual(lemmas(), ['Grammar', 'Example']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    delete process.env.LEARNBOX_DICTIONARY_FILE;
  }
});
