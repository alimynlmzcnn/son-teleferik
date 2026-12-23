// Node 20'de eksik olan Map.groupBy, vitest'in hata raporu için gerekli.
Map.groupBy ??= (it, f) => { const m = new Map(); let i = 0; for (const v of it) { const k = f(v, i++); m.has(k) ? m.get(k).push(v) : m.set(k, [v]); } return m; };
Object.groupBy ??= (it, f) => { const o = Object.create(null); let i = 0; for (const v of it) (o[f(v, i++)] ??= []).push(v); return o; };
