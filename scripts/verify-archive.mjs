// Falha de forma explicita se o snapshot estiver ausente, adulterado ou inconsistente. Roda antes de todo build archive.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const dir = new URL('../public/archive/ccxp26/', import.meta.url);
const fail = message => { console.error(`SNAPSHOT INVALIDO: ${message}`); process.exit(1); };
const read = file => readFile(new URL(file, dir)).catch(() => fail(`arquivo ausente: public/archive/ccxp26/${file}`));
if (process.env.REQUIRE_PRIVACY_EMAIL && !process.env.PUBLIC_PRIVACY_EMAIL) fail('PUBLIC_PRIVACY_EMAIL vazio: a pagina de privacidade ficaria sem contato');
const manifest = JSON.parse((await read('manifest.json')).toString());
const texts = {};
for (const [file, expected] of Object.entries(manifest.files)) {
  texts[file] = await read(file);
  const actual = createHash('sha256').update(texts[file]).digest('hex');
  if (actual !== expected) fail(`checksum de ${file} difere do manifesto`);
}
const { results } = JSON.parse(texts['results.json'].toString());
const progress = JSON.parse(texts['progress.json'].toString());
if ((manifest.photos ?? []).length !== manifest.stats.photos) fail('numero de fotos publicadas != fotos registradas');
for (const photo of manifest.photos ?? []) if (!(photo in manifest.files)) fail(`foto sem checksum: ${photo}`);
if (!results.length) fail('nenhuma enquete');
for (const poll of results) {
  if (poll.options.length !== 2) fail(`enquete ${poll.pollId} nao tem 2 alternativas`);
  if (poll.totalVotes !== poll.options.reduce((n, o) => n + o.votes, 0)) fail(`total divergente em ${poll.pollId}`);
}
const votes = results.reduce((n, p) => n + p.totalVotes, 0);
if (votes !== manifest.stats.votes) fail(`soma de votos (${votes}) != manifesto (${manifest.stats.votes})`);
if (progress.totalXp !== manifest.stats.votes + 2 * manifest.stats.photos) fail('XP != votos + 2 x fotos');
if (!/^[A-Za-z0-9+/]*={0,2}$/.test(progress.currentLevel.characters[0]?.base64 ?? '')) fail('arte do nivel invalida');
console.log(`snapshot ok: ${results.length} enquetes, ${votes} votos, ${manifest.stats.photos} fotos, nivel ${progress.currentLevel.name}`);
