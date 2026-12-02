import { hesapKatalogu, type HesapTanimi } from "../../../alan/hesap/sorguKatalog";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { Ikon } from "../../app/Ikon";
import { ListeKarti, ListeSatiri } from "../../ds";
import { OnayIsareti } from "./OnayIsareti";
import { RakamlariGuncelle } from "./RakamlariGuncelle";

/** The packages open on a page of their own once the result ledger draws them (20-UB-02); until then they are not offered. */
export const PAKETLER_ACIK = false;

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
 * Hukuk › Hesapla: ONE search box, then the calculators by field of law (the packages first). Only a calculator that still waits
 * for the office's approval is marked; approved is the normal state and carries no label. Nothing else stands before the first row.
 */
export function HesapKatalogu({ aranan, onAra, gorunum, onAc }: { aranan: string; onAra: (v: string) => void; gorunum: readonly TabloGorunumu[] | null; onAc: (id: string) => void }) {
  const gruplar = katalogGruplari(aranan);
  return (
    <div className="hk-indeks">
      <div className="btn-row"><RakamlariGuncelle gorunum={gorunum ?? []} /></div>
      <label className="field">Hesap ara<input className="input" type="search" value={aranan} onChange={(e) => onAra(e.target.value)} placeholder="Örn. SGK rücu, pay devri, kira" /></label>
      {aranan && gruplar.length === 0 ? <p role="status">Eşleşen hesap yok.</p> : null}
      {gruplar.map((g) => (
        <ListeKarti key={g.ad} baslik={g.ad} etiket={g.ad}>
          {g.hesaplar.map((h) => (
            <ListeSatiri key={h.id} ton="tas" sinif="ls-serit-yok" baslik={h.ad} alt={h.ne} sag={<><OnayIsareti id={h.id} sadeceBekleyen /><Ikon ad="chevR" sm /></>} onClick={() => onAc(h.id)} />
          ))}
        </ListeKarti>
      ))}
    </div>
  );
}
