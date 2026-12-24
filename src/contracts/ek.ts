/** Uzun soluklu ilerleme: anılar, rozetler, kasaba ligi, usta sınavları, kariyer. Mantık ve ekran modülleri buna göre yazılır. */
import type { Kural, YarisModu } from './ilerleme';
import type { BolumId } from './types';

/** Dedenin parkura sakladığı 12 zarf. x,y,z zarfın merkezi. ipucu: bulunmadan önce albümde görünen satır */
export interface Ani { id: number; s: number; u: number; x: number; y: number; z: number; yil: string; baslik: string; metin: string; ipucu: string }

/** ilerleme 0..1. gizli: alınana kadar tanımı görünmez */
export interface Rozet { id: string; ad: string; tanim: string; ilerleme: number; alindi: boolean; gizli: boolean }

/** Kasabalı rakip; süresi botlarla ölçülmüş gerçek bir sürüştür */
export interface Rakip { ad: string; unvan: string; soz: string; sure: number; gecildi: boolean }
/** rakipler yavaştan hızlıya. sira: oyuncunun yeri, 1 en iyi; hiç koşmadıysa rakip sayısı + 1 */
export interface LigDurum { mod: BolumId; rakipler: Rakip[]; sira: number; siradaki: Rakip | null }

/** Özel kurallı tek koşuluk sınav. hedef: ekranda okunan amaç */
export interface Sinav { id: string; ad: string; tanim: string; hedef: string; mod: YarisModu; kural: Kural; gok?: string; odul: number; gecildi: boolean; acik: boolean }

export interface KariyerSatiri { ad: string; deger: string }

/** Ek ekranların ortak dış yüzü */
export interface EkEkran<V> { ekran: HTMLElement; ac(v: V): void; kapat(): void; odak(): HTMLElement }
