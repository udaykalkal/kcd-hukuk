import type { Taslak } from "../../../alan/belge/sorgular";
import type { HataKodu } from "../../../cekirdek/hata";
import { yasliMi } from "../../../oturum/cihazMetni";
import type { TaslakKapisi, UzakTaslakOzeti } from "../../../oturum/taslakTipleri";
import { gecerliMi, kontrolGecerli, SAKLAMA_ENFAZLA, type TaslakKaydi, type UzakIz } from "./taslakKalici";

/**
 * The drafts of a case follow the lawyer (2.29, owner 05.12.2026). The device stays the first home of a draft; the office
 * database holds a copy of every draft that belongs to a case. The rules:
 * - a save names the version it started from, so nothing newer is ever written over;
 * - changed on both sides: BOTH are kept. The text on this computer stays where it is (somebody may be typing in it),
 *   gets "(bu bilgisayardaki)" after its name and goes up as a draft of its own; the other comes in beside it;
 * - deleted here: archived there (never destroyed). Archived there and untouched here: it leaves this computer too;
 * - the text of files attached from this computer (`ekler`) is never sent.
 */

/** The server's limit on one record, and how many versions of a draft go with it. */
export const UZAK_AZAMI_BAYT = 400_000;
export const UZAK_SURUM = 3;
export const KOPYA_EKI = " (bu bilgisayardaki)";

export const uzagaGider = (t: Taslak): boolean => /^[\p{L}\p{N}-]{1,20}$/u.test(t.dosyaNo);

/** The draft as it is sent: no computer files, the last few versions; fewer when it would be too big; null when even then. */
function giden(k: TaslakKaydi): { taslak: Taslak; kontrol?: TaslakKaydi["kontrol"] } | null {
  const { ekler: _ekler, surumler, ...govde } = k.taslak;
  const ekSiz = surumler.map((s) => {
    if (!s.icerik) return s;
    const { ekler: _e, ...icerik } = s.icerik;
    return { ...s, icerik };
  });
  const denemeler = [ekSiz.slice(0, UZAK_SURUM), ekSiz.slice(0, 1), ekSiz.slice(0, UZAK_SURUM).map(({ icerik: _i, ...s }) => s)];
  for (const liste of denemeler) {
    const o = { ...(k.kontrol ? { kontrol: k.kontrol } : {}), taslak: { ...govde, surumler: liste } as Taslak };
    // 200 bytes are left for the version mark and the time
    if (new TextEncoder().encode(JSON.stringify(o)).length <= UZAK_AZAMI_BAYT - 200) return o;
  }
  return null;
}

/** A fingerprint of 32 hex digits. It tells two texts apart; it protects nothing. */
export function ozet32(metin: string): string {
  return [0x811c9dc5, 0x01000193, 0x7ee3623b, 0x5bd1e995]
    .map((bas) => {
      let h = bas >>> 0;
      for (let i = 0; i < metin.length; i++) h = Math.imul(h ^ metin.charCodeAt(i), 16777619) >>> 0;
      return h.toString(16).padStart(8, "0");
    })
    .join("");
}

/** The fingerprint of what would be sent, without the local id; "" when the draft is too big to be sent. */
export function izAl(k: TaslakKaydi): string {
  const o = giden(k);
  return o ? ozet32(JSON.stringify({ ...o, taslak: { ...o.taslak, id: "" } })) : "";
}

export function yeniKimlik(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return `t${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** The name in the database of a draft kept from before 2.29: the same on every tab of this computer that loads it. */
export const eskiKimlik = (kisi: string, t: Taslak): string => `t${ozet32(`${kisi}\n${JSON.stringify(t)}`)}`;

/** A record of the database as a draft of this page; null when it is not one. */
export function uzakCoz(kayit: string): TaslakKaydi | null {
  try {
    const o = JSON.parse(kayit) as { acildi?: unknown; taslak?: unknown; kontrol?: unknown };
    const k = { taslak: o.taslak, acildi: o.acildi };
    if (!gecerliMi(k)) return null;
    return kontrolGecerli(o.kontrol) ? { ...k, kontrol: o.kontrol } : k;
  } catch {
    return null;
  }
}

/** Not yet agreed with the database. A draft too big to go has no fingerprint: it counts as changed, so the lawyer is told. */
export function degistiMi(k: TaslakKaydi): boolean {
  const iz = izAl(k);
  return !iz || iz !== k.uzak?.iz;
}

/** What the other computer wrote, in the place of ours: the computer files of this device and the older versions it still has stay. */
function birlestir(gelen: TaslakKaydi, yerel: TaslakKaydi): TaslakKaydi {
  const en = Math.min(...gelen.taslak.surumler.map((s) => s.no), Number.MAX_SAFE_INTEGER);
  const eski = gelen.taslak.surumler.length ? yerel.taslak.surumler.filter((s) => s.no < en) : [];
  return { ...gelen, taslak: { ...gelen.taslak, id: yerel.taslak.id, ...(yerel.taslak.ekler ? { ekler: yerel.taslak.ekler } : {}), surumler: [...gelen.taslak.surumler, ...eski] } };
}

/** The local side, as the engine sees it (`taslakDurum`). Every call reads or writes what is in memory NOW. */
export interface EsitDeposu {
  kayitlar(): TaslakKaydi[];
  bul(id: string): TaslakKaydi | undefined;
  /** Puts what came from the database in the place of the draft with that id. */
  yerineKoy(id: string, k: TaslakKaydi): void;
  /** Adds a draft under a new local id. */
  ekle(k: TaslakKaydi): void;
  cikar(id: string): void;
  uzakKoy(id: string, uzak: UzakIz | undefined): void;
  adKoy(id: string, ad: string): void;
  /** Names in the database of drafts deleted here and not yet archived there. */
  silinenler(): string[];
  silinecek(kimlik: string): void;
  silindi(kimlik: string): void;
  /** The version of a draft the person removed from this computer; it is not brought back until it changes. */
  atlanan(kimlik: string): number | undefined;
}

export interface EsitSonucu {
  /** The database could not be reached or refused: nothing is lost, it is tried again. */
  hata?: HataKodu;
  /** Names of drafts changed on two computers; both are kept. */
  cakisan: string[];
  /** Names of drafts too big for the database; they stay on this computer only. */
  buyuk: string[];
  /** Somebody saved between the look and the save: look again soon. */
  yeniden: boolean;
}

export interface EsitOrtami {
  kapi: TaslakKapisi;
  kisi: string;
  simdi: Date;
  /** False when another person took the keyboard or the memory was emptied: nothing more is written. */
  surdur: () => boolean;
}

const kopyaAdi = (ad: string) => (ad.endsWith(KOPYA_EKI) ? ad : `${ad.slice(0, 180)}${KOPYA_EKI}`);

/** Records read once and not kept here (unreadable, or opened too long ago), by version: not fetched on every round. */
const gecilenler = new WeakMap<TaslakKapisi, Set<string>>();

/** One round: what changed here goes up, what changed there comes down. */
export async function esitle(depo: EsitDeposu, o: EsitOrtami): Promise<EsitSonucu> {
  const sonuc: EsitSonucu = { cakisan: [], buyuk: [], yeniden: false };
  const { kapi, kisi, surdur } = o;
  const l = await kapi.liste();
  if (!surdur()) return sonuc;
  if (!l.ok) return { ...sonuc, hata: l.kod };
  const benim = new Map(l.deger.filter((x) => x.sahip === kisi).map((x) => [x.id, x]));

  for (const ilk of depo.kayitlar()) {
    const id = ilk.taslak.id;
    if (!uzagaGider(ilk.taslak)) {
      // no case any more: it is a draft of this computer again
      if (ilk.uzak) {
        if (ilk.uzak.surum > 0 || ilk.uzak.deneme) depo.silinecek(ilk.uzak.kimlik);
        depo.uzakKoy(id, undefined);
      }
      continue;
    }
    if (!ilk.uzak) depo.uzakKoy(id, { kimlik: yeniKimlik(), surum: 0, iz: "" });
    const k = depo.bul(id);
    if (!k?.uzak) continue;
    const r = benim.get(k.uzak.kimlik);
    if (r && r.surum !== k.uzak.surum) await uzlas(depo, o, id, r, sonuc);
    else if ((!r && k.uzak.surum > 0) || degistiMi(k)) await gonder(depo, o, id, sonuc);
    if (!surdur() || sonuc.hata) return sonuc;
  }

  for (const kimlik of depo.silinenler()) {
    // not in the list may mean it was first saved during this very round: only the record itself can say
    if (benim.get(kimlik)?.arsiv) {
      depo.silindi(kimlik);
      continue;
    }
    const hata = await arsivle(kapi, kisi, kimlik);
    if (!surdur()) return sonuc;
    if (!hata) depo.silindi(kimlik);
    else if (hata === "cakisma") sonuc.yeniden = true;
    else return { ...sonuc, hata };
  }

  const buradaki = () => new Set(depo.kayitlar().flatMap((k) => (k.uzak ? [k.uzak.kimlik] : [])));
  const silinen = new Set(depo.silinenler());
  const gecilen = gecilenler.get(kapi) ?? new Set<string>();
  gecilenler.set(kapi, gecilen);
  const gelecek = [...benim.values()]
    .filter((r) => !r.arsiv && !buradaki().has(r.id) && !silinen.has(r.id) && depo.atlanan(r.id) !== r.surum && !gecilen.has(`${r.id}:${r.surum}`) && !yasliMi(Date.parse(r.guncel), o.simdi))
    .sort((a, b) => b.guncel.localeCompare(a.guncel));
  for (const r of gelecek) {
    if (depo.kayitlar().length >= SAKLAMA_ENFAZLA) break;
    const tam = await kapi.oku(r.id);
    if (!surdur()) return sonuc;
    if (!tam.ok) {
      if (tam.kod === "taslak_yok") continue;
      return { ...sonuc, hata: tam.kod };
    }
    const gelen = uzakCoz(tam.deger.kayit);
    // the rule of the device: a draft opened more than 30 days ago is not kept on it
    if (!gelen || yasliMi(gelen.acildi, o.simdi)) {
      gecilen.add(`${r.id}:${tam.deger.surum}`);
      continue;
    }
    if (buradaki().has(r.id) || tam.deger.arsiv) continue;
    depo.ekle({ ...gelen, uzak: { kimlik: r.id, surum: tam.deger.surum, iz: izAl(gelen) } });
  }
  return sonuc;
}

async function arsivle(kapi: TaslakKapisi, kisi: string, kimlik: string): Promise<HataKodu | null> {
  const tam = await kapi.oku(kimlik);
  if (!tam.ok) return tam.kod === "taslak_yok" ? null : tam.kod;
  const t = tam.deger;
  const y = await kapi.yaz(kimlik, { taban: t.surum, dosyaNo: t.dosyaNo, ad: t.ad, arsiv: true, kayit: t.kayit, beklenen: kisi });
  return y.ok ? null : y.kod;
}

/** Sends the draft with this local id, from the version it last agreed with. */
export async function gonder(depo: EsitDeposu, o: EsitOrtami, id: string, sonuc: EsitSonucu): Promise<void> {
  const k = depo.bul(id);
  if (!k?.uzak || !uzagaGider(k.taslak)) return;
  const govde = giden(k);
  if (!govde) {
    sonuc.buyuk.push(k.taslak.ad);
    return;
  }
  const iz = izAl(k);
  const { kimlik, surum } = k.uzak;
  depo.uzakKoy(id, { ...k.uzak, deneme: iz });
  const y = await o.kapi.yaz(kimlik, { taban: surum, dosyaNo: k.taslak.dosyaNo, ad: k.taslak.ad.slice(0, 200), arsiv: false, kayit: JSON.stringify({ v: 1, acildi: k.acildi, ...govde }), beklenen: o.kisi });
  if (!o.surdur()) return;
  if (y.ok) {
    if (depo.bul(id)?.uzak?.kimlik === kimlik) depo.uzakKoy(id, { kimlik, surum: y.deger.surum, iz });
    // deleted while it was on its way
    else depo.silinecek(kimlik);
    return;
  }
  if (y.kod === "cakisma") sonuc.yeniden = true;
  else if (y.kod === "taslak_buyuk") sonuc.buyuk.push(k.taslak.ad);
  else sonuc.hata = y.kod;
}

/** The record there moved on since this computer last agreed with it. */
async function uzlas(depo: EsitDeposu, o: EsitOrtami, id: string, r: UzakTaslakOzeti, sonuc: EsitSonucu): Promise<void> {
  const tam = await o.kapi.oku(r.id);
  if (!o.surdur()) return;
  if (!tam.ok) {
    sonuc.hata = tam.kod;
    return;
  }
  const yerel = depo.bul(id);
  const gelen = uzakCoz(tam.deger.kayit);
  // an unreadable record is left alone, and so is the draft here
  if (!yerel?.uzak || !gelen) return;
  const gelenIz = izAl(gelen);
  const yerelIz = izAl(yerel);
  const arsiv = tam.deger.arsiv;
  const uyustu = (iz: string): UzakIz => ({ kimlik: r.id, surum: tam.deger.surum, iz });
  if (yerelIz === gelenIz || yerel.uzak.deneme === gelenIz) {
    // the same text, or our own save whose answer was lost
    if (arsiv && yerelIz === gelenIz) return depo.cikar(id);
    depo.uzakKoy(id, uyustu(gelenIz));
    if (yerelIz !== gelenIz) await gonder(depo, o, id, sonuc);
    return;
  }
  if (yerelIz === yerel.uzak.iz) {
    if (arsiv) return depo.cikar(id);
    const yeni = birlestir(gelen, yerel);
    depo.yerineKoy(id, { ...yeni, uzak: uyustu(izAl(yeni)) });
    return;
  }
  sonuc.cakisan.push(yerel.taslak.ad);
  depo.adKoy(id, kopyaAdi(yerel.taslak.ad));
  depo.uzakKoy(id, { kimlik: yeniKimlik(), surum: 0, iz: "" });
  if (!arsiv) depo.ekle({ ...gelen, uzak: uyustu(gelenIz) });
  await gonder(depo, o, id, sonuc);
}

/**
 * The last send before the memory is emptied (Çıkış): only upwards. A draft somebody else saved meanwhile goes up as a
 * draft of its own, so the text is not lost on a computer that keeps nothing.
 */
export async function sonGonderim(depo: EsitDeposu, o: EsitOrtami): Promise<EsitSonucu> {
  const sonuc: EsitSonucu = { cakisan: [], buyuk: [], yeniden: false };
  for (const ilk of depo.kayitlar()) {
    const id = ilk.taslak.id;
    if (!uzagaGider(ilk.taslak)) continue;
    if (!ilk.uzak) depo.uzakKoy(id, { kimlik: yeniKimlik(), surum: 0, iz: "" });
    const k = depo.bul(id);
    if (!k?.uzak || !degistiMi(k)) continue;
    sonuc.yeniden = false;
    await gonder(depo, o, id, sonuc);
    if (sonuc.yeniden) {
      sonuc.cakisan.push(k.taslak.ad);
      depo.adKoy(id, kopyaAdi(k.taslak.ad));
      depo.uzakKoy(id, { kimlik: yeniKimlik(), surum: 0, iz: "" });
      await gonder(depo, o, id, sonuc);
    }
    if (sonuc.hata) return sonuc;
  }
  for (const kimlik of depo.silinenler()) {
    const hata = await arsivle(o.kapi, o.kisi, kimlik);
    if (!hata) depo.silindi(kimlik);
    else if (hata !== "cakisma") return { ...sonuc, hata };
  }
  return sonuc;
}
