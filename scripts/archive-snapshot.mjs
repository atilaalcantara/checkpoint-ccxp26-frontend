// Gera public/archive/ccxp26/*.json a partir da exportacao agregada do PRD (ver docs/archive/RUNBOOK.md).
// Uso: node scripts/archive-snapshot.mjs <snapshot-raw.json> <progress-raw.json>
// Roda manualmente uma vez; o build NUNCA regenera o snapshot (so o verifica).
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const [rawPath, progressPath] = process.argv.slice(2);
if (!rawPath || !progressPath) { console.error('uso: archive-snapshot.mjs <snapshot-raw.json> <progress-raw.json>'); process.exit(2); }
const raw = JSON.parse(await readFile(rawPath, 'utf8'));
const progress = JSON.parse(await readFile(progressPath, 'utf8'));
const dir = new URL('../public/archive/ccxp26/', import.meta.url);
const json = value => JSON.stringify(value, null, 2) + '\n';
const sha = text => createHash('sha256').update(text).digest('hex');

const results = json({
  asOfUtc: '2026-12-07T03:00:00Z',
  results: raw.polls.map(p => ({ pollId: p.pollId, title: p.title, totalVotes: p.options.reduce((n, o) => n + o.votes, 0), options: p.options })),
});
const progressText = json(progress);
const manifest = {
  schemaVersion: 1,
  edition: 2026,
  event: 'Checkpoint CCXP26',
  period: { startInclusiveUtc: '2026-12-03T03:00:00Z', endExclusiveUtc: '2026-12-07T03:00:00Z', timezone: 'America/Sao_Paulo' },
  generatedAt: new Date().toISOString(),
  source: 'PostgreSQL de producao (schema checkpoint), exportacao agregada somente leitura; progresso = GET /api/v1/progress com o site encerrado',
  application: { web: { tag: 'ccxp26-event-web', commit: 'a25c15b' }, api: { tag: 'ccxp26-event-api', commit: '9c892d5' } },
  stats: { ...raw.stats, pollsWithVotes: raw.polls.filter(p => p.options.some(o => o.votes > 0)).length, totalXp: progress.totalXp },
  limitations: [
    'Identificadores de participacao sao pseudonimos do navegador, nao pessoas, e podem incluir testes do desenvolvedor.',
    'Titulos e alternativas das enquetes refletem o estado do banco no encerramento; edicoes administrativas posteriores ao evento nao sao reconstruiveis.',
    'Amostra pequena (no maximo 4 votos por enquete): nao e pesquisa de opiniao.',
    'Fotos nao sao publicadas; apenas a contagem agregada.',
  ],
  files: { 'results.json': sha(results), 'progress.json': sha(progressText) },
};
await writeFile(new URL('results.json', dir), results);
await writeFile(new URL('progress.json', dir), progressText);
await writeFile(new URL('manifest.json', dir), json(manifest));
console.log('snapshot escrito em', dir.pathname, manifest.stats);
