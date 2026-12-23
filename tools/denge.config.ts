import { defineConfig } from 'vite';
export default defineConfig({ test: { root: process.cwd(), include: ['tools/*.bench.ts'], testTimeout: 200000 } } as any);
