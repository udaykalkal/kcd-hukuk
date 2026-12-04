import { useCallback, useEffect, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { Magaza } from "../../../oturum/baglan";
import type { Klasor } from "../../../oturum/baglanti";
import { SABLON_ROLU } from "../../../oturum/sablonEsleme";
import { sablonlariOku, type SablonDosyasi } from "../../../servis/sablonKlasoru";
import { useOturumOpsiyonel } from "../../kancalar";

const kucuk = (s: string) => s.trim().toLocaleLowerCase("tr");

/**
 * The office's template folder (one row of the Drive roots): the main büro's, or a row that names no büro the office has;
 * null while none is mapped. The working Drive always stays the office's; another büro's folder is never used.
 */
export function sablonKoku(m: Magaza | null): Klasor | null {
  const b = m?.baglanti;
  if (!b) return null;
  const hepsi = b.klasorler.filter((k) => kucuk(k.rol) === kucuk(SABLON_ROLU) && k.id);
  return hepsi.find((k) => kucuk(k.buro) === kucuk(b.anaBuro)) ?? hepsi.find((k) => !b.burolar.some((x) => kucuk(x.kod) === kucuk(k.buro))) ?? null;
}

/** The files the office hid from the list for everyone (their Drive ids). */
export function gizliSablonlar(m: Magaza | null): string[] {
  const g = m?.baglanti?.ayarlar.sablonGizli;
  return Array.isArray(g) ? g.filter((x): x is string => typeof x === "string") : [];
}

export interface OfisSablonlari {
  kok: Klasor | null;
  durum: "yok" | "yukleniyor" | "hazir" | "hata";
  hata: string;
  /** Every file of the folder, hidden ones included. */
  dosyalar: SablonDosyasi[];
  gizli: readonly string[];
  /** The usable ones the list shows: a supported kind that is not hidden. */
  kullanilabilir: SablonDosyasi[];
  yenile: () => void;
}

/** The office's template folder and its files, read live through the relay when the folder changes or on `yenile`. */
export function useOfisSablonlari(): OfisSablonlari {
  const o = useOturumOpsiyonel();
  const islem = o?.islem ?? null;
  const kok = sablonKoku(o?.magaza ?? null);
  const kokId = kok?.id ?? "";
  const gizli = gizliSablonlar(o?.magaza ?? null);
  const [sayac, setSayac] = useState(0);
  const [s, setS] = useState<{ icin: string; durum: OfisSablonlari["durum"]; hata: string; dosyalar: SablonDosyasi[] }>({ icin: "", durum: "yok", hata: "", dosyalar: [] });
  useEffect(() => {
    if (!islem || !kokId) {
      setS({ icin: "", durum: "yok", hata: "", dosyalar: [] });
      return;
    }
    let iptal = false;
    // the same folder read again keeps its list on screen; another folder starts empty
    setS((x) => ({ icin: kokId, durum: "yukleniyor", hata: "", dosyalar: x.icin === kokId ? x.dosyalar : [] }));
    void sablonlariOku(islem, kokId).then((r) => {
      if (iptal) return;
      setS(r.ok ? { icin: kokId, durum: "hazir", hata: "", dosyalar: r.deger.dosyalar } : { icin: kokId, durum: "hata", hata: hataMetni(r.kod, r.p), dosyalar: [] });
    });
    return () => {
      iptal = true;
    };
  }, [islem, kokId, sayac]);
  const yenile = useCallback(() => setSayac((n) => n + 1), []);
  const { icin, ...okunan } = s;
  const guncel = icin === kokId ? okunan : { durum: "yukleniyor" as const, hata: "", dosyalar: [] };
  return { kok, ...guncel, gizli, kullanilabilir: guncel.dosyalar.filter((d) => d.tur !== null && !gizli.includes(d.id)), yenile };
}
