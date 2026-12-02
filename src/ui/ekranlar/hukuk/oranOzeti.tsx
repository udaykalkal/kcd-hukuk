import { useEffect, useState } from "react";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import { oranOzetiOku } from "../../../servis/resmiOran";
import { sahteOranAcik, sahteOranUyeGetir } from "../../../oturum/sahteOran";
import { useOturum } from "../../kancalar";

type Ozet = NonNullable<Awaited<ReturnType<typeof oranOzetiOku>>>;

/**
 * The read-only summary of the official rates that wait for the administrator (C-3.6), asked once when the screen opens.
 * Null until it answers, and for the administrator's own answer (it has no summary): that person has the review button instead.
 * Asked only where there is a relay to ask (a signed-in copy at the host): the fake build and a bare page ask nothing.
 */
export function useOranOzeti(): Ozet | null {
  const { kimlikli } = useOturum();
  const [ozet, setOzet] = useState<Ozet | null>(null);
  useEffect(() => {
    if (!kimlikli) return;
    let canli = true;
    void oranOzetiOku(import.meta.env.MODE === "sahte" && sahteOranAcik(location.search) ? sahteOranUyeGetir : fetch).then((o) => canli && setOzet(o));
    return () => {
      canli = false;
    };
  }, [kimlikli]);
  return ozet;
}

/** The table's name as the lawyer reads it ("Yasal faiz"); an unknown id stays as it is. */
export const tabloAdi = (ad: string): string => RESMI_TABLOLAR.find((t) => t.ad === ad)?.baslik ?? ad;

/** The names of the pending tables among `adlar` (the tables a calculator reads), in the order of `adlar`. */
export const bekleyenTablolar = (ozet: Ozet | null, adlar: readonly string[]): string[] => adlar.filter((a) => (ozet?.tablolar ?? []).some((t) => t.ad === a && t.bekleyen > 0)).map(tabloAdi);

/** Bugün: one quiet line for a member (no button, nothing to approve). */
export function OranOzetiSatiri() {
  const ozet = useOranOzeti();
  const adlar = (ozet?.tablolar ?? []).filter((t) => t.bekleyen > 0).map((t) => tabloAdi(t.ad));
  if (adlar.length === 0) return null;
  return (
    <p className="small muted" role="status">
      Resmî oranlar yönetici onayı bekliyor ({adlar.join(", ")}). Hesaplar onaylanan son değerleri kullanır.
    </p>
  );
}

/** A calculator: the amber line when a table it reads has a new rate waiting for the administrator. */
export function BekleyenOranUyarisi({ tablolar }: { tablolar: readonly string[] }) {
  const ozet = useOranOzeti();
  const adlar = bekleyenTablolar(ozet, tablolar);
  if (adlar.length === 0) return null;
  return (
    <p className="hk-uyari small" role="status">
      {adlar.map((a) => `${a} tablosunda yönetici onayı bekleyen yeni bir oran var`).join("; ")}; hesap onaylanan son değeri kullanır.
    </p>
  );
}
