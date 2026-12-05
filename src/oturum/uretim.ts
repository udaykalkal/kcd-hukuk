import { AKTARICI_YOLU, aktariciDurumu, anahtarDene, anahtarDurumu, anahtarKoy, anahtarSil, anahtarYenile, belgeAktarici, driveAktarici, modelAktarici, modelSecenekleri, takvimAktarici } from "../google/aktarici";
import { eskiSirlariSil } from "./eskiKalinti";
import type { TarayiciDepo } from "../google/depo";
import { uretimDeposu } from "./uretimDepo";
import type { Getir } from "../google/oauth";
import { sheetsDb } from "../google/sheetsDb";
import { buroAktarici } from "../google/buro";
import { yedekAktarici } from "../google/yedek";
import { taslakAktarici } from "../google/taslak";
import { isaretciOku, isaretciSec } from "./isaretci";
import type { OturumKaynagi } from "./oturum";

/** This device's name in the shared app database, made once and kept in browser storage (`kcd2:cihazId`). */
export function cihazIdAl(): string {
  try {
    const var_ = localStorage.getItem("kcd2:cihazId");
    if (var_) return var_;
    const yeni = `c-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem("kcd2:cihazId", yeni);
    return yeni;
  } catch {
    return `c-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function tarayici(): TarayiciDepo | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

const getir: Getir = (url, init) => fetch(url, init);

/**
 * What the real page gives the session. Served by the relay (docs/KARARLAR.md Y-48), the office's tables come from its
 * database through the relay and the settings file is the one the relay names, so nobody types an id, a key or a token.
 * Anywhere else the page has no data source and answers "Google girişi yapılmadı".
 */
export async function uretimKaynagi(): Promise<OturumKaynagi> {
  const depo = uretimDeposu(tarayici, cihazIdAl());
  const uuid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()));
  const aktarici = await aktariciDurumu(getir);
  // the office's tables live in its database and nowhere else (the relay is the only door to it)
  const veritabaniPlug = aktarici ? sheetsDb(getir) : null;
  // behind the relay nobody types a password or a key into the page: what an older version left in this browser goes
  if (aktarici) eskiSirlariSil(typeof localStorage === "undefined" ? null : localStorage);
  if (aktarici?.baglanti) {
    const eski = await isaretciOku(depo);
    if (eski.ok && !eski.deger) await isaretciSec(depo, aktarici.baglanti, uuid, new Date());
  }
  return {
    depo,
    cihaz: cihazIdAl(),
    simdi: () => new Date(),
    uuid,
    async drive() {
      if (aktarici) return aktarici.giris ? driveAktarici(getir) : null;
      return null;
    },
    ...(aktarici
      ? {
          kimlik: async () => aktarici.kisi,
          simdikiKisi: async () => {
            const a = await aktariciDurumu(getir);
            return a ? a.kisi : undefined;
          },
          otomatikBaglan: aktarici.giris && aktarici.kisi !== null,
          model: () => modelAktarici(getir),
          anahtarKasasi: {
            durum: () => anahtarDurumu(getir),
            koy: (a: string, kapsam: "kendi" | "ofis", secenek?: { saglayici?: string; taban?: string; ad?: string; model?: string }) => anahtarKoy(getir, a, kapsam, secenek ?? {}),
            sil: (kapsam: "kendi" | "ofis", id?: string) => anahtarSil(getir, kapsam, id),
            yenile: (id: string, a: string, kapsam: "kendi" | "ofis") => anahtarYenile(getir, id, a, kapsam),
            modeller: () => modelSecenekleri(getir),
            dene: (secim: { anahtar?: string; model?: string; efor?: string; ucretsiz?: boolean; kisa?: boolean }) => anahtarDene(getir, secim),
          },
          cikisAdresi: `${AKTARICI_YOLU}/oturum/cikis`,
          ...(aktarici.giris && veritabaniPlug ? { numaraAyir: veritabaniPlug.numaraAyir, masrafDefteriAc: veritabaniPlug.masrafDefteriAc } : {}),
          belgeler: belgeAktarici(getir),
          yedek: yedekAktarici(getir),
          buro: buroAktarici(getir),
          taslak: taslakAktarici(getir),
          // hearings reach the office's calendars through the relay; a calendar bound read-only refuses the write there
          takvim: async () => (aktarici.giris ? takvimAktarici(getir) : null),
        }
      : {}),
    async sheets() {
      return aktarici?.giris ? veritabaniPlug : null;
    },
  };
}
