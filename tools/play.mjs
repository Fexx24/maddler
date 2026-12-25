// Lets the solver of the tests play a room or a whole chapter: node tools/play.mjs <script> [arguments]
import { createServer } from 'vite';
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
try { await (await server.ssrLoadModule(`/tests/${process.argv[2]}.ts`)).main(process.argv.slice(3)); } finally { await server.close(); }
