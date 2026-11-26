import { AKTARICI_YOLU, aktariciDurumu, anahtarDene, anahtarDurumu, anahtarKoy, anahtarSil, belgeAktarici, driveAktarici, modelAktarici, modelSecenekleri, takvimAktarici, numaraAktarici, sheetsAktarici } from "../google/aktarici";
import { dbAktarici } from "../google/aktariciDb";
import { eskiSirlariSil } from "./eskiKalinti";
import type { TarayiciDepo } from "../google/depo";
import { uretimDeposu } from "./uretimDepo";
import type { Getir } from "../google/oauth";
import { ortam } from "../google/ortam";
import { driveClaude } from "../google/drive";
import { plugKur } from "../google/plug";
import { sheetsClaude } from "../google/sheets";
import { sheetsDb } from "../google/sheetsDb";
import { kaynakOku, kaynakYaz } from "./kaynakSecimi";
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
 * What the real page gives the session. Inside Claude, Sheets comes from the Claude connectors. Served by the relay
 * (docs/KARARLAR.md Y-48), Sheets goes through the relay and the connection file is the one the relay names, so
 * nobody types an id, a key or a token. Anywhere else the page answers "Google girişi yapılmadı".
 */
export async function uretimKaynagi(): Promise<OturumKaynagi> {
  const depo = uretimDeposu(tarayici, cihazIdAl());
  const uuid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()));
  const aktarici = ortam() === "claude" ? null : await aktariciDurumu(getir);
  // where the tables live: Google Sheets (default) or the office database; read once, changed in Ayarlar › Yönetim
  const kaynak = kaynakOku(tarayici(), typeof location === "undefined" ? "" : location.search);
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
      return ortam() === "claude" ? driveClaude() : null;
    },
    ...(aktarici
      ? {
          kimlik: async () => aktarici.kisi,
          otomatikBaglan: aktarici.giris && aktarici.kisi !== null,
          model: () => modelAktarici(getir),
          anahtarKasasi: {
            durum: () => anahtarDurumu(getir),
            koy: (a: string, kapsam: "kendi" | "ofis", secenek?: { saglayici?: string; taban?: string; ad?: string }) => anahtarKoy(getir, a, kapsam, secenek ?? {}),
            sil: (kapsam: "kendi" | "ofis", id?: string) => anahtarSil(getir, kapsam, id),
            modeller: () => modelSecenekleri(getir),
            dene: (secim: { anahtar?: string; model?: string; efor?: string }) => anahtarDene(getir, secim),
          },
          cikisAdresi: `${AKTARICI_YOLU}/oturum/cikis`,
          ...(aktarici.giris ? { numaraAyir: kaynak === "veritabani" && veritabaniPlug ? veritabaniPlug.numaraAyir : numaraAktarici(getir) } : {}),
          belgeler: belgeAktarici(getir),
          veritabani: dbAktarici(getir),
          ...(veritabaniPlug ? { tabloKaynagi: { secili: kaynak, sec: (k: "tablo" | "veritabani") => kaynakYaz(tarayici(), k), tablolar: sheetsAktarici(getir), veritabani: veritabaniPlug } } : {}),
          // hearings reach the office's calendars through the relay; a calendar bound read-only refuses the write there
          takvim: async () => (aktarici.giris ? takvimAktarici(getir) : null),
        }
      : {}),
    async sheets(dosya) {
      // in `veritabani` mode the plug has no request budget (it says `butcesiz`; the budget wrapper passes it through)
      if (aktarici) return aktarici.giris ? (kaynak === "veritabani" && veritabaniPlug ? veritabaniPlug : sheetsAktarici(getir)) : null;
      if (ortam() !== "claude") return null;
      const p = await plugKur({ dosya, sheets: { claude: sheetsClaude(), rest: null }, restKod: "giris_yok", claudeModel: null, anahtarModel: null });
      return p.sheets.plug;
    },
  };
}
