import { hesapKatalogu, type HesapTanimi } from "../../../alan/hesap/sorguKatalog";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { useState } from "react";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { IkiSatir, Tablo, type TabloSutun } from "../../ds";
import type { TintAilesi } from "../../ds";
import { ofisOnayOku } from "../../../servis/ofisOnay";
import { onaylandiMi } from "../../../servis/hesapSonuc";
import { useOturumOpsiyonel } from "../../kancalar";
import { OnayIsareti } from "./OnayIsareti";
import { RakamlariGuncelle } from "./RakamlariGuncelle";

/** The three packages open on the same page as the calculators (their parts are sections of one ledger). */
export const PAKETLER_ACIK = true;

/** The fields of law in the order a lawyer's day uses them; the packages come first (they are whole claims). */
export const KATALOG_GRUPLARI = ["Paketler", "Usul ve genel", "İcra ve iflas", "İş hukuku", "Ceza", "Aile ve miras", "Kira ve taşınmaz", "Tazminat", "Ticaret", "Vergi ve idare"] as const;

const katla = (v: string): string => v.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");

/** Does the search match the calculator (its name, its one line, its field of law)? Every word must. */
export const aramaUyar = (aranan: string, h: { ad: string; ne: string; grup: string }): boolean =>
  katla(aranan).trim().split(/\s+/).every((x) => katla(`${h.ad} ${h.ne} ${h.grup}`).includes(x));

/** The catalogue by group, packages first, a group with nothing to show left out. */
export function katalogGruplari(aranan: string): { ad: string; hesaplar: HesapTanimi[] }[] {
  const hepsi = hesapKatalogu().filter((h) => (PAKETLER_ACIK || !h.paket) && aramaUyar(aranan, h));
  return KATALOG_GRUPLARI.map((ad) => ({ ad, hesaplar: hepsi.filter((h) => h.grup === ad) })).filter((g) => g.hesaplar.length > 0);
}

/**
 * The pill "Ofis onayı bekliyor" on a line is drawn only when FEWER than half of the lines on screen wait: a pill on nearly every
 * line says nothing and reads as a wall. Otherwise the tool line's one count says it and the pill stands inside the opened calculator.
 */
export const satirPilGoster = (bekleyen: number, gorunen: number): boolean => bekleyen > 0 && bekleyen * 2 < gorunen;

/** The tile of each field of law: an icon and a tint, the same on every line of the field (`hukuk-hesapla.png`). */
const ALAN_KUTUSU: Record<string, { ikon: IkonAd; ton: TintAilesi }> = {
  Paketler: { ikon: "folder", ton: "purple" },
  "Usul ve genel": { ikon: "file", ton: "grey" },
  "İcra ve iflas": { ikon: "coins", ton: "orange" },
  "İş hukuku": { ikon: "scale", ton: "blue" },
  Ceza: { ikon: "ceza", ton: "purple" },
  "Aile ve miras": { ikon: "users", ton: "pink" },
  "Kira ve taşınmaz": { ikon: "building", ton: "teal" },
  Tazminat: { ikon: "hesap", ton: "green" },
  Ticaret: { ikon: "table", ton: "teal" },
  "Vergi ve idare": { ikon: "receipt", ton: "grey" },
};

/**
 * Hukuk › Hesapla (`hukuk-hesapla.png`): one search and the field filter, then ONE table of the calculators grouped by field of
 * law (the packages first), a tinted tile per field. Only a calculator that still waits for the office's approval carries the
 * small pill; the quiet count in the tool line says how many wait, so the column does not read as a wall.
 */
export function HesapKatalogu({ aranan, onAra, gorunum, onAc }: { aranan: string; onAra: (v: string) => void; gorunum: readonly TabloGorunumu[] | null; onAc: (id: string) => void }) {
  const [alan, setAlan] = useState("");
  const o = useOturumOpsiyonel();
  const harita = ofisOnayOku(o?.magaza ?? null).harita;
  const bekleyen = hesapKatalogu().filter((h) => !onaylandiMi(harita, h.id)).length;
  const gruplar = katalogGruplari(aranan).filter((g) => alan === "" || g.ad === alan);
  const satirlar = gruplar.flatMap((g) => g.hesaplar);
  const pilVar = satirPilGoster(satirlar.filter((h) => !onaylandiMi(harita, h.id)).length, satirlar.length);
  const sutunlar: readonly TabloSutun<HesapTanimi>[] = [
    {
      id: "hesap",
      baslik: "Hesap",
      satirBasi: true,
      hucre: (h) => {
        const k = ALAN_KUTUSU[h.grup] ?? { ikon: "hesap" as IkonAd, ton: "blue" as TintAilesi };
        return (
          <button type="button" className="hk-hesap-ad" onClick={() => onAc(h.id)}>
            <IkiSatir baslik={h.ad} alt={h.ne} ikon={k.ikon} ton={k.ton} />
          </button>
        );
      },
    },
    { id: "alan", baslik: "Alan", alta: true, hucre: (h) => (h.paket ? "Paket" : h.grup) },
    ...(pilVar ? [{ id: "durum", baslik: "Durum", hucre: (h: HesapTanimi) => <OnayIsareti id={h.id} sadeceBekleyen /> }] : []),
  ];
  return (
    <div className="hk-indeks">
      <div className="hk-arac">
        <label className="input-icon hk-ara">
          <Ikon ad="search" />
          <input className="input" type="search" aria-label="Hesap ara" value={aranan} onChange={(e) => onAra(e.target.value)} placeholder="Hesap ara: SGK rücu, pay devri, kira…" />
        </label>
        <select className="select sm" aria-label="Alan" value={alan} onChange={(e) => setAlan(e.target.value)}>
          <option value="">Alan: Hepsi</option>
          {KATALOG_GRUPLARI.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <span className="grow" />
        <span className="small muted">{satirlar.length} sonuç</span>
        <RakamlariGuncelle gorunum={gorunum ?? []} />
      </div>
      {bekleyen > 0 ? <p className="small muted hk-bekleyen">{bekleyen} hesap ofis onayı bekliyor</p> : null}
      {aranan && gruplar.length === 0 ? <p role="status">Eşleşen hesap yok.</p> : null}
      {satirlar.length > 0 ? (
        <Tablo
          ad="hukuk-hesaplar"
          etiket="Hesaplar"
          sutunlar={sutunlar}
          satirlar={satirlar}
          anahtar={(h) => h.id}
          satirAc={(h) => onAc(h.id)}
          gruplar={gruplar.map((g) => ({ id: g.ad, baslik: g.ad }))}
          grup={(h) => h.grup}
          sinif="hk-katalog"
        />
      ) : null}
    </div>
  );
}
