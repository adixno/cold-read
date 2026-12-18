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

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/: BASE_PATH=/cold-read/ npm run build
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), localData()],
  server: { port: 5173 },
  test: { include: ['tests/**/*.test.{ts,tsx}'], environment: 'node' },
});
