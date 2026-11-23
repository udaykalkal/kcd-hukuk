import type { KayitNo } from "../cekirdek/kayit";
import type { Yanit } from "../cekirdek/yanit";

const KOMUT = "kopyaYaz";
const KIMLIK = /^\d{11}$/;

export interface Defter {
  canli: boolean;
  oku(kayit: string, alan: string): string | undefined;
  yaz(kayit: string, alan: string, deger: string): void;
  satirSayisi(): number;
  bilinmeyen(kayit: string, alan: string): string | undefined;
}

export function bellekDefter(
  canli: boolean,
  satirlar: { kayit: string; hucre: Record<string, string>; bilinmeyen?: Record<string, string> }[],
): Defter {
  const kutu = satirlar.map((s) => ({
    kayit: s.kayit,
    hucre: { ...s.hucre },
    bilinmeyen: { ...(s.bilinmeyen ?? {}) },
  }));
  return {
    canli,
    oku(kayit, alan) {
      return kutu.find((s) => s.kayit === kayit)?.hucre[alan];
    },
    yaz(kayit, alan, deger) {
      const satir = kutu.find((s) => s.kayit === kayit);
      if (!satir || !(alan in satir.hucre)) return;
      satir.hucre[alan] = deger;
    },
    satirSayisi: () => kutu.length,
    bilinmeyen(kayit, alan) {
      return kutu.find((s) => s.kayit === kayit)?.bilinmeyen[alan];
    },
  };
}

const uygulanan = new Map<string, string>();
let sayac = 0;

/** How many cells this gate has written. Carry-over counts this, not a patched call. */
export function kapiSayaci(): number {
  return sayac;
}

export function kapiSifirla(): void {
  sayac = 0;
  uygulanan.clear();
}

/** One checked write. The live file is refused. A repeated command id does not write again. */
export function hucreYaz(
  defter: Defter,
  once: string,
  komutId: string,
  kayit: string,
  alan: string,
  sonra: string,
): Yanit<string> {
  if (defter.canli) return { durum: "reddedildi", kod: "canli_defter" };
  if (KIMLIK.test(sonra.trim())) return { durum: "reddedildi", kod: "deneme_yasak" };
  const simdi = defter.oku(kayit, alan);
  if (simdi === undefined) return { durum: "reddedildi", kod: "kayit_yok" };
  const onceki = uygulanan.get(komutId);
  if (onceki === sonra && simdi === sonra) return { durum: "yazildi", komutId: KOMUT, deger: sonra };
  if (simdi !== once) {
    return {
      durum: "cakisma",
      komutId: KOMUT,
      cakismalar: [
        {
          ref: { dosya: "kopya", sekmeId: 0, kayitNo: kayit as KayitNo },
          alan,
          tablodaki: simdi,
          benimki: once,
        },
      ],
    };
  }
  const onceSayi = defter.satirSayisi();
  defter.yaz(kayit, alan, sonra);
  if (defter.satirSayisi() !== onceSayi) return { durum: "reddedildi", kod: "okuma_uyusmaz" };
  const okunan = defter.oku(kayit, alan);
  if (okunan !== sonra) {
    defter.yaz(kayit, alan, once);
    return { durum: "reddedildi", kod: "okuma_uyusmaz" };
  }
  uygulanan.set(komutId, sonra);
  sayac += 1;
  return { durum: "yazildi", komutId: KOMUT, deger: sonra };
}

/** Puts the previous text back through the same gate. */
export function geriAl(defter: Defter, komutId: string, kayit: string, alan: string, yazilan: string, once: string): Yanit<string> {
  return hucreYaz(defter, yazilan, `${komutId}-geri`, kayit, alan, once);
}
