import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { GET } from './api/tabletop-art.js';

// Vite doesn't run the Vercel function during local development.
const tabletopArt = {
  name: 'tabletop-art',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/api/tabletop-art', async (req, res) => {
      if (req.method !== 'GET') {
        res.writeHead(405, { Allow: 'GET' }).end();
        return;
      }
      try {
        const response = await GET(new Request('http://localhost/api/tabletop-art' + req.url, {
          headers: { authorization: req.headers.authorization || '' },
        }));
        const bytes = Buffer.from(await response.arrayBuffer());
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(bytes);
      } catch {
        res.writeHead(503).end();
      }
    });
  },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'REACT_APP_');
  return {
    plugins: [react(), tabletopArt],
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/campaign-art/**'] } },
    define: Object.fromEntries([
      'REACT_APP_SUPABASE_URL', 'REACT_APP_SUPABASE_ANON_KEY',
      'REACT_APP_AUTH_REDIRECT_URL', 'REACT_APP_BYPASS_AUTH',
    ].map((key) => [`process.env.${key}`, JSON.stringify(env[key] || '')])),
    test: { maxWorkers: 3, hookTimeout: 30000, environment: 'jsdom', globals: false, testTimeout: 30000 },
    build: { chunkSizeWarningLimit: 700 },
  };
});
