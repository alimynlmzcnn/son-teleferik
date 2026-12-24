import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { hmr: false, watch: { ignored: ['**/goruntu/**', '**/tools/**', '**/docs/**'] } }, build: { target: 'esnext', chunkSizeWarningLimit: 4000 }, test: { include: ['tests/**/*.test.ts'], testTimeout: 120000, maxWorkers: 4 } } as any);
