import { hesapDonemiEskidiMi } from "../../../alan/hukuk/hesapDonemi";
import { depoKur } from "../../../oturum/komutlar";
import { useOturum } from "../../kancalar";
import { hesapAktarYaz, kayitliHesabiCoz, tabloAdi } from "./kayitliHesap";

/** The quiet line under a saved calculation whose table period was replaced; pressing it opens the calculator with the same inputs and today's row. Nothing is overwritten. */
export function EskiHesapSatiriGorunum({ tablo, metin }: { tablo: string; metin: string }) {
  const k = kayitliHesabiCoz(metin);
  return (
    <p className="small muted hesap-eski" role="status">
      {tabloAdi(tablo)} sonradan değişti.{" "}
      {k ? <button type="button" className="btn link" onClick={() => { hesapAktarYaz(k); location.hash = `#hukuk?s=hesap&modul=${k.id}`; }}>Yeni oranla karşılaştır</button> : null}
    </p>
  );
}

/**
 * For a note of the file page: shows the line only when the note stored the period it read and that period has since been
 * replaced. An old note (no stored period), an unchanged period and a table that can no longer answer show nothing.
 */
export function EskiHesapSatiri({ not }: { not: { tur: string; metin: string } }) {
  const o = useOturum();
  if (!not.tur.startsWith("hesap|") || !o.magaza) return null;
  const d = depoKur(o.magaza);
  const e = d.ok ? hesapDonemiEskidiMi(d.deger, not) : null;
  return e ? <EskiHesapSatiriGorunum tablo={e.tablo} metin={not.metin} /> : null;
}
