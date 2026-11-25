import { tarihOku } from "../../../cekirdek/tarih";
import { gorevAcikMi, type MuvekkilOzeti } from "./MuvekkilVeri";

const GUN_MS = 86_400_000;
const gunNo = (iso: string): number => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / GUN_MS;
const ilkSozcuk = (s: string): string => s.trim().split(/[\sT]/)[0] ?? "";

/** The first ISO day a sheet cell holds, or "". */
export const gunOku = (s: string): string => {
  const o = tarihOku(ilkSozcuk(s));
  return o.ok ? o.deger : "";
};

export interface YaklasanSatir {
  anahtar: string;
  tur: "Duruşma" | "Süre" | "Görev" | "Toplantı";
  /** The day (and hour) as the lawyer writes it. */
  zaman: string;
  ne: string;
  dosya: string;
  /** Days from today, for ordering and the tone. */
  gun: number;
  ton: "acil" | "yakin" | "normal";
}

const ton = (g: number): YaklasanSatir["ton"] => (g <= 1 ? "acil" : g <= 7 ? "yakin" : "normal");

/**
 * What is coming for this client, nearest first: the open dosyalar' hearings and süreler (already read by the page) and the
 * open görev and toplantı rows that have a day. Past days stay in front, as overdue work is what the lawyer needs first.
 */
export function yaklasanlar(ozet: MuvekkilOzeti, bugunIso: string, en = 5): YaklasanSatir[] {
  // a hearing whose hour has passed waits for its result (the header says so); it is not "coming"
  const takvim: YaklasanSatir[] = ozet.takvim.flatMap((r) => (r.ton === "bekliyor" ? [] : [{ anahtar: `t-${r.dosya}-${r.anahtar}`, tur: r.tur === "sure" ? ("Süre" as const) : ("Duruşma" as const), zaman: r.zaman, ne: r.ne, dosya: r.dosya, gun: r.gun, ton: r.ton }]));
  const isler: YaklasanSatir[] = ozet.gorevler
    .filter(gorevAcikMi)
    .flatMap((g) => {
      const iso = gunOku(g.son);
      if (iso === "") return [];
      const gun = Math.round(gunNo(iso) - gunNo(bugunIso));
      const zaman = `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}${g.saat.trim() ? ` ${g.saat.trim()}` : ""}`;
      return [{ anahtar: `g-${g.kayit}`, tur: g.tur === "Toplantı" ? ("Toplantı" as const) : ("Görev" as const), zaman, ne: g.gorev, dosya: g.dosyaNo, gun, ton: ton(gun) }];
    });
  return [...takvim, ...isler].sort((a, b) => a.gun - b.gun).slice(0, en);
}

export interface HareketSatir {
  anahtar: string;
  /** The day, ISO; for ordering. */
  iso: string;
  ne: string;
  metin: string;
  kim: string;
}

/**
 * The last things that happened on this client's records, newest first: notes written, tasks finished, payments received.
 * Built from the rows the page already holds; the store keeps no separate history for a client.
 */
export function hareketler(ozet: MuvekkilOzeti, tahsilatlar: readonly { id: string; tarih: string; tutarMetni: string; aciklama: string }[], en = 8): HareketSatir[] {
  const notlar: HareketSatir[] = ozet.notlar.flatMap((n) => {
    const iso = gunOku(n.tarih);
    return iso === "" ? [] : [{ anahtar: `n-${n.kayit}`, iso, ne: "Not", metin: n.metin, kim: n.kim.trim() }];
  });
  const biten: HareketSatir[] = ozet.gorevler.filter((g) => !gorevAcikMi(g)).flatMap((g) => {
    const iso = gunOku(g.tamamlanma);
    return iso === "" ? [] : [{ anahtar: `b-${g.kayit}`, iso, ne: g.tur === "Toplantı" ? "Toplantı yapıldı" : "Görev tamamlandı", metin: g.gorev, kim: g.sorumlu.trim() }];
  });
  const odemeler: HareketSatir[] = tahsilatlar.flatMap((t) => (t.tarih === "" ? [] : [{ anahtar: `p-${t.id}`, iso: t.tarih, ne: "Tahsilat", metin: [t.tutarMetni, t.aciklama].filter(Boolean).join(" · "), kim: "" }]));
  return [...notlar, ...biten, ...odemeler].sort((a, b) => b.iso.localeCompare(a.iso) || a.anahtar.localeCompare(b.anahtar)).slice(0, en);
}
