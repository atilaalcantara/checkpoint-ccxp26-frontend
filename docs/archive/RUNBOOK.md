# Runbook da edição arquivada

Domínio: `ccxp26.atilaalcantara.com` → nginx-proxy → container `checkpoint-web` (rede `shared-net`).

## Regenerar o snapshot (manual, raro)
1. Exportar do PRD (somente leitura): `ssh thorin 'docker exec -i personal-postgres sh -c "psql -X -U \"\$POSTGRES_USER\" -d personal_db -At"' < <finalization>/scripts/03-export-snapshot.sql > snapshot-raw.json` e `curl https://ccxp26.atilaalcantara.com/api/v1/progress` (só funciona com a API ligada).
2. `node scripts/archive-snapshot.mjs snapshot-raw.json progress-raw.json && npm run verify:archive`.
3. Commitar `public/archive/ccxp26/` e publicar. O build falha se o manifesto não bater.

## Regenerar as fotos anonimizadas
Originais ficam só no backup privado. `finalization/scripts/06-anonymize-photos.py <dir> yunet.onnx <saida>` (borra rostos, remove metadados; **revise visualmente todas as fotos**, o detector perde rostos de perfil/cortados e há caixas manuais no script) e depois `node scripts/archive-photos.mjs <saida>` + `node scripts/archive-snapshot.mjs ...` (o manifesto recebe os checksums; o build falha se divergir).

## Analytics (arquivo)
Build com `PUBLIC_ANALYTICS_ENABLED=true PUBLIC_ANALYTICS_ENV=prd PUBLIC_POSTHOG_TOKEN=<token>` (o CI injeta). No PostHog, filtre `mode = archive` para ver só o pós-evento. Eventos só saem após consentimento; o PostHog descarta user agents de bot (testes headless precisam de UA comum).

## Rollback do archive
- Container anterior preservado: `docker stop checkpoint-web && docker rename checkpoint-web checkpoint-web-archive-bad && docker rename checkpoint-web-pre-archive checkpoint-web && docker start checkpoint-web` (volta ao front live; **sem API ele só mostra o app sem dados**; ligue a API abaixo).
- Archive anterior: `docker run -d --name checkpoint-web --restart unless-stopped --network shared-net --memory 64m --cpus 0.25 ghcr.io/atilaalcantara/checkpoint-web:archive-<sha>`.

## Restaurar a aplicação operacional (nova edição)
1. `docker start checkpoint-api` (restart policy foi para `no`; refaça `docker update --restart unless-stopped checkpoint-api`).
2. Subir o front live (rollback acima ou workflow `CI/CD (edicao viva)` via dispatch).
3. O estado do site está `ended`. **Só reabra de propósito**: `UPDATE checkpoint.site_status SET status='live' WHERE id=1;` ou painel admin (passkey).

## Restaurar dados
Backups privados (NÃO versionados): `~/backups-private/ccxp26-20261219T032108Z/` no servidor e `backups-private/` local; `SHA256SUMS` incluso. Dump `-Fc` do schema `checkpoint` (`pg_restore --no-owner -d <db>`) e do banco `checkpoint_hlg`. Restauração testada em Postgres descartável (contagens idênticas).

## Reativar HLG
`docker update --restart unless-stopped checkpoint-hlg-api checkpoint-hlg-web && docker start checkpoint-hlg-api checkpoint-hlg-web` (containers e imagens `hlg-a25c15b`/`hlg-9c892d5` preservados; banco `checkpoint_hlg` intacto).

## Referências Git
`ccxp26-event-web` (a25c15b), `ccxp26-event-api` (9c892d5): código que operou no evento. `ccxp26-pre-archive-web` (7b413bb) e `ccxp26-pre-archive-api` (ac413ab): PRD antes do arquivamento.

## Build manual no servidor (sem CI)
`git archive HEAD | ssh thorin "docker build -f Dockerfile.archive --build-arg PUBLIC_PRIVACY_EMAIL=<email-publico> -t ghcr.io/atilaalcantara/checkpoint-web:archive-<sha> -"` (o build falha sem o e-mail). Troca: `docker stop checkpoint-web && docker rename checkpoint-web checkpoint-web-prev && docker run ... --name checkpoint-web ...` + `docker exec nginx-proxy nginx -s reload`.
