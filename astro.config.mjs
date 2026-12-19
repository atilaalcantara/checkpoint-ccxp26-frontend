import { defineConfig } from 'astro/config';
import { readdir, rm } from 'node:fs/promises';

export default defineConfig({
  output: 'static',
  devToolbar: { enabled: false },
  // Never inline scripts: lets the production CSP use script-src 'self' without per-build hashes.
  vite: { build: { assetsInlineLimit: 0 } },
  integrations: [{
    name: 'exclude-unreleased-character-art',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const characters = new URL('assets/characters/', dir);
        const names = await readdir(characters).catch(() => []);
        const demo = new URL('assets/demo/', dir);
        // Edição arquivada: nada de painel administrativo nem de convite no artefato público.
        if (process.env.PUBLIC_MODE === 'archive') {
          await rm(new URL('admin/', dir), { recursive: true, force: true });
          const bundles = new URL('_astro/', dir);
          await Promise.all((await readdir(bundles)).filter(name => /^(admin|convite|passkey)/i.test(name)).map(name => rm(new URL(name, bundles))));
        }
        await Promise.all([
          ...names.filter(name => /^Nivel[2-9]/i.test(name)).map(name => rm(new URL(name, characters))),
          rm(demo, { recursive: true, force: true }),
        ]);
      },
      'astro:config:setup': ({ updateConfig }) => updateConfig({ vite: { plugins: [{
        name: 'block-unreleased-character-art',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (/^\/assets\/characters\/Nivel[2-9]/i.test(decodeURIComponent(req.url ?? ''))) { res.statusCode = 404; res.end(); return; }
            next();
          });
        },
      }] } }),
    },
  }, {
    name: 'motion-playground-dev-only',
    hooks: {
      'astro:config:setup': ({ command, injectRoute }) => {
        if (command === 'dev') injectRoute({ pattern: '/dev/motion', entrypoint: './src/components/MotionPlayground.astro' });
      },
    },
  }],
});
