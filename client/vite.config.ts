import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Folds the script and styles into index.html, for the solo builds. */
const inline = (): Plugin => ({
  name: 'inline-everything', enforce: 'post',
  generateBundle(_o, bundle) {
    const html = bundle['index.html']; if (html?.type !== 'asset') return; let page = String(html.source);
    for (const [name, f] of Object.entries(bundle)) {
      const tag = f.type === 'chunk' ? new RegExp(`<script[^>]*src="[^"]*${name}"[^>]*></script>`) : name.endsWith('.css') ? new RegExp(`<link[^>]*href="[^"]*${name}"[^>]*>`) : null; if (!tag) continue;
      const code = f.type === 'chunk' ? f.code.replace(/<\/script/gi, '<\\/script') : String(f.source);
      page = page.replace(tag, ''); page = f.type === 'chunk' ? page.replace('</body>', () => `<script type="module">${code}</script></body>`) : page.replace('</head>', () => `<style>${code}</style></head>`); delete bundle[name];
    }
    html.source = page;
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'solo' || mode === 'page' ? [inline()] : [])],
  // Relative paths let the build be hosted from any folder.
  base: './',
  server: { port: 5173, proxy: { '/socket.io': { target: 'http://localhost:8787', ws: true } } },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000, ...(mode === 'solo' ? { outDir: 'dist-solo', assetsInlineLimit: 1e7, cssCodeSplit: false } : {}),
    // Like solo, but music and sounds stay beside the page and load while the menu is up. No assets folder, because the script moves into index.html.
    ...(mode === 'page' ? { outDir: 'dist-page', assetsDir: '', assetsInlineLimit: (file: string) => !file.endsWith('.mp3'), cssCodeSplit: false } : {}) },
}));
