import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

test('minificação mantém a animação e sua timeline em declarações separadas', async () => {
  execFileSync('npm', ['exec', 'astro', 'build'], { cwd: new URL('..', import.meta.url), stdio: 'pipe' });
  const dir = new URL('../dist/_astro/', import.meta.url);
  const files = (await readdir(dir)).filter(name => name.endsWith('.css'));
  const css = (await Promise.all(files.map(name => readFile(new URL(name, dir), 'utf8')))).join('\n');
  assert.match(css, /\.story-on \.camera\{animation:[^;}]*scene-zoom[^;}]*\}/);
  assert.match(css, /\.story-on \.camera[^{}]*\{animation-timeline:--intro;animation-range:contain\}/);
});
