import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const dir = new URL('../public/archive/ccxp26/', import.meta.url);
const load = async file => JSON.parse(await readFile(new URL(file, dir), 'utf8'));
const results = (await load('results.json')).results;
const manifest = await load('manifest.json');

test('verificador aceita o snapshot congelado', () => {
  execFileSync('node', ['scripts/verify-archive.mjs'], { cwd: new URL('..', import.meta.url), stdio: 'pipe' });
});

test('totais batem com a auditoria historica', () => {
  assert.equal(results.reduce((n, p) => n + p.totalVotes, 0), 49);
  assert.equal(manifest.stats.photos, 5);
  assert.deepEqual(manifest.stats.votesByDayLocal, { '2026-12-04': 13, '2026-12-05': 33, '2026-12-06': 3 });
  assert.equal(manifest.stats.totalXp, 59);
});

test('enquetes: duas alternativas, zero votos permitido, sem dados de participante', () => {
  assert.ok(results.some(p => p.totalVotes === 0));
  for (const p of results) assert.equal(p.options.length, 2);
  const text = JSON.stringify([results, manifest]);
  assert.doesNotMatch(text, /visitor|visitorId|email|exif|photo[A-Za-z]*Id"/i);
});

test('verificador falha de forma explicita com snapshot adulterado', async () => {
  const { mkdtemp, cp, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const root = await mkdtemp(`${tmpdir()}/archive-`);
  await cp(new URL('..', import.meta.url).pathname + 'public', `${root}/public`, { recursive: true });
  await cp(new URL('../scripts', import.meta.url).pathname, `${root}/scripts`, { recursive: true });
  const bad = JSON.parse(await readFile(`${root}/public/archive/ccxp26/results.json`, 'utf8'));
  bad.results[0].options[0].votes += 1;
  await writeFile(`${root}/public/archive/ccxp26/results.json`, JSON.stringify(bad));
  assert.throws(() => execFileSync('node', ['scripts/verify-archive.mjs'], { cwd: root, stdio: 'pipe' }), /checksum/);
});

// Só roda se `npm run build:archive` já gerou dist/ (o CI archive roda o build antes dos testes).
test('bundle archive nao contem rotas de escrita nem admin', async t => {
  const dist = new URL('../dist/', import.meta.url);
  if (!await stat(dist).then(() => true, () => false)) return t.skip('dist ausente');
  const files = (await readdir(dist, { recursive: true })).filter(f => /\.(js|html)$/.test(f));
  assert.ok(files.length);
  const offenders = [];
  for (const f of files) if (/api\/v1\/(votes|photos|participation)|api\/admin|X-Visitor-Id/.test(await readFile(new URL(f, dist), 'utf8'))) offenders.push(f);
  assert.deepEqual(offenders, [], 'bundle referencia rotas operacionais');
  assert.equal(await stat(new URL('admin/', dist)).then(() => true, () => false), false, 'dist/admin nao deveria existir');
});

test('fotos publicadas: 5 AVIF sem EXIF/GPS, listadas no manifesto com checksum', async () => {
  const sharp = (await import('sharp')).default;
  assert.equal(manifest.photos.length, manifest.stats.photos);
  for (const photo of manifest.photos) {
    assert.ok(manifest.files[photo], `sem checksum: ${photo}`);
    const meta = await sharp(new URL(photo, dir).pathname).metadata();
    assert.equal(meta.format, 'heif');
    assert.equal(meta.exif, undefined, `EXIF presente em ${photo}`);
  }
  assert.doesNotMatch(JSON.stringify(manifest), /gps|latitude|longitude/i);
});
