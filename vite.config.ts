import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';

// rapier3d-compat, 3 MB'lik wasm'ı base64 olarak JS'in içine gömer: indirme ve ayrıştırma boşuna büyür.
// Derlemede gömülü dizgenin yerine paketteki .wasm dosyası konur (tarayıcı akışla derler).
// Geliştirme sunucusu ve testler gömülü hâliyle çalışır.
function rapierWasm(): Plugin {
  return {
    name: 'rapier-wasm', apply: 'build', enforce: 'pre',
    transform(kod, kimlik) {
      if (!kimlik.endsWith('rapier3d-compat/dist/rapier.mjs')) return;
      const gomulu = /[\w$]+\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)(\.buffer)?/.exec(kod);
      // Paket değişirse sessizce büyük sürüme dönmek yerine derleme dursun
      if (!gomulu || !Buffer.from(gomulu[1], 'base64').equals(readFileSync(kimlik.replace('rapier.mjs', 'rapier_wasm3d_bg.wasm')))) this.error('rapier: gömülü wasm, .wasm dosyasıyla eşleşmiyor');
      return { code: kod.replace(gomulu[0], () => "new URL('./rapier_wasm3d_bg.wasm', import.meta.url)"), map: null };
    },
  };
}

export default defineConfig({ base: './', plugins: [rapierWasm()], server: { hmr: false, watch: { ignored: ['**/goruntu/**', '**/tools/**', '**/docs/**'] } }, build: { target: 'esnext', chunkSizeWarningLimit: 4000 }, test: { include: ['tests/**/*.test.ts'], testTimeout: 120000, maxWorkers: 4 } } as any);
