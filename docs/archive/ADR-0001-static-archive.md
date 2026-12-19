# ADR-0001: edição 2026 vira artefato estático histórico

**Status:** aceito (19/12/2026). **Contexto:** a CCXP26 (03–06/12/2026) acabou; a API ASP.NET Core e o PostgreSQL só serviam participação em tempo real.

## Decisão
Servir `ccxp26.atilaalcantara.com` como site 100% estático (Astro + Nginx), consumindo um snapshot congelado em `public/archive/ccxp26/`.

- **Um seam só:** `src/scripts/api.ts` escolhe o adaptador por `PUBLIC_MODE` no build. O adaptador `archive` lê JSON estático; `vote` e `photo` rejeitam. O bundle archive não contém rotas `/api/v1` de escrita (testado).
- **Mesma interface:** os componentes originais são reaproveitados; só textos mudam por flag.
- **Snapshot imutável:** `scripts/archive-snapshot.mjs` gera, `scripts/verify-archive.mjs` verifica (checksums + invariantes) em todo build. Deploy nunca regenera.
- **Fotos anonimizadas:** o consentimento coletado cobria exibição durante o evento e o álbum, não acervo público permanente. As 5 fotos só são publicadas com **rostos borrados** (YuNet + revisão visual manual) e sem metadados; os originais ficam apenas em backup privado. Remoção sob pedido: apagar `public/archive/ccxp26/photos/pN.avif`, regenerar o manifesto e publicar. Atenção: o repositório é público, então a foto também precisa sair do histórico Git se for um pedido de exclusão.
- **Analytics com consentimento:** PostHog ligado no arquivo (mesmas regras do evento: consentimento, Do Not Track, identificador separado), com `edition=2026` e `mode=archive` em todo evento para separar pós-evento do evento original (`mode` ausente).
- **Pipelines separados:** `archive.yml` publica o archive; `deploy.yml` (edição viva) virou manual.

## Alternativas descartadas
- Manter API + banco só para leitura: superfície de ataque e custo de manutenção sem ganho.
- Backend fictício que simula `/api/v1`: complexidade para esconder um JSON.
- Segundo app visual: perderia a identidade original.

## Consequências
- Menos 1 container (`checkpoint-api`) e a dependência do Postgres para este domínio.
- Resultados não mudam; correções exigem novo snapshot gerado manualmente.
- Reabrir uma edição exige o runbook (`RUNBOOK.md`).
