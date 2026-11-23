import type { Red } from "../cekirdek/yanit";
import type { Depo } from "../google/depo";
import type { SheetsPlug } from "../google/sheets";
import { baglan as baglanOku, type Magaza } from "./baglan";
import { cihazMetniKur, type CihazMetni } from "./cihazMetni";
import { acilisDurumu, isaretciOku, isaretciSec, profilOku, profilSil, profilYaz, type AcilisDurumu, type Isaretci, type Profil } from "./isaretci";
import { hesapDosyasiOku, kisiSec as kisiSecKarar } from "./kisi";

/** What the session needs from the outside. Screens never build this: the page does, once. */
export interface OturumKaynagi {
  depo: Depo;
  /** The Sheets source picked for this connect (proved against the connection file), or null when nobody can serve. */
  sheets: (baglantiDosyasi: string) => Promise<SheetsPlug | null>;
  simdi: () => Date;
  uuid: () => string;
  /** Items of earlier sessions waiting on this device (K-041). The waiting list itself arrives in step 2.2. */
  oncekiBekleyen?: () => Promise<number>;
}

export type OturumAsamasi = "bos" | "okunuyor" | "bagli" | "ulasilamadi" | "baglanti_hatali" | "kaynak_yok";

export interface OturumDurumu {
  /** Null until `ac()` has looked at this device. */
  acilis: AcilisDurumu | null;
  isaretci: Isaretci | null;
  profil: Profil | null;
  asama: OturumAsamasi;
  ilerleme: { okunan: number; toplam: number } | null;
  magaza: Magaza | null;
  /** The last refusal of a session operation, in plain data. Cleared by the next operation. */
  red: Red | null;
}

export interface Oturum {
  al(): OturumDurumu;
  abone(f: () => void): () => void;
  /** Page open: reads the device pointer and profile. Never connects by itself (K-027). */
  ac(): Promise<void>;
  /** "Bağlantı dosyasını seç": a pasted link or id. A changed file clears the store. */
  dosyaSec(girdi: string): Promise<void>;
  /** "Tablolara bağlan". */
  baglan(): Promise<void>;
  /** Choose who is at the keyboard (Y-27: this selects, it does not authenticate). Needs a connected store. */
  kisiSec(eposta: string, sifre: string): Promise<void>;
  /** Back to the empty shell; the pointer and profile stay on the device. */
  baglantiyiKes(): void;
  profiliDegistir(): Promise<void>;
  /** "Çıkış yap": empties the shell, forgets the person on this device, clears chats and drafts (Q-08). The pointer stays. */
  cikisYap(): Promise<void>;
  /** Where screens register their in-memory chats and drafts. The session clears them on the rules of B-31. */
  cihazMetni: CihazMetni;
  /** The clock: drops chats and drafts older than 30 days. The page calls it now and then. */
  zamanKontrolu(): number;
}

const ILK: OturumDurumu = { acilis: null, isaretci: null, profil: null, asama: "bos", ilerleme: null, magaza: null, red: null };

export function oturumKur(k: OturumKaynagi): Oturum {
  let d: OturumDurumu = ILK;
  const cihazMetni = cihazMetniKur();
  const aboneler = new Set<() => void>();
  const yap = (y: Partial<OturumDurumu>) => {
    d = { ...d, ...y };
    for (const f of aboneler) f();
  };
  /** A newer read must not be overwritten by an older one that finishes late. */
  let nesil = 0;

  return {
    cihazMetni,
    zamanKontrolu: () => cihazMetni.olay("zaman", k.simdi()),
    al: () => d,
    abone(f) {
      aboneler.add(f);
      return () => void aboneler.delete(f);
    },

    async ac() {
      const [i, p] = await Promise.all([isaretciOku(k.depo), profilOku(k.depo)]);
      const onceki = k.oncekiBekleyen ? await k.oncekiBekleyen() : 0;
      cihazMetni.olay("acilis", k.simdi());
      yap({ acilis: acilisDurumu(i, p, onceki), isaretci: i.ok ? i.deger : null, profil: p.ok ? p.deger : null });
    },

    async dosyaSec(girdi) {
      const s = await isaretciSec(k.depo, girdi, k.uuid, k.simdi());
      if (!s.ok) {
        yap({ red: { kod: s.kod, ...(s.p ? { p: s.p } : {}) } });
        return;
      }
      nesil++;
      const temizle: Partial<OturumDurumu> = s.deger.degisti ? { magaza: null, asama: "bos", ilerleme: null } : {};
      const p = await profilOku(k.depo);
      yap({ isaretci: s.deger.isaretci, red: null, acilis: acilisDurumu({ ok: true, deger: s.deger.isaretci }, p, 0), ...temizle });
    },

    async baglan() {
      const i = d.isaretci;
      if (!i) {
        yap({ red: { kod: "baglanti_dosya_id", p: { rol: "bağlantı" } } });
        return;
      }
      const bu = ++nesil;
      yap({ asama: "okunuyor", ilerleme: { okunan: 0, toplam: 0 }, red: null });
      const sheets = await k.sheets(i.id);
      if (!sheets) {
        if (bu === nesil) yap({ asama: "kaynak_yok", ilerleme: null, magaza: null, red: { kod: "giris_yok" } });
        return;
      }
      const m = await baglanOku({
        sheets,
        baglantiDosyasi: i.id,
        kurulumNo: i.kurulumNo,
        ilerleme: (okunan, toplam) => {
          if (bu === nesil) yap({ ilerleme: { okunan, toplam } });
        },
      });
      if (bu !== nesil) return;
      yap({ asama: m.durum === "bagli" ? "bagli" : m.durum, ilerleme: null, magaza: m.durum === "bagli" ? m : null, red: m.hatalar[0] ?? null });
    },

    async kisiSec(eposta, sifre) {
      const b = d.magaza?.baglanti;
      if (!b) {
        yap({ red: { kod: "kayit_yok" } });
        return;
      }
      const sheets = await k.sheets(d.isaretci?.id ?? "");
      if (!sheets) {
        yap({ red: { kod: "giris_yok" } });
        return;
      }
      const h = await hesapDosyasiOku(sheets);
      if (!h.ok) {
        yap({ red: { kod: h.kod, ...(h.p ? { p: h.p } : {}) } });
        return;
      }
      const s = kisiSecKarar(h.deger.hesaplar, b.ekip, { eposta, sifre });
      if (!s.ok) {
        yap({ red: { kod: s.kod, ...(s.p ? { p: s.p } : {}) } });
        return;
      }
      const y = await profilYaz(k.depo, s.deger);
      if (!y.ok) {
        yap({ red: { kod: y.kod } });
        return;
      }
      if (d.profil && d.profil.eposta.toLowerCase() !== s.deger.eposta.toLowerCase()) cihazMetni.olay("profil_degisti", k.simdi());
      yap({ profil: s.deger, red: null, acilis: acilisDurumu({ ok: true, deger: d.isaretci }, { ok: true, deger: s.deger }, 0) });
    },

    baglantiyiKes() {
      nesil++;
      yap({ asama: "bos", ilerleme: null, magaza: null, red: null });
    },

    async profiliDegistir() {
      cihazMetni.olay("profil_degisti", k.simdi());
      await profilSil(k.depo);
      yap({ profil: null, red: null, acilis: acilisDurumu({ ok: true, deger: d.isaretci }, { ok: true, deger: null }, 0) });
    },

    async cikisYap() {
      nesil++;
      cihazMetni.olay("cikis", k.simdi());
      await profilSil(k.depo);
      yap({ profil: null, asama: "bos", ilerleme: null, magaza: null, red: null, acilis: acilisDurumu({ ok: true, deger: d.isaretci }, { ok: true, deger: null }, 0) });
    },
  };
}
