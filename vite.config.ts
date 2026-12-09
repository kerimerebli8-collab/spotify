import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const base = process.env.GITHUB_PAGES === 'true' ? '/spotify/' : '/';
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'assets/aistudio/Minimalist_Beyaz_M_zik_Oynat_Simgesi_01787c34.png',
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
        ],
        manifest: {
          id: base,
          name: 'Mənim Musiqim',
          short_name: 'Musiqim',
          description: 'Şəxsi və məxfi musiqi axını tətbiqi.',
          theme_color: '#121212',
          background_color: '#121212',
          display: 'standalone',
          start_url: base,
          scope: base,
          icons: [
            {
              src: `${base}assets/aistudio/Minimalist_Beyaz_M_zik_Oynat_Simgesi_01787c34.png`,
              sizes: '1254x1254',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}assets/aistudio/Minimalist_Beyaz_M_zik_Oynat_Simgesi_01787c34.png`,
              sizes: '1254x1254',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: `${base}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,woff,woff2}'],
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'classic',
        },
      }),
      // When HMR is disabled (AI Studio preview), vite-plugin-pwa's default dev script calls
      // import.meta.hot.send(), throwing Vite's SendBeforeConnectError. Replace that tag with
      // direct service worker registration and serve /registerSW.js directly.
      (() => {
        let hmrDisabled = false;
        return {
          name: 'pwa-dev-sw-no-hmr',
          apply: 'serve' as const,
          configResolved(config: { server?: { hmr?: unknown } }) {
            hmrDisabled = config.server?.hmr === false || process.env.DISABLE_HMR === 'true';
          },
          configureServer(server: {
            middlewares: {
              use: (
                fn: (
                  req: { url?: string },
                  res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (body: string) => void },
                  next: () => void,
                ) => void,
              ) => void;
            };
          }) {
            if (!hmrDisabled) return;
            server.middlewares.use((req, res, next) => {
              if (req.url === '/registerSW.js') {
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/javascript');
                res.end(
                  "if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/dev-sw.js?dev-sw',{scope:'/',type:'classic'}).catch(()=>{});});}",
                );
                return;
              }
              next();
            });
          },
          transformIndexHtml: {
            order: 'post' as const,
            handler(html: string) {
              if (!hmrDisabled) return html;
              return html.replace(
                /<script id="vite-plugin-pwa:register-dev-sw"[\s\S]*?<\/script>/,
                `<script id="vite-plugin-pwa:register-dev-sw">\nif ('serviceWorker' in navigator) {\n  window.addEventListener('load', () => {\n    navigator.serviceWorker.register('/dev-sw.js?dev-sw', { scope: '/', type: 'classic' }).catch(() => {});\n  });\n}\n</script>`,
              );
            },
          },
        };
      })(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
