import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Serves locally derived GRID data at /local/ from STL_OUT_DIR/data (default ~/stl-derived).
 * That folder lives OUTSIDE the project and OneDrive, is never copied into dist/, and is skipped when
 * COLD_READ_DEMO=1 (used by the e2e tests, which run on the fabricated demo data).
 */
function localData(): Plugin {
  const root = path.join(process.env.STL_OUT_DIR ?? path.join(os.homedir(), 'stl-derived'), 'data');
  const active = process.env.COLD_READ_DEMO !== '1' && fs.existsSync(path.join(root, 'index.json'));
  const mount = (server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) => {
    if (!active) return;
    server.middlewares.use((req, res, next) => {
      const url = (req.url ?? '').split('?')[0];
      if (!url.startsWith('/local/')) return next();
      const file = path.normalize(path.join(root, decodeURIComponent(url.slice('/local/'.length))));
      if (!file.startsWith(path.normalize(root)) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.statusCode = 404;
        res.end('not found');
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(file).pipe(res);
    });
  };
  return { name: 'cold-read-local-data', configureServer: mount, configurePreviewServer: mount };
}

/**
 * Preloads the Latin Archivo font from the HTML. Without it the browser finds the font only after the JS has drawn
 * text, and first paint waits for it (~1.7 s at 4x CPU slowdown). The file name is hashed, so it is read from the bundle.
 */
function preloadFont(): Plugin {
  let base = '/';
  return {
    name: 'cold-read-preload-font',
    configResolved(c) { base = c.base; },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const file = Object.keys(ctx.bundle ?? {}).find((f) => /archivo-latin-wdth-normal-[^/]*\.woff2$/.test(f));
        return file ? [{ tag: 'link', attrs: { rel: 'preload', href: base + file, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' }] : [];
      },
    },
  };
}

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/: BASE_PATH=/cold-read/ npm run build
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), localData(), preloadFont()],
  server: { port: 5173 },
  test: { include: ['tests/**/*.test.{ts,tsx}'], environment: 'node' },
});
