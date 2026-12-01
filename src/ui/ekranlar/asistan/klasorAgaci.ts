import { useEffect, useMemo, useState } from "react";
import { onerilenKlasorBelgeleri, type KlasorOgesi, type OnerilenBelge, type TurIs } from "../../../alan/asistan/sorgular";
import type { BelgeOgesi } from "../../../oturum/oturum";
import { useOturum } from "../../kancalar";
import { klasorKimligi } from "../belge/BelgeSecici";

const ALT_KLASOR_AZAMI = 6;
const oge = (o: BelgeOgesi): KlasorOgesi => ({ id: o.id, ad: o.ad, tur: "dosya", tarih: o.degisti, mime: o.mime });

/**
 * The names and dates of a file's Drive folder, two levels deep (the folder's own files and those of its sub-folders). Only the
 * listing is read, never a document's content: what will be read is decided by the lawyer before anything is fetched. Null while
 * it loads, when no folder is linked, or when it cannot be listed.
 */
export function useKlasorAgaci(klasor: string, acik: boolean): readonly KlasorOgesi[] | null {
  const { islem } = useOturum();
  const [agac, setAgac] = useState<readonly KlasorOgesi[] | null>(null);
  useEffect(() => {
    if (!acik || !klasor.trim()) { setAgac(null); return; }
    let iptal = false;
    void (async () => {
      const kok = await islem.belgeListesi(klasorKimligi(klasor));
      if (!kok.ok) { if (!iptal) setAgac(null); return; }
      const sonuc: KlasorOgesi[] = [];
      let altlar = 0;
      for (const o of kok.deger.ogeler) {
        if (o.tur === "dosya") { sonuc.push(oge(o)); continue; }
        if (altlar++ >= ALT_KLASOR_AZAMI) continue;
        const alt = await islem.belgeListesi(o.id);
        sonuc.push({ id: o.id, ad: o.ad, tur: "klasor", cocuklar: alt.ok ? alt.deger.ogeler.filter((x) => x.tur === "dosya").map(oge) : [] });
      }
      if (!iptal) setAgac(sonuc);
    })();
    return () => { iptal = true; };
  }, [klasor, acik, islem]);
  return agac;
}

/**
 * The folder documents a job proposes (18-A-04): the ranked list for the job, which of them stay ticked (all, until the lawyer
 * unticks), and how `turKur` is to be told about the folder. The ones left ticked are what is read on Send.
 */
export function useKlasorOnerisi(klasor: string, acik: boolean, is: TurIs): {
  oneriListesi: readonly OnerilenBelge[];
  secili: ReadonlySet<string>;
  secimiYaz: (secili: ReadonlySet<string>) => void;
  klasorDurumu: "dolu" | "bos" | "bagli_degil";
} {
  const agac = useKlasorAgaci(klasor, acik);
  const [birakilan, setBirakilan] = useState<ReadonlySet<string>>(new Set());
  const oneriListesi = useMemo(() => (agac ? onerilenKlasorBelgeleri(agac, is) : []), [agac, is]);
  const secili = useMemo(() => new Set(oneriListesi.filter((b) => !birakilan.has(b.id)).map((b) => b.id)), [oneriListesi, birakilan]);
  return {
    oneriListesi,
    secili,
    secimiYaz: (y) => setBirakilan(new Set(oneriListesi.filter((b) => !y.has(b.id)).map((b) => b.id))),
    klasorDurumu: !agac ? "bagli_degil" : oneriListesi.length > 0 ? "dolu" : "bos",
  };
}
